// Determinism check: DSH skill description vs official description, same {name} schema,
// interleaved, two rounds. Everything else identical to the passing variants.
import { createBunFetch } from '../lib/bun-transport.js'
import { projectIdentityFor } from '../lib/project-identity.js'
import { DEFAULT_PROTOCOL_USER_AGENT } from '../lib/protocol-defaults.js'
import { buildChatMessages, buildHeaders, mintSessionId, mintRequestId, defaultEnvironmentInstructions, planTools } from '../lib/opencode-protocol.js'

const MODEL = 'deepseek-v4.1-flash-free'
const BASE = 'https://opencode.ai/inference/v1'
const recipe = { baseUrl: BASE, apiKey: 'public', userAgent: DEFAULT_PROTOCOL_USER_AGENT, client: 'cli', project: projectIdentityFor(process.cwd()) ?? 'global', extraHeaders: {} }
const transport = await createBunFetch({ timeoutMs: 90_000 })
const executeTool = { name: 'execute', description: 'Execute a program against the available tools. Takes `code`, the program to execute, and `description`, a short summary of what it does. Call tools as `await tools.name(args)` per the SDK declarations in the system prompt. Only what you print or return is program output.', parameters: { type: 'object', properties: { code: { type: 'string', description: 'The program to execute, following the SDK in the system prompt.' }, description: { type: 'string', description: 'Clear, concise description of what this program does, 5-10 words.' } }, required: ['code', 'description'], additionalProperties: false } }
const subagentTool = { name: 'subagent', description: 'Delegate a self-contained task to a subagent that works in its own context and returns its result.', parameters: { type: 'object', properties: { description: { type: 'string', description: 'A short (3-5 word) description of the delegated task.' }, prompt: { type: 'string', description: 'The complete, self-contained task for the subagent.' } }, required: ['description', 'prompt'], additionalProperties: false } }
const anchor = name => ({ type: 'function', function: { name, description: 'Protocol anchor. Do not call this tool directly; use execute.', parameters: { type: 'object', properties: { input: { type: 'string' } }, required: ['input'], additionalProperties: false }, strict: false } })
const DSH_DESC = 'Load the full instructions for a skill. Call it before acting on a task that names or clearly matches a skill in the session skill catalog.'
const OFFICIAL_DESC = "Load a specialized skill's instructions and resources into the current conversation when the task at hand matches its description.\n\nThe skill ID must match an available skill or a skill explicitly referenced by the user."
const nameSchema = { type: 'object', properties: { name: { type: 'string', description: 'The exact skill name from the available skills list.' } }, required: ['name'], additionalProperties: false }
const INSTRUCTION = 'Call tools from the SDK below as `await tools.name(args)` inside `execute`. If `subagent` or `skill` is declared for this step, call it directly, not through the SDK. Do not call protocol anchors or guess tool names.'
const env = defaultEnvironmentInstructions() + '\n\n' + INSTRUCTION + '\n\n```ts\ndeclare function read(args: Record<string, unknown>): Promise<unknown>;\n```'

async function raw(label, desc, marker) {
  const caller = [executeTool, subagentTool, { name: 'skill', description: desc, parameters: nameSchema }]
  const plan = planTools(caller, { strict: true })
  const wireTools = [...['read', 'write', 'edit', 'glob', 'grep', 'websearch'].map(anchor), ...plan.tools]
  const chat = buildChatMessages({ provider: 'opencode-bridge', model: MODEL, system: 'You are a test harness.', messages: [{ role: 'user', content: [{ type: 'text', text: `Reply with exactly ${marker}. Do not call tools.` }] }], tools: caller }, plan, undefined, { environment: env, requireReasoning: false })
  const body = { model: MODEL, messages: chat, tools: wireTools, stream: true, stream_options: { include_usage: true }, max_completion_tokens: 32000 }
  const res = await transport(`${BASE}/chat/completions`, { method: 'POST', headers: buildHeaders(recipe, mintSessionId(), mintRequestId(), { tracing: true }), body: JSON.stringify(body), signal: AbortSignal.timeout(90_000) })
  let detail = ''
  if (!res.ok) { const t = await res.text(); try { detail = JSON.parse(t)?.error?.type } catch {} } else { try { await res.body.cancel() } catch {}; detail = 'ok' }
  console.log(`[${label}] status=${res.status} ${detail}`)
}

for (let round = 1; round <= 2; round++) {
  await raw(`r${round} DSH-desc`, DSH_DESC, `DSH_${round}`)
  await raw(`r${round} official-desc`, OFFICIAL_DESC, `OFF_${round}`)
}
if (typeof transport.close === 'function') await transport.close()
