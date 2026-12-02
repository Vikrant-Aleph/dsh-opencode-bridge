// Live verification of the official-aligned skill handling (issue #5 follow-up).
// Runs the REAL adapter with a Code Mode handle: skill must now be a native wire
// declaration (official codemode:false), not a dropped anchor.
//   D: new wire shape passes the gate (6 anchors + execute + subagent + skill).
//   E: the model calls skill directly; the adapter dispatches it under 'skill'.
import { writeFileSync, readFileSync } from 'node:fs'
import { FreeModelCatalog } from '../lib/catalog.js'
import { OpenCodeFreeAdapter } from '../lib/adapter.js'
import { createBunFetch } from '../lib/bun-transport.js'
import { projectIdentityFor } from '../lib/project-identity.js'
import { DEFAULT_PROTOCOL_USER_AGENT } from '../lib/protocol-defaults.js'
import { CODE_MODE_TOOL_NAME, DIRECT_SUBAGENT_TOOL_NAME, DIRECT_SKILL_TOOL_NAME } from '../lib/code-mode.js'

const MODEL = process.argv[2] || 'deepseek-v4.1-flash-free'
const noop = { debug() {}, info() {}, warn() {}, error() {} }
const transport = await createBunFetch({ timeoutMs: 90_000 })
const catalog = new FreeModelCatalog({ includeDeprecated: false, extraModels: [], refreshIntervalMs: 0 }, noop)

const executeTool = {
  name: CODE_MODE_TOOL_NAME,
  description: 'Execute a program against the available tools. Takes `code`, the program to execute, and `description`, a short summary of what it does. Call tools as `await tools.name(args)` per the SDK declarations in the system prompt. Only what you print or return is program output.',
  parameters: { type: 'object', properties: {
    code: { type: 'string', description: 'The program to execute, following the SDK in the system prompt.' },
    description: { type: 'string', description: 'Clear, concise description of what this program does, 5-10 words.' },
  }, required: ['code', 'description'], additionalProperties: false },
}
const subagentTool = {
  name: DIRECT_SUBAGENT_TOOL_NAME,
  description: 'Delegate a self-contained task to a subagent that works in its own context and returns its result.',
  parameters: { type: 'object', properties: {
    description: { type: 'string', description: 'A short (3-5 word) description of the delegated task.' },
    prompt: { type: 'string', description: 'The complete, self-contained task for the subagent.' },
  }, required: ['description', 'prompt'], additionalProperties: false },
}
// Real DSH skill tool schema (dsh-tool-skill): single required string `name`.
const skillTool = {
  name: DIRECT_SKILL_TOOL_NAME,
  description: 'Load the full instructions for a skill. Call it before acting on a task that names or clearly matches a skill in the session skill catalog.',
  parameters: { type: 'object', properties: {
    name: { type: 'string', description: 'The exact skill name from the available skills list.' },
  }, required: ['name'], additionalProperties: false },
}

const handle = {
  dispose() {},
  instruction: 'Call tools from the SDK below as `await tools.name(args)` inside `execute`. If `subagent` or `skill` is declared for this step, call it directly, not through the SDK. Do not call protocol anchors or guess tool names.',
  renderCatalog: tools => '```ts\n' + tools.map(t => `declare function ${t.name}(args: Record<string, unknown>): Promise<unknown>;`).join('\n') + '\n```',
}

const dumpPath = new URL('./issue5-skill-direct-dump.jsonl', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const adapter = new OpenCodeFreeAdapter(catalog, {
  providerRoute: 'opencode-bridge',
  recipe: { baseUrl: 'https://opencode.ai/inference/v1', apiKey: 'public', userAgent: DEFAULT_PROTOCOL_USER_AGENT, client: 'cli', project: projectIdentityFor(process.cwd()) ?? 'global', extraHeaders: {} },
  requestTimeoutMs: 90_000,
  toolStrict: true,
  minOutputTokens: 32_000,
  tracing: true,
  codeMode: () => handle,
  logger: noop,
  dumpRequestsTo: dumpPath,
})
adapter.setTransport(transport)

async function run(label, text) {
  const chunks = []
  for await (const chunk of adapter.stream({
    provider: 'opencode-bridge', model: MODEL, sessionId: `skill-direct-${Date.now()}`,
    system: 'You are a test harness.',
    messages: [{ role: 'user', content: [{ type: 'text', text }] }],
    tools: [executeTool, subagentTool, skillTool],
  })) chunks.push(chunk)
  const terminal = chunks.at(-1)
  const reply = chunks.filter(c => c.type === 'text-delta').map(c => c.text).join('')
  const calls = chunks.filter(c => c.type === 'block-end' && c.block?.type === 'tool-call').map(c => ({ name: c.block.name, arguments: c.block.arguments }))
  console.log(`[${label}] finish=${terminal?.reason?.kind}${terminal?.reason?.failure ? '/' + terminal.reason.failure.code : ''} text=${JSON.stringify(reply.slice(0, 60))} calls=${JSON.stringify(calls)}`)
  return { label, finish: terminal?.reason?.kind, code: terminal?.reason?.failure?.code, text: reply, calls }
}

const results = []
results.push(await run('D shape', 'Reply with exactly PROBE_D_OK. Do not call tools.'))
results.push(await run('E skill-call', 'Call the skill tool with name="office". Call nothing else.'))

// Inspect the exact wire bodies the adapter produced.
const dumps = readFileSync(dumpPath, 'utf8').trim().split('\n').map(line => JSON.parse(line))
const wire = dumps.map(d => ({ request: d.request, bytes: d.bytes, tools: d.body.tools.map(t => t.function.name) }))
console.log('wire:', JSON.stringify(wire, null, 1))

if (typeof transport.close === 'function') await transport.close()
catalog.dispose()
writeFileSync(new URL('./issue5-skill-direct-result.json', import.meta.url), JSON.stringify({ at: new Date().toISOString(), model: MODEL, results, wire }, null, 2) + '\n')
console.log('Saved artifacts/issue5-skill-direct-result.json')
