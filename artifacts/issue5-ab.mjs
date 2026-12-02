// Issue #5 discrimination probe. Opt-in live quota; 3 small requests.
// Builds the EXACT wire body the plugin produces (via exported protocol fns),
// bypassing the model catalog (models.opencode.ai has been unreachable today).
//
//   A control-codemode      : Code Mode wire (anchors+execute+subagent), minimal prompt.
//   B post-skill-codemode   : SAME wire tools + injected <skill_content> + office tools in SDK catalog.
//   C rich-direct           : direct declaration of many REAL rich DSH tools (no Code Mode).
//
// Read: if A passes and B fails -> post-skill content/shape triggers the gate (shape hypothesis).
//       if A and B both pass   -> Code Mode post-skill shape is fine (points to per-IP quota for #5).
//       if A passes and C fails-> richness gate still active (confirms A/B failures would be shape, not quota).
//       if A fails             -> this egress is currently quota-blocked; A/B/C inconclusive.
import { createBunFetch } from '../lib/bun-transport.js'
import { projectIdentityFor } from '../lib/project-identity.js'
import { DEFAULT_PROTOCOL_USER_AGENT } from '../lib/protocol-defaults.js'
import {
  buildChatMessages, buildHeaders, mintSessionId, mintRequestId,
  defaultEnvironmentInstructions, planTools,
} from '../lib/opencode-protocol.js'
import { CODE_MODE_ANCHOR_NAMES, CODE_MODE_TOOL_NAME, DIRECT_SUBAGENT_TOOL_NAME } from '../lib/code-mode.js'

const MODEL = process.argv[2] || 'deepseek-v4.1-flash-free'
const BASE = 'https://opencode.ai/inference/v1'
const recipe = {
  baseUrl: BASE, apiKey: 'public', userAgent: DEFAULT_PROTOCOL_USER_AGENT,
  client: 'cli', project: projectIdentityFor(process.cwd()) ?? 'global', extraHeaders: {},
}
const transport = await createBunFetch({ timeoutMs: 90_000 })

const str = { type: 'string' }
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
    name: { type: 'string', description: 'Optional short name for the subagent.' },
  }, required: ['description', 'prompt'], additionalProperties: false },
}
const anchors = CODE_MODE_ANCHOR_NAMES.map(name => ({
  type: 'function',
  function: {
    name, description: 'Protocol anchor. Do not call this tool directly; use execute.',
    parameters: { type: 'object', properties: { input: { type: 'string' } }, required: ['input'], additionalProperties: false },
    strict: false,
  },
}))
const INSTRUCTION = 'Call tools from the SDK below as `await tools.name(args)` inside `execute`. If `subagent` is declared for this step, call it directly, not through the SDK. Do not call protocol anchors or guess tool names.'

function sdkCatalog(names) {
  return '```ts\n' + names.map(n => `declare function ${n}(args: Record<string, unknown>): Promise<unknown>;`).join('\n') + '\n```'
}
const baseSdk = ['read', 'write', 'edit', 'glob', 'grep', 'web_search', 'skill', 'todo_write', 'ask_user_question']
const officeSdk = [...baseSdk, 'office_render', 'office_convert', 'office_recalculate']

const OFFICE_SKILL = [
  '<skill_content name="office">',
  '<skill_resources>',
  'Base directory for this skill: C:\\Users\\Vikrant\\.dsh\\skills\\office',
  'Resolve relative paths mentioned by this skill against the base directory before using them. Load referenced resources only as needed.',
  '</skill_resources>',
  '',
  '<skill_instructions>',
  '# Office\nCreate, read, edit, and validate Office documents. Load before rendering, conversion, or recalculation to enable office_render, office_convert, and office_recalculate next step. Use office_render to view pages as images, office_convert to change formats, and office_recalculate to refresh formulas. Always validate the output file after writing. Prefer the bundled Python libraries (python-docx, python-pptx, openpyxl) for generation.',
  '</skill_instructions>',
  '</skill_content>',
].join('\n')

function codeModeOptions({ postSkill }) {
  const environment = defaultEnvironmentInstructions() + '\n\n' + INSTRUCTION + '\n\n' + sdkCatalog(postSkill ? officeSdk : baseSdk)
  const callerTools = [executeTool, subagentTool]
  const plan = planTools(callerTools, { strict: true })
  const wireTools = [...anchors, ...plan.tools]
  const messages = []
  if (postSkill) {
    messages.push({ role: 'user', content: [{ type: 'text', text: 'Load the office skill, then reply.' }] })
    messages.push({ role: 'assistant', content: [
      { type: 'tool-call', id: 'call_probe_exec', name: 'execute', arguments: JSON.stringify({ code: "await tools.skill({name:'office'})", description: 'load office skill' }) },
    ] })
    messages.push({ role: 'tool', toolCallId: 'call_probe_exec', content: [{ type: 'text', text: OFFICE_SKILL }] })
    messages.push({ role: 'user', content: [{ type: 'text', text: OFFICE_SKILL }] })
  }
  messages.push({ role: 'user', content: [{ type: 'text', text: `Reply with exactly ${postSkill ? 'PROBE_B_OK' : 'PROBE_A_OK'}. Do not call tools.` }] })
  const options = { provider: 'opencode-bridge', model: MODEL, system: 'You are a test harness.', messages, tools: callerTools }
  const chat = buildChatMessages(options, plan, undefined, { environment, requireReasoning: false })
  return { wireTools, chat }
}

// Real rich DSH tools (actual descriptions + complex schemas) for the direct-declaration case.
const richTools = [
  { name: 'workflow', description: 'Run a JavaScript workflow script that orchestrates subagents at scale. Use this for work that fans out across many independent pieces — an audit over many files, a migration, multi-angle research, adversarial verification of findings — where you write the orchestration as a script instead of delegating turn by turn. Script-body hooks: agent(prompt, opts?), pipeline(items, ...stages), parallel(thunks), phase(title), log(message), args. Misused hooks end the whole script instead of producing null.',
    parameters: { type: 'object', properties: {
      script: { type: 'string', description: 'The plain JavaScript body, not TypeScript; top-level await is allowed. End with return <value>.' },
      meta: { type: 'object', description: 'The workflow identity as plain JSON, not code.', additionalProperties: true, properties: {
        name: { type: 'string', description: 'Short kebab-case workflow name.' },
        description: { type: 'string', description: 'One-line description of what the workflow does.' },
        phases: { type: 'array', description: 'Optional phase declarations matched by phase() calls.', items: { type: 'object', additionalProperties: true, properties: { title: { type: 'string' }, detail: { type: 'string' } }, required: ['title'] } },
      }, required: ['name', 'description'] },
      args: { type: 'object', description: 'Optional JSON input exposed to the script as the args global.', additionalProperties: true },
      run_in_background: { type: 'boolean', description: 'Run as a background job: return a job id immediately instead of waiting.' },
    }, required: ['script', 'meta'], additionalProperties: false } },
  { name: 'codex_image_generate', description: 'Generate or edit images when the user asks for image output. Select relevant references from the requested project files, session attachments or earlier tool results. Inspect local candidates with read_image and pass only the chosen images in referenceImages. Use existing attachmentIds directly. Omit references for independent text-to-image generation. For numbered annotations include the clean source and location guide, describe the changes and coordinates, and remove markers from the output.',
    parameters: { type: 'object', properties: {
      prompt: { type: 'string', description: 'Write a self-contained prompt with the intended use, subject, and relevant composition or style. Preserve exact requested text.' },
      model: { type: 'string', description: 'Optional image engine. Flare and Sunburst are experimental request options; override only when explicitly requested.', enum: ['gpt-image-2', 'gpt-image-2.5-flare', 'gpt-image-2.5-sunburst', 'gpt-image-2.6-flare', 'gpt-image-2.6-sunburst'] },
      size: { type: 'string', description: 'Omit for automatic sizing. For an explicit aspect ratio, use valid pixel dimensions, e.g. 1536x1024.' },
      quality: { type: 'string', description: 'Omit to use the configured image quality.', enum: ['auto', 'low', 'medium', 'high', 'xhigh', 'max'] },
      background: { type: 'string', description: 'Optional background mode.', enum: ['auto', 'transparent', 'opaque'] },
      referenceImages: { type: 'array', description: 'Select 1-5 images for reference-guided creation or edits.', items: { type: 'object', additionalProperties: false, properties: { attachmentId: { type: 'string' }, filePath: { type: 'string' }, mediaType: { type: 'string' }, bytes: { type: 'integer' }, width: { type: 'integer' }, height: { type: 'integer' } } } },
    }, required: ['prompt'], additionalProperties: false } },
  { name: 'schedule_create', description: 'Create a scheduled task. At each occurrence of rrule, prompt is delivered to the target session as a scheduled message from the user. The result includes the task id and the next occurrence as scheduledAt in UTC and scheduledAtLocal in the zone of rrule. After downtime, only the latest missed occurrence is delivered. Delivery can repeat after a crash.',
    parameters: { type: 'object', properties: {
      title: { type: 'string', description: 'Task name of at most 120 characters in the user language: action plus object.' },
      prompt: { type: 'string', description: 'Instruction delivered at each occurrence.' },
      rrule: { type: 'string', description: 'Supported RFC 5545 subset: one DTSTART line, a newline, and one RRULE line. DTSTART ends in Z for UTC or carries TZID with an IANA time zone.' },
      target: { type: 'string', description: 'this_session delivers to this session; new_once delivers to the same new session every time; new opens a different new session for each delivery.', enum: ['this_session', 'new_once', 'new'] },
    }, required: ['title', 'prompt', 'rrule', 'target'], additionalProperties: false } },
  { name: 'ask_user_question', description: 'Ask the user a concise question when you need confirmation, a choice, or missing information before proceeding. An answer item with empty selected and no custom means the user skipped that question: continue without it, do not ask it again, and do not treat the skip as permission.',
    parameters: { type: 'object', properties: {
      questions: { type: 'array', description: 'Questions to ask the user before continuing.', items: { type: 'object', additionalProperties: true, properties: {
        id: { type: 'string', description: 'Stable id for this question; echoed in the answer.' },
        question: { type: 'string', description: 'The specific question to ask the user.' },
        header: { type: 'string', description: 'Optional short heading for the question.' },
        options: { type: 'array', description: 'Optional choices to show the user.', items: { type: 'object', additionalProperties: true, properties: { label: { type: 'string' }, description: { type: 'string' } }, required: ['label'] } },
        multi_select: { type: 'boolean', description: 'Whether the user may select more than one option.' },
      }, required: ['id', 'question'] } },
    }, required: ['questions'], additionalProperties: false } },
  { name: 'subagent_codex', description: 'Delegate a self-contained task to a subagent (a separate agent that works in its own context) to offload focused, independent work — research, a scoped implementation, an analysis — so it does not consume this conversation context. The subagent returns its result, not its intermediate steps. This tool starts an independently managed subagent and immediately returns its name. If you are still online when it finishes, the runtime automatically delivers its completion notice. This backend does not accept follow-up messages.',
    parameters: { type: 'object', properties: {
      description: { type: 'string', description: 'A short (3-5 word) description of the delegated task, for display.' },
      prompt: { type: 'string', description: 'The complete, self-contained task for the subagent. It does not share this conversation context, so include everything it needs.' },
      name: { type: 'string', description: 'Optional short name for the subagent, unique among the subagents you create: lower-case letters, digits, and hyphens, starting with a letter, at most 32 characters.' },
      cwd: { type: 'string', description: 'Initial child working directory. Relative paths use your current directory; omitted inherits it.' },
    }, required: ['description', 'prompt'], additionalProperties: false } },
  { name: 'codex_sketch', description: 'Edit the sketch board in this session using native editable strokes and layers. Use for @sketch requests and explicit follow-up edits to that drawing. Start with inspect for the runId, documentId, revision and command reference. Draw with the svg op whenever possible: one SVG document per stage is far faster and richer than hand-placed strokes, and still becomes native editable strokes. Draw with depth, not flat colour: skies, skin, metal and glass take real linear/radial gradients, glows, shadows, haze and distant things take a feGaussianBlur filter. Apply atomic batches and preview between stages. When drawing from a reference, choose the relevant image and call reference with its attachmentId once after inspect to put it on the board as a hidden picture layer.',
    parameters: { type: 'object', properties: {
      action: { type: 'string', description: 'The sketch operation to run.', enum: ['inspect', 'apply', 'undo', 'reference', 'preview', 'measure', 'save', 'finish'] },
      runId: { type: 'string', description: 'From inspect; required for all other actions. Never reuse a stopped run.' },
      documentId: { type: 'string', description: 'From inspect; required except for inspect.' },
      revision: { type: 'integer', description: 'From latest response; required for apply/reference/save/finish.' },
      commands: { type: 'array', description: 'A native command array. Use named objects and update existing IDs; prefer Bezier start + segments for curves.', items: { type: 'object', additionalProperties: true, properties: { op: { type: 'string', enum: ['stroke', 'object', 'layer', 'resize', 'svg'] }, id: { type: 'string' }, svg: { type: 'string' } }, required: ['op'] } },
      mode: { type: 'string', description: 'preview only: side = reference and your drawing next to each other; diff = reference, drawing and a difference heat map.', enum: ['side', 'diff'] },
    }, required: ['action'], additionalProperties: false } },
  { name: 'team_task_update', description: 'Compare-and-set a shared task action using the latest revision from team_task_get or team_task_list.',
    parameters: { type: 'object', properties: {
      task_id: { type: 'string', description: 'Shared task id.' },
      expected_revision: { type: 'integer', description: 'Current task revision used as the CAS precondition.' },
      action: { type: 'string', description: 'Task transition to apply.', enum: ['claim', 'release', 'edit', 'set_dependencies', 'complete', 'reopen', 'reassign', 'delete'] },
      subject: { type: 'string', description: 'Replacement title for edit.' },
      description: { type: 'string', description: 'Replacement details for edit.' },
      blocked_by: { type: 'array', description: 'Complete blocker list for set_dependencies.', items: { type: 'string' } },
      owner: { type: 'string', description: 'Agent name of the root or any continuable descendant for root-only reassign; omit to unassign.' },
    }, required: ['task_id', 'expected_revision', 'action'], additionalProperties: false } },
  { name: 'pwsh', description: 'Execute a PowerShell command (pwsh -Command) and return its stdout/stderr. Each call runs in a fresh pwsh process; pass workdir instead of using cd. Paths use native Windows form; read environment variables with $env:NAME. Long output is truncated to its tail; the full output is saved to a file whose path is reported when available. Commands may run under a file sandbox; a blocked file operation is reported as a policy denial: do not retry another way.',
    parameters: { type: 'object', properties: {
      description: { type: 'string', description: 'Clear, concise description of what this command does in active voice, 5-10 words.' },
      command: { type: 'string', description: 'The PowerShell command to execute.' },
      workdir: { type: 'string', description: 'Working directory for this command. Defaults to the session workspace.' },
      timeoutMs: { type: 'number', description: 'Timeout in milliseconds. The executor applies its configured default and cap.' },
      run_in_background: { type: 'boolean', description: 'Run in the background and return a job id immediately.' },
      sandbox_permissions: { type: 'string', description: 'The narrowest wider sandbox mode for a one-shot retry of the exact command the sandbox just denied.', enum: ['workspace-write', 'danger-full-access'] },
    }, required: ['description', 'command'], additionalProperties: false } },
]

async function send(label, wireTools, chat) {
  const sessionId = mintSessionId()
  const requestId = mintRequestId()
  const body = { model: MODEL, messages: chat, tools: wireTools, stream: true, stream_options: { include_usage: true }, max_completion_tokens: 32000 }
  const serialized = JSON.stringify(body)
  const headers = buildHeaders(recipe, sessionId, requestId, { tracing: true })
  const started = Date.now()
  let status, errType, retryAfter, snippet = ''
  try {
    const res = await transport(`${BASE}/chat/completions`, { method: 'POST', headers, body: serialized, signal: AbortSignal.timeout(90_000) })
    status = res.status
    retryAfter = res.headers.get('retry-after')
    if (!res.ok) {
      const text = await res.text()
      try { const j = JSON.parse(text); errType = j?.error?.type; snippet = (j?.error?.message ?? text).slice(0, 120) } catch { snippet = text.slice(0, 120) }
    } else {
      // Read a bounded prefix of the SSE to confirm a real completion began.
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let buf = ''
      while (buf.length < 4000) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        if (buf.includes('[DONE]')) break
      }
      try { await reader.cancel() } catch {}
      const m = buf.match(/"content":"([^"]{1,60})"/)
      snippet = m ? m[1] : buf.slice(0, 80).replace(/\n/g, ' ')
    }
  } catch (e) {
    status = 'ERR'; snippet = String(e?.message ?? e).slice(0, 120)
  }
  const raSec = retryAfter ? Number(retryAfter) : null
  const pointsToMidnight = raSec != null ? (() => { const d = new Date(Date.now() + raSec * 1000); return d.getUTCHours() === 0 && d.getUTCMinutes() < 5 })() : null
  console.log(`\n[${label}] status=${status} tools=${wireTools.length} bodyBytes=${Buffer.byteLength(serialized)} elapsed=${Date.now() - started}ms`)
  console.log(`  errType=${errType ?? '-'} retryAfter=${retryAfter ?? '-'}s pointsToUtcMidnight=${pointsToMidnight}`)
  console.log(`  snippet=${JSON.stringify(snippet)}`)
  return { label, status, errType, retryAfter: raSec, pointsToMidnight, snippet }
}

const results = []
const A = codeModeOptions({ postSkill: false })
results.push(await send('A control-codemode', A.wireTools, A.chat))
const B = codeModeOptions({ postSkill: true })
results.push(await send('B post-skill-codemode', B.wireTools, B.chat))
const richPlan = planTools(richTools, { strict: true })
const richChat = buildChatMessages(
  { provider: 'opencode-bridge', model: MODEL, system: 'You are a test harness.', messages: [{ role: 'user', content: [{ type: 'text', text: 'Reply with exactly PROBE_C_OK. Do not call tools.' }] }], tools: richTools },
  richPlan, undefined, { environment: defaultEnvironmentInstructions(), requireReasoning: false },
)
results.push(await send('C rich-direct', richPlan.tools, richChat))

if (typeof transport.close === 'function') await transport.close()
const { writeFileSync } = await import('node:fs')
writeFileSync(new URL('./issue5-ab-result.json', import.meta.url), JSON.stringify({ at: new Date().toISOString(), model: MODEL, results }, null, 2) + '\n')
console.log('\nSaved artifacts/issue5-ab-result.json')
