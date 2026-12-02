// Single-variable control: A' = the EXACT hand-built body that passed at 13:18Z
// (7 anchors incl. skill + execute + subagent). D' = real adapter, new shape
// (6 anchors + execute + subagent + real skill). Capture Retry-After signatures.
import { createBunFetch } from '../lib/bun-transport.js'
import { projectIdentityFor } from '../lib/project-identity.js'
import { DEFAULT_PROTOCOL_USER_AGENT } from '../lib/protocol-defaults.js'
import { buildChatMessages, buildHeaders, mintSessionId, mintRequestId, defaultEnvironmentInstructions, planTools } from '../lib/opencode-protocol.js'
import { FreeModelCatalog } from '../lib/catalog.js'
import { OpenCodeFreeAdapter } from '../lib/adapter.js'

const MODEL = 'deepseek-v4.1-flash-free'
const BASE = 'https://opencode.ai/inference/v1'
const recipe = { baseUrl: BASE, apiKey: 'public', userAgent: DEFAULT_PROTOCOL_USER_AGENT, client: 'cli', project: projectIdentityFor(process.cwd()) ?? 'global', extraHeaders: {} }
const transport = await createBunFetch({ timeoutMs: 90_000 })

const executeTool = { name: 'execute', description: 'Execute a program against the available tools. Takes `code`, the program to execute, and `description`, a short summary of what it does. Call tools as `await tools.name(args)` per the SDK declarations in the system prompt. Only what you print or return is program output.', parameters: { type: 'object', properties: { code: { type: 'string', description: 'The program to execute, following the SDK in the system prompt.' }, description: { type: 'string', description: 'Clear, concise description of what this program does, 5-10 words.' } }, required: ['code', 'description'], additionalProperties: false } }
const subagentTool = { name: 'subagent', description: 'Delegate a self-contained task to a subagent that works in its own context and returns its result.', parameters: { type: 'object', properties: { description: { type: 'string', description: 'A short (3-5 word) description of the delegated task.' }, prompt: { type: 'string', description: 'The complete, self-contained task for the subagent.' }, name: { type: 'string', description: 'Optional short name for the subagent.' } }, required: ['description', 'prompt'], additionalProperties: false } }
const skillReal = { name: 'skill', description: 'Load the full instructions for a skill. Call it before acting on a task that names or clearly matches a skill in the session skill catalog.', parameters: { type: 'object', properties: { name: { type: 'string', description: 'The exact skill name from the available skills list.' } }, required: ['name'], additionalProperties: false } }
const anchor = name => ({ type: 'function', function: { name, description: 'Protocol anchor. Do not call this tool directly; use execute.', parameters: { type: 'object', properties: { input: { type: 'string' } }, required: ['input'], additionalProperties: false }, strict: false } })
const INSTRUCTION = 'Call tools from the SDK below as `await tools.name(args)` inside `execute`. If `subagent` or `skill` is declared for this step, call it directly, not through the SDK. Do not call protocol anchors or guess tool names.'
const sdk = '```ts\ndeclare function read(args: Record<string, unknown>): Promise<unknown>;\n```'

async function raw(label, wireTools, chat) {
  const body = { model: MODEL, messages: chat, tools: wireTools, stream: true, stream_options: { include_usage: true }, max_completion_tokens: 32000 }
  const serialized = JSON.stringify(body)
  const headers = buildHeaders(recipe, mintSessionId(), mintRequestId(), { tracing: true })
  const res = await transport(`${BASE}/chat/completions`, { method: 'POST', headers, body: serialized, signal: AbortSignal.timeout(90_000) })
  let detail = ''
  if (!res.ok) {
    const text = await res.text()
    try { const j = JSON.parse(text); detail = `type=${j?.error?.type} msg=${String(j?.error?.message).slice(0, 90)}` } catch { detail = text.slice(0, 90) }
  } else {
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = ''
    while (buf.length < 2000) { const { done, value } = await reader.read(); if (done) break; buf += dec.decode(value, { stream: true }); if (buf.includes('[DONE]')) break }
    try { await reader.cancel() } catch {}
    detail = (buf.match(/"content":"([^"]{1,40})"/) ?? [])[1] ?? 'stream-ok'
  }
  const ra = res.headers.get('retry-after')
  const midnight = ra ? (() => { const d = new Date(Date.now() + Number(ra) * 1000); return `${d.toISOString()} (utcMidnight=${d.getUTCHours() === 0})` })() : '-'
  console.log(`[${label}] status=${res.status} retryAfter=${ra ?? '-'} -> ${midnight} ${detail}`)
}

const env = defaultEnvironmentInstructions() + '\n\n' + INSTRUCTION + '\n\n' + sdk
const userMsg = text => [{ role: 'user', content: [{ type: 'text', text }] }]

// A' — exact old control shape: 7 anchors (incl skill) + execute + subagent.
{
  const plan = planTools([executeTool, subagentTool], { strict: true })
  const wireTools = [...['read', 'write', 'edit', 'glob', 'grep', 'websearch', 'skill'].map(anchor), ...plan.tools]
  const chat = buildChatMessages({ provider: 'opencode-bridge', model: MODEL, system: 'You are a test harness.', messages: userMsg('Reply with exactly CONTROL_OK. Do not call tools.'), tools: [executeTool, subagentTool] }, plan, undefined, { environment: env, requireReasoning: false })
  await raw("A' old-shape control", wireTools, chat)
}

// D2 — hand-built NEW shape: 6 anchors + execute + subagent + real skill.
{
  const plan = planTools([executeTool, subagentTool, skillReal], { strict: true })
  const wireTools = [...['read', 'write', 'edit', 'glob', 'grep', 'websearch'].map(anchor), ...plan.tools]
  const chat = buildChatMessages({ provider: 'opencode-bridge', model: MODEL, system: 'You are a test harness.', messages: userMsg('Reply with exactly NEWSHAPE_OK. Do not call tools.'), tools: [executeTool, subagentTool, skillReal] }, plan, undefined, { environment: env, requireReasoning: false })
  await raw('D2 new-shape hand-built', wireTools, chat)
}

// D3 — real adapter, new shape, with diagnostics captured.
{
  const lines = []
  const logger = { debug() {}, info() {}, warn(m, s, d) { lines.push(['warn', s, d]) }, error(m, s, d) { lines.push(['error', s, d]) }, getLevel: () => 'debug' }
  const catalog = new FreeModelCatalog({ includeDeprecated: false, extraModels: [], refreshIntervalMs: 0 }, { debug() {}, info() {}, warn() {}, error() {} })
  const adapter = new OpenCodeFreeAdapter(catalog, { providerRoute: 'opencode-bridge', recipe, requestTimeoutMs: 90_000, toolStrict: true, minOutputTokens: 32_000, tracing: true, codeMode: () => ({ dispose() {}, instruction: INSTRUCTION, renderCatalog: () => sdk }), logger })
  adapter.setTransport(transport)
  const chunks = []
  for await (const c of adapter.stream({ provider: 'opencode-bridge', model: MODEL, sessionId: `ctrl-${Date.now()}`, system: 'You are a test harness.', messages: userMsg('Reply with exactly ADAPTER_OK. Do not call tools.'), tools: [executeTool, subagentTool, skillReal] })) chunks.push(c)
  const t = chunks.at(-1)
  console.log(`[D3 real-adapter] finish=${t?.reason?.kind}${t?.reason?.failure ? '/' + t.reason.failure.code : ''}`)
  for (const [lvl, s, d] of lines) if (s === 'stream failed') console.log('  diag:', JSON.stringify(d))
  catalog.dispose()
}

if (typeof transport.close === 'function') await transport.close()
