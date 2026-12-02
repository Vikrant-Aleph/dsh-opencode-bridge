import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OpenCodeFreeAdapter } from '../lib/adapter.js'
import { FreeModelCatalog } from '../lib/catalog.js'

const CATALOG = 'https://models.opencode.ai/experimental/v2.0/api.json?type=chat,decision,image,video'
const API = 'https://inference.invalid/openai/v1'
const textCost = { text: { input: { price: 0 }, output: { price: 0 } } }
const chat = (id, extra = {}) => ({
  id, type: 'chat', name: id, release_date: '2026-11-18', cost: textCost,
  modalities: { input: ['text'], output: ['text'] },
  api: { 'chat-completions': { base_url: API, sdk: { opencodeai: '@opencode/ai/providers/openai-compatible' } } },
  ...extra,
})
const provider = (id, rows) => ({ id, name: id, env: [], models: Object.fromEntries(rows.map(row => [row.id, row])) })

function setup(t, rows, reply) {
  const opencode = provider('opencode', rows)
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', body: init.body, headers: new Headers(init.headers) })
    if (url === CATALOG) return Response.json({ opencode, other: provider('other', [chat('foreign-free')]) })
    if (url === `${API}/chat/completions` && init.method === 'POST' && reply) return reply()
    throw new Error('unexpected request in offline test')
  })
  const catalog = new FreeModelCatalog({ includeDeprecated: false, extraModels: [] })
  t.after(() => catalog.dispose())
  return { catalog, calls }
}

test('normalizes V2 metadata without treating catalog status as serving health', async t => {
  const f = setup(t, [
    chat('fixture-free', {
      name: 'Fixture Free', description: 'Synthetic metadata', status: 'alpha',
      modalities: { input: ['text/plain', 'image/png', 'image/jpeg', 'audio/wav'], output: ['text'] },
      limit: { context: 4096, output: 512 },
      capabilities: { reasoning: { supported: true, effort: [null, 'null', 'low', 'high', 'low'] } },
      api: {
        responses: { base_url: 'https://not-chat.invalid/v1', compatibility: { reasoning_field: 'wrong_field' } },
        'chat-completions': { base_url: API, compatibility: { reasoning_field: 'reasoning_content' } },
      },
    }),
    chat('tidepool-alpha-free'),
    chat('retired', { status: 'deprecated' }),
    chat('decision', { type: 'decision' }),
    chat('image-input-only', { modalities: { input: ['image/png'] } }),
    chat('responses-only', { api: { responses: {} } }),
    { id: 'bad-row' },
  ])
  const rows = await f.catalog.list()
  assert.deepEqual(rows.map(row => row.id), ['fixture-free', 'tidepool-alpha-free'])
  assert.deepEqual(rows[0], {
    id: 'fixture-free', name: 'Fixture Free', description: 'Synthetic metadata', contextWindow: 4096,
    maxOutputTokens: 512, inputModalities: ['text', 'image'],
    efforts: [{ id: 'low', name: 'low' }, { id: 'high', name: 'high' }], api: API, reasoningField: 'reasoning_content',
  })
  assert.deepEqual(f.calls.map(({ url, method }) => [url, method]), [[CATALOG, 'GET']])
})

test('inference uses the V2 Chat Completions route only when called and surfaces upstream 400', async t => {
  const message = 'Upstream request failed: Model is unavailable.'
  const f = setup(t, [chat('tidepool-alpha-free')], () => Response.json({ error: { type: 'server_error', message } }, { status: 400 }))
  const route = 'opencode-bridge'
  const adapter = new OpenCodeFreeAdapter(f.catalog, {
    providerRoute: route, requestTimeoutMs: 5000, environment: '',
    recipe: { baseUrl: 'https://fallback.invalid/v1', apiKey: 'public', userAgent: 'fixture', client: 'cli', project: 'global', extraHeaders: {} },
  })
  const prepared = await adapter.prepareCall(route, 'tidepool-alpha-free')
  assert.equal(f.calls.length, 1, 'preparation makes no request to the inference gateway')
  const chunks = []
  for await (const chunk of prepared.stream({ provider: route, model: 'tidepool-alpha-free', messages: [], tools: [] })) chunks.push(chunk)
  assert.deepEqual(f.calls.map(({ url, method }) => [url, method]), [[CATALOG, 'GET'], [`${API}/chat/completions`, 'POST']])
  assert.equal(f.calls[0].headers.has('authorization'), false)
  assert.equal(JSON.parse(f.calls[1].body).model, 'tidepool-alpha-free')
  assert.deepEqual(chunks.map(chunk => chunk.type), ['finish'])
  const reason = chunks[0].reason
  assert.equal(reason.kind, 'error')
  assert.equal(reason.failure.code, 'PROVIDER_HTTP_ERROR')
  assert.equal(reason.failure.status, 400)
  assert.equal(reason.failure.message, message)
  assert.ok(!adapter.providerRetryPolicy(route).retryableCodes.includes(reason.failure.code))
  assert.deepEqual((await adapter.listModels(route)).map(model => model.id), ['tidepool-alpha-free'])
})
