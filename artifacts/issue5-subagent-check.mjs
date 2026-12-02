// Does the REAL DSH subagent description (direct since 1.2.1) pass the gate?
// Compare against the real DSH skill description (known to fail). Single variable.
import { createBunFetch } from '../lib/bun-transport.js'
import { projectIdentityFor } from '../lib/project-identity.js'
import { DEFAULT_PROTOCOL_USER_AGENT } from '../lib/protocol-defaults.js'
import { buildChatMessages, buildHeaders, mintSessionId, mintRequestId, defaultEnvironmentInstructions, planTools } from '../lib/opencode-protocol.js'

const MODEL = 'deepseek-v4.1-flash-free'
const BASE = 'https://opencode.ai/inference/v1'
const recipe = { baseUrl: BASE, apiKey: 'public', userAgent: DEFAULT_PROTOCOL_USER_AGENT, client: 'cli', project: projectIdentityFor(process.cwd()) ?? 'global', extraHeaders: {} }
const transport = await createBunFetch({ timeoutMs: 90_000 })
const executeTool = { name: 'execute', description: 'Execute a program against the available tools. Takes `code`, the program to execute, and `description`, a short summary of what it does. Call tools as `await tools.name(args)` per the SDK declarations in the system prompt. Only what you print or return is program output.', parameters: { type: 'object', properties: { code: { type: 'string', description: 'The program to execute, following the SDK in the system prompt.' }, description: { type: 'string', description: 'Clear, concise description of what this program does, 5-10 words.' } }, required: ['code', 'description'], additionalProperties: false } }
const anchor = name => ({ type: 'function', function: { name, description: 'Protocol anchor. Do not call this tool directly; use execute.', parameters: { type: 'object', properties: { input: { type: 'string' } }, required: ['input'], additionalProperties: false }, strict: false } })

const REAL_SUBAGENT_DESC = "Delegate a self-contained task to a subagent (a separate agent that works in its own context) to offload focused, independent work — research, a scoped implementation, an analysis — so it does not consume this conversation's context. The subagent returns its result, not its intermediate steps. This tool starts an independently managed subagent and immediately returns its name. If you are still online when it finishes, the runtime automatically delivers its completion notice. The notice includes the final answer unless the child sent you a message just before finishing. Use `send_message` to steer it while running or continue its conversation after it finishes. Omit `provider`, `model`, and `reasoning_effort` to use child defaults, falling back to compatible parent values."
const REAL_SUBAGENT_SCHEMA = { type: 'object', properties: { description: { type: 'string', description: 'A short (3-5 word) description of the delegated task, for display.' }, prompt: { type: 'string', description: 'The complete, self-contained task for the subagent.' }, name: { type: 'string', description: 'Optional short name for the subagent.' } }, required: ['description', 'prompt'] }
const OFFICIAL_SKILL_DESC = "Load a specialized skill's instructions and resources into the current conversation when the task at hand matches its description.\n\nThe skill ID must match an available skill or a skill explicitly referenced by the user."
const nameSchema = { type: 'object', properties: { name: { type: 'string', description: 'The exact skill name from the available skills list.' } }, required: ['name'], additionalProperties: false }
const INSTRUCTION = 'Call tools from the SDK below as `await tools.name(args)` inside `execute`. If `subagent` or `skill` is declared for this step, call it directly, not through the SDK. Do not call protocol anchors or guess tool names.'
const env = defaultEnvironmentInstructions() + '\n\n' + INSTRUCTION + '\n\n```ts\ndeclare function read(args: Record<string, unknown>): Promise<unknown>;\n```'

async function raw(label, directTools, marker) {
  const plan = planTools(directTools, { strict: true })
  const wireTools = [...['read', 'write', 'edit', 'glob', 'grep', 'websearch'].map(anchor), ...plan.tools]
  const chat = buildChatMessages({ provider: 'opencode-bridge', model: MODEL, system: 'You are a test harness.', messages: [{ role: 'user', content: [{ type: 'text', text: `Reply with exactly ${marker}. Do not call tools.` }] }], tools: directTools }, plan, undefined, { environment: env, requireReasoning: false })
  const body = { model: MODEL, messages: chat, tools: wireTools, stream: true, stream_options: { include_usage: true }, max_completion_tokens: 32000 }
  const res = await transport(`${BASE}/chat/completions`, { method: 'POST', headers: buildHeaders(recipe, mintSessionId(), mintRequestId(), { tracing: true }), body: JSON.stringify(body), signal: AbortSignal.timeout(90_000) })
  let detail = ''
  if (!res.ok) { const t = await res.text(); try { detail = JSON.parse(t)?.error?.type } catch {} } else { try { await res.body.cancel() } catch {}; detail = 'ok' }
  console.log(`[${label}] status=${res.status} ${detail}`)
}

// Real DSH subagent description, direct (skill kept as anchor so only subagent varies).
await raw('real-subagent-desc', [executeTool, { name: 'subagent', description: REAL_SUBAGENT_DESC, parameters: REAL_SUBAGENT_SCHEMA }, { name: 'skill', description: 'Protocol anchor. Do not call this tool directly; use execute.', parameters: { type: 'object', properties: { input: { type: 'string' } }, required: ['input'], additionalProperties: false } }], 'SUB_OK')
// Planned skill fix: official description + DSH {name} schema, direct, alongside real subagent.
await raw('skill-fix official-desc', [executeTool, { name: 'subagent', description: REAL_SUBAGENT_DESC, parameters: REAL_SUBAGENT_SCHEMA }, { name: 'skill', description: OFFICIAL_SKILL_DESC, parameters: nameSchema }], 'FIX_OK')
if (typeof transport.close === 'function') await transport.close()
