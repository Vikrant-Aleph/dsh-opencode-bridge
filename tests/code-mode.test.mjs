import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OpenCodeFreeAdapter } from '../lib/adapter.js'
import { CODE_MODE_TOOL_NAME, CODE_MODE_ANCHOR_NAMES, OFFICIAL_SKILL_DESCRIPTION, createCodeMode } from '../lib/code-mode.js'

const recipe = { baseUrl: 'https://opencode.ai/inference/openai/v1', apiKey: 'public', userAgent: 'opencode/latest/2.2.0/cli', client: 'cli', project: 'global', extraHeaders: {} }
const executeSchema = { name: CODE_MODE_TOOL_NAME, description: 'Execute a program.', parameters: { type: 'object', properties: { code: { type: 'string' }, description: { type: 'string' } }, required: ['code', 'description'], additionalProperties: false } }
const richRead = { name: 'read', description: 'A rich read description that the free lane would reject.', parameters: { type: 'object', properties: { file_path: { type: 'string' }, offset: { type: 'number' } }, required: ['file_path'], additionalProperties: false } }
const richWrite = { name: 'write', description: 'A rich write description.', parameters: { type: 'object', properties: { file_path: { type: 'string' }, content: { type: 'string' } }, required: ['file_path', 'content'], additionalProperties: false } }
const handle = { dispose() {}, instruction: 'INSTRUCTION_MARKER', renderCatalog: tools => 'CATALOG_MARKER:' + tools.filter(t => t.name !== CODE_MODE_TOOL_NAME).map(t => t.name).join(',') }
const ok = () => new Response('data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n')

/**
 * Minimal Host stand-in for `createCodeMode` under DSH 0.3.0-rc.1: a PTC runtime, an event
 * bus that records listeners, and the `ctx.tools` / `ctx.agents` services the transport and
 * its per-Agent admission touch.
 */
function fakeHost({ readDefinition, agents = [] } = {}) {
  const listeners = new Map()
  const registered = new Map()
  const included = []
  const admissions = new Map()
  return {
    registered,
    included,
    admissions,
    listeners,
    get: name => name === 'ptcRuntime' ? { language: 'typescript', programFormat: 'function-body' } : undefined,
    on: (event, listener) => {
      listeners.set(event, listener)
      return () => listeners.delete(event)
    },
    effect: () => () => {},
    agents: { list: () => agents },
    tools: {
      get: name => name === 'read' ? readDefinition : registered.get(name),
      include: registry => { included.push(registry); return () => {} },
      execute: async () => ({ results: [], additionalContexts: [], concluded: false }),
    },
    // Stands in for `ctx.tools.register` used through the included registry.
    recordAdmission: (agent, names) => admissions.set(agent, names),
  }
}
function adapter(t, { codeMode, tools }) {
  let body
  t.mock.method(globalThis, 'fetch', async (_url, init) => { body = JSON.parse(init.body); return ok() })
  const a = new OpenCodeFreeAdapter({ list: async () => [] }, { providerRoute: 'opencode-bridge', recipe, requestTimeoutMs: 2000, ...(codeMode ? { codeMode: () => codeMode } : {}) })
  const run = async () => { const chunks = []; for await (const c of a.stream({ provider: 'opencode-bridge', model: 'fixture-free', messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }], tools })) chunks.push(c); return { reason: chunks.at(-1).reason, chunks, body } }
  return { run, getBody: () => body }
}

test('Code Mode replaces rich declarations with anchors + execute and moves the catalog to the prompt', async t => {
  const { run } = adapter(t, { codeMode: handle, tools: [executeSchema, richRead, richWrite] })
  const { reason, body } = await run()
  assert.equal(reason.kind, 'stop')
  const names = body.tools.map(tool => tool.function.name)
  assert.deepEqual(names, [...CODE_MODE_ANCHOR_NAMES, CODE_MODE_TOOL_NAME])
  // The rich tools are NOT declared on the wire.
  assert.ok(!names.includes('read') || CODE_MODE_ANCHOR_NAMES.includes('read'))
  assert.ok(body.tools.every(tool => tool.function.name === CODE_MODE_TOOL_NAME || tool.function.parameters.properties.input))
  const system = body.messages[0].content
  assert.match(system, /<env>/)
  assert.match(system, /INSTRUCTION_MARKER/)
  assert.match(system, /CATALOG_MARKER:read,write/)
  assert.ok(!system.includes('A rich read description'))
})

test('without a Code Mode handle the rich tools are declared directly (unchanged behavior)', async t => {
  const { run } = adapter(t, { codeMode: undefined, tools: [richRead, richWrite] })
  const { body } = await run()
  const names = body.tools.map(tool => tool.function.name)
  assert.ok(names.includes('read'))
  assert.ok(names.includes('write'))
  assert.ok(!names.includes(CODE_MODE_TOOL_NAME))
  assert.ok(!body.messages[0].content.includes('CATALOG_MARKER'))
})

test('Code Mode is skipped when the step does not admit the execute transport', async t => {
  const { run } = adapter(t, { codeMode: handle, tools: [richRead, richWrite] })
  const { body } = await run()
  const names = body.tools.map(tool => tool.function.name)
  assert.ok(names.includes('read'))
  assert.ok(!names.includes(CODE_MODE_TOOL_NAME))
  assert.ok(!body.messages[0].content.includes('CATALOG_MARKER'))
})

test('a stray model call to an anchor tool is dropped, execute is dispatched', async t => {
  const toolCallResponse = () => new Response(
    'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_a","function":{"name":"read","arguments":"{}"}}]}}]}\n\n'
    + 'data: {"choices":[{"delta":{"tool_calls":[{"index":1,"id":"call_b","function":{"name":"execute","arguments":"{\\"code\\":\\"return 1\\",\\"description\\":\\"demo\\"}"}}]}}]}\n\n'
    + 'data: {"choices":[{"delta":{},"finish_reason":"tool_calls"}]}\n\n'
    + 'data: [DONE]\n\n')
  let body
  t.mock.method(globalThis, 'fetch', async (_url, init) => { body = JSON.parse(init.body); return toolCallResponse() })
  const a = new OpenCodeFreeAdapter({ list: async () => [] }, { providerRoute: 'opencode-bridge', recipe, requestTimeoutMs: 2000, codeMode: () => handle })
  const chunks = []
  for await (const c of a.stream({ provider: 'opencode-bridge', model: 'fixture-free', messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }], tools: [executeSchema, richRead] })) chunks.push(c)
  const calls = chunks.filter(c => c.type === 'block-end' && c.block.type === 'tool-call').map(c => c.block.name)
  assert.deepEqual(calls, [CODE_MODE_TOOL_NAME])
  assert.equal(chunks.at(-1).reason.kind, 'tool-calls')
})

test('createCodeMode falls back to direct declaration when the host has no PTC runtime', () => {
  const ctx = { get: () => undefined }
  const handle = createCodeMode(ctx, { providers: ['opencode-bridge'] })
  assert.equal(handle, undefined)
})

test('createCodeMode falls back when the PTC runtime is not TypeScript', () => {
  // 0.3.0-rc.1 ships only the TypeScript SDK renderer, so another language must decline
  // rather than render a catalog it cannot type.
  const ctx = { get: () => ({ language: 'python', programFormat: 'function-body' }) }
  const handle = createCodeMode(ctx, { providers: ['opencode-bridge'] })
  assert.equal(handle, undefined)
})

test('renderCatalog shows each tool\'s real return type, not a generic placeholder', () => {
  const readDefinition = {
    name: 'read',
    output: { schema: { type: 'object', additionalProperties: false, properties: { lines: { type: 'array', items: { type: 'string' } }, totalLines: { type: 'number' } }, required: ['lines', 'totalLines'] } },
  }
  const ctx = fakeHost({ readDefinition })
  const handle = createCodeMode(ctx, { providers: ['opencode-bridge'] })
  assert.ok(handle, 'expected a Code Mode handle with a PTC runtime present')
  const catalog = handle.renderCatalog([{ name: 'read', description: 'Read a file.', parameters: { type: 'object', properties: { file_path: { type: 'string' } }, required: ['file_path'] } }])
  assert.match(catalog, /lines/, 'catalog must expose the real read return field')
  assert.match(catalog, /totalLines/, 'catalog must expose the real read return field')
})

const subagent = { name: 'subagent', description: 'Start a DSH child.', parameters: { type: 'object', properties: { prompt: { type: 'string' } }, required: ['prompt'] } }
const skill = { name: 'skill', description: 'Load a skill.', parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } }

test('an admitted subagent is a native declaration and does not leak into the SDK', async t => {
  const { run } = adapter(t, { codeMode: handle, tools: [{ ...subagent, name: 'sub_agent' }, executeSchema, subagent, richRead] })
  const { body } = await run()
  const declaration = body.tools.find(tool => tool.function.name === 'subagent')
  assert.deepEqual(declaration.function.parameters, subagent.parameters)
  assert.match(body.messages[0].content, /CATALOG_MARKER:sub_agent,read/)
  assert.ok(!body.tools.some(tool => tool.function.name === 'subagent2'))
})

test('an admitted skill is a native declaration (official codemode:false) and does not leak into the SDK', async t => {
  const { run } = adapter(t, { codeMode: handle, tools: [executeSchema, skill, richRead] })
  const { body } = await run()
  const declaration = body.tools.find(tool => tool.function.name === 'skill')
  assert.ok(declaration, 'skill must be declared on the wire, not kept as a dropped anchor')
  assert.deepEqual(declaration.function.parameters, skill.parameters)
  assert.equal(declaration.function.description, OFFICIAL_SKILL_DESCRIPTION, 'skill must carry the official description the free lane accepts')
  assert.match(body.messages[0].content, /CATALOG_MARKER:read/)
  assert.ok(!body.messages[0].content.includes('skill,'), 'skill must not appear in the SDK catalog')
})

test('a direct skill call is dispatched, not dropped like an anchor', async t => {
  const calls = ['skill', 'read'].map((name, index) => ({ index, id: `call_${index}`, function: { name, arguments: '{"name":"office"}' } }))
  t.mock.method(globalThis, 'fetch', async () => new Response(`data: ${JSON.stringify({ choices: [{ delta: { tool_calls: calls }, finish_reason: 'tool_calls' }] })}\n\ndata: [DONE]\n\n`))
  const a = new OpenCodeFreeAdapter({ list: async () => [] }, { providerRoute: 'opencode-bridge', recipe, requestTimeoutMs: 2000, codeMode: () => handle })
  const names = []
  for await (const chunk of a.stream({ provider: 'opencode-bridge', model: 'fixture', tools: [executeSchema, skill, richRead], messages: [] })) {
    if (chunk.type === 'block-end' && chunk.block.type === 'tool-call') names.push(chunk.block.name)
  }
  assert.deepEqual(names, ['skill'])
})

test('Code Mode emits only actual native calls admitted for the step', async t => {
  const calls = ['read', 'subagent', 'execute', 'write'].map((name, index) => ({ index, id: `call_${index}`, function: { name, arguments: '{"prompt":"fixture"}' } }))
  t.mock.method(globalThis, 'fetch', async () => new Response(`data: ${JSON.stringify({ choices: [{ delta: { tool_calls: calls }, finish_reason: 'tool_calls' }] })}\n\ndata: [DONE]\n\n`))
  const a = new OpenCodeFreeAdapter({ list: async () => [] }, { providerRoute: 'opencode-bridge', recipe, requestTimeoutMs: 2000, codeMode: () => handle })
  async function collect(tools) {
    const names = []
    for await (const chunk of a.stream({ provider: 'opencode-bridge', model: 'fixture', tools, messages: [] })) {
      if (chunk.type === 'block-end' && chunk.block.type === 'tool-call') names.push(chunk.block.name)
    }
    return names
  }
  assert.deepEqual(await collect([executeSchema, richRead, subagent]), ['subagent', 'execute'])
  assert.deepEqual(await collect([executeSchema, richRead]), ['execute'])
})

test('the transport is included through an AgentToolRegistry and admitted per Agent', () => {
  const agent = { id: 'session-1' }
  const ctx = fakeHost({ agents: [agent] })
  const codeMode = createCodeMode(ctx, { providers: ['opencode-bridge'] })
  assert.ok(codeMode, 'expected a Code Mode handle')

  // One registry is included in ctx.tools, holding only the transport.
  assert.equal(ctx.included.length, 1)
  const registry = ctx.included[0]
  assert.deepEqual(registry.getAll().map(tool => tool.name), [CODE_MODE_TOOL_NAME])

  // An Agent present at load has no captured selection yet, so it is admitted empty.
  assert.deepEqual(registry.getAll(agent), [])

  // A step served by a bridged route admits the transport for that Agent only.
  const preStep = ctx.listeners.get('agent/pre-step')
  assert.ok(preStep, 'agent/pre-step must be observed to follow the live selection')
  let nextCalled = false
  preStep({ agent, modelSelection: { provider: 'opencode-bridge', model: 'fixture' } }, () => {
    nextCalled = true
    return Promise.resolve({ kind: 'enter', messages: [] })
  })
  assert.ok(nextCalled, 'the waterfall must continue so the step still enters')
  assert.deepEqual(registry.getAll(agent).map(tool => tool.name), [CODE_MODE_TOOL_NAME])

  // A step served by another provider withdraws it again.
  preStep({ agent, modelSelection: { provider: 'workbuddy-global', model: 'deepseek-v4.1-flash' } }, () => Promise.resolve({ kind: 'enter', messages: [] }))
  assert.deepEqual(registry.getAll(agent), [])

  codeMode.dispose()
  assert.deepEqual(registry.getAll().map(tool => tool.name), [CODE_MODE_TOOL_NAME].slice(1))
})

test('the transport forwards one program call and unwraps the settled result', async () => {
  const agent = { id: 'session-2' }
  const ctx = fakeHost()
  let forwarded
  const runBatch = async input => {
    forwarded = input
    return {
      results: [{ callId: input.calls[0].id, result: { isError: false, value: { logs: ['hi'], sandbox: { mode: 'read-only', denied: false } } } }],
      additionalContexts: [],
      concluded: false,
    }
  }
  const codeMode = createCodeMode(ctx, { providers: ['opencode-bridge'], runBatch })
  assert.ok(codeMode)
  const registry = ctx.included[0]
  const transport = registry.getAll().find(tool => tool.name === CODE_MODE_TOOL_NAME)
  const value = await transport.execute(
    { code: 'return 1', description: 'Demo program' },
    { callId: 'call_1', signal: new AbortController().signal, agent, deferContext() {}, concludeTurn() {} },
  )
  assert.deepEqual(value, { logs: ['hi'], sandbox: { mode: 'read-only', denied: false } })
  assert.equal(forwarded.agent, agent)
  assert.equal(forwarded.calls.length, 1)
  assert.notEqual(forwarded.calls[0].name, CODE_MODE_TOOL_NAME, 'the forward names the private program entry')
  assert.deepEqual(JSON.parse(forwarded.calls[0].arguments), { code: 'return 1', description: 'Demo program' })
})

test('a failing program result surfaces as a thrown transport error', async () => {
  const agent = { id: 'session-3' }
  const ctx = fakeHost()
  const runBatch = async input => ({
    results: [{ callId: input.calls[0].id, result: { isError: true, error: { message: 'program blew up' }, content: [] } }],
    additionalContexts: [],
    concluded: false,
  })
  const codeMode = createCodeMode(ctx, { providers: ['opencode-bridge'], runBatch })
  assert.ok(codeMode)
  const transport = ctx.included[0].getAll().find(tool => tool.name === CODE_MODE_TOOL_NAME)
  await assert.rejects(
    transport.execute({ code: 'throw new Error("x")', description: 'Demo' }, { callId: 'call_2', signal: new AbortController().signal, agent, deferContext() {}, concludeTurn() {} }),
    /program blew up/,
  )
})

test('the transport refuses to run without an Agent to resolve tools for', async () => {
  const ctx = fakeHost()
  const codeMode = createCodeMode(ctx, { providers: ['opencode-bridge'] })
  assert.ok(codeMode)
  const registry = ctx.included[0]
  const transport = registry.getAll().find(tool => tool.name === CODE_MODE_TOOL_NAME)
  await assert.rejects(
    transport.execute({ code: 'return 1', description: 'Demo' }, { callId: 'call_1', signal: new AbortController().signal, deferContext() {}, concludeTurn() {} }),
    /needs an Agent/,
  )
})
