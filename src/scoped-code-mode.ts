import { AsyncLocalStorage } from 'node:async_hooks'
import { isDeepStrictEqual } from 'node:util'
import type { Context } from '@deepseek-ai/cordis'
import type { ToolSchema } from '@deepseek-ai/dsh-llm'
import { RUN_CODE_NAME, ToolArgsError, ToolContextUnavailableError, type ToolDefinition } from '@deepseek-ai/dsh-tools'
import type { CodeModeHandle } from './code-mode.js'
import type { LoggerLike } from './logger.js'

// Only the 0.3 API used here. The build also targets 0.2, which does not ship this registry.
type Agent = { session: object; model: { current(): Selection | undefined } }
type Selection = { provider: string }
type Step = { agent: Agent; declarations: readonly ToolDefinition[] }
type EntryView = {
  get(name: string, scope?: object): ToolDefinition | undefined
  getAll(scope?: object): readonly ToolDefinition[]
}
type AgentTools = EntryView & {
  register(tool: ToolDefinition): () => void
  set(agent: Agent, names: readonly string[]): void
}
type Host = {
  agents: { list(): Agent[] }
  tools: Pick<EntryView, 'get'> & { include(view: EntryView): () => void }
  systemPrompt: {
    getSectionOrder(name: 'TOOLS_SDK'): number
    section(section: {
      name: string; order: number; interpolate: false
      text(input: { toolStep?: Step; modelSelection?: Selection }): string
    }): () => void
  }
  on(event: 'agent/created' | 'agent/disposed', callback: (payload: { agent: Agent }) => undefined): () => void
  on(event: 'session/event', callback: (session: object, event: { type: string; data: Selection }) => void): () => void
  on(event: 'tools/change', callback: () => void): () => void
}
type RegistryApi = {
  PtcToolRegistry: new (ctx: Context, options: { name: string }) => EntryView & {
    include(view: EntryView): () => void
    renderSdk(step: Step): string
  }
  AgentToolRegistry: new () => AgentTools
}

type EntryCopy = ToolDefinition & { origin?: ToolDefinition }

/** Whether a step declares the bridge entry itself or an execution-host copy that points at it through `origin`. */
export function declaresEntry(declarations: readonly ToolDefinition[], entry: ToolDefinition): boolean {
  return declarations.some(tool => tool === entry || (tool as EntryCopy).origin === entry)
}

// Resolve host modules once. On 0.2 and stripped hosts these exports are optional.
const registryPackage = '@deepseek-ai/dsh-tool-registry-ptc'
const registryApi = await Promise.all([import(registryPackage), import('@deepseek-ai/dsh-tools/pipeline')])
  .then(([registry, pipeline]) => ({ ...registry, ...pipeline }) as Partial<RegistryApi>, () => undefined)

interface ScopedOptions {
  providers: readonly string[]
  logger: LoggerLike
  language?: string
  instruction: string
  transport: ToolSchema
  directTools: readonly string[]
}

export function createScopedCodeMode(ctx: Context, options: ScopedOptions): CodeModeHandle | undefined {
  const { logger, transport } = options
  const host = ctx as unknown as Host
  if (!registryApi?.PtcToolRegistry || !registryApi.AgentToolRegistry || options.language !== 'typescript'
    || typeof ctx.get('agents')?.list !== 'function' || typeof host.tools.get !== 'function') {
    logger.info('code-mode', 'scoped PTC unavailable; keeping direct tool declaration')
    return undefined
  }

  const providers = new Set(options.providers)
  const excluded = new Set([...options.directTools, transport.name])
  const registry = new registryApi.PtcToolRegistry(ctx, { name: transport.name })
  const program = registry.get(transport.name)
  if (!program) throw new Error('PTC registry did not provide the requested transport')
  const agentTools = new registryApi.AgentToolRegistry()
  const agents = new WeakMap<object, Agent>()
  const selected = new WeakSet<Agent>()
  const prepared = new WeakSet<Step>()
  const currentStep = new AsyncLocalStorage<Step>()
  const disposers: (() => void)[] = []
  let disposed = false
  const dispose = () => {
    disposed = true
    for (const stop of disposers.splice(0).reverse()) stop()
  }

  // Pin bindings from the host's captured declarations, not a second snapshot at
  // dispatch time. Live lookup still withdraws removed/replaced tools. The source
  // is private to the program registry; the host only includes the outer entry.
  function bindings(scope?: object, name?: string): ToolDefinition[] {
    const step = currentStep.getStore()
    if (disposed || !step || step.agent !== scope || !selected.has(step.agent)) return []
    return step.declarations.filter(tool => (name === undefined || tool.name === name)
      && !excluded.has(tool.name) && !tool.deferLoading && host.tools.get(tool.name, scope) === tool)
  }

  const entry: ToolDefinition = {
    ...program,
    ...transport,
    async execute(args, exec) {
      const { toolStep, agent, parent } = exec as unknown as { toolStep?: Step; agent?: Agent; parent?: object }
      if (disposed || !toolStep || !agent || toolStep.agent !== agent || parent !== undefined
        || !selected.has(agent) || !prepared.has(toolStep)) {
        throw new ToolContextUnavailableError('Code Mode requires an admitted OpenCode Bridge model step.')
      }
      // Keep the bridge's original two-field input. Do not expose PTC runtime overrides.
      const { code, description } = (args ?? {}) as { code?: unknown; description?: unknown }
      if (typeof code !== 'string' || typeof description !== 'string'
        || Object.keys(args as object).some(key => key !== 'code' && key !== 'description')) {
        throw new ToolArgsError(['Expected only code and description strings.'])
      }
      return currentStep.run(toolStep, () => program.execute({ code, description }, exec))
    },
  }

  function syncAgent(agent: Agent, committed?: Selection): void {
    if (disposed) return
    // Leave an existing PTC root alone; this bridge only contributes a peer tool to
    // native-root Agents, not another program binding inside `run_code`.
    let active = false
    try {
      const provider = (committed ?? agent.model.current())?.provider
      active = provider !== undefined && providers.has(provider) && host.tools.get(RUN_CODE_NAME, agent) === undefined
    } catch (error) {
      // A missing or faulty root disables our contribution for this Agent. Do
      // not veto the host's root change or prevent an Agent from starting.
      if ((error as { code?: string } | null)?.code !== 'TOOL_REGISTRY_UNAVAILABLE') {
        logger.warn('code-mode', 'agent tool scope could not be resolved; leaving Code Mode off for that agent')
      }
    }
    agentTools.set(agent, active ? [entry.name] : [])
    if (active) selected.add(agent)
    else selected.delete(agent)
  }

  function track({ agent }: { agent: Agent }): undefined {
    if (disposed) return undefined
    agents.set(agent.session, agent)
    syncAgent(agent)
    return undefined
  }

  try {
    disposers.push(registry.include({ get: (name, scope) => bindings(scope, name)[0], getAll: bindings }))
    disposers.push(agentTools.register(entry), host.tools.include(agentTools))
    disposers.push(host.systemPrompt.section({
      name: 'opencode-bridge:code-mode', order: host.systemPrompt.getSectionOrder('TOOLS_SDK'), interpolate: false,
      text({ toolStep, modelSelection }) {
        if (!toolStep || !modelSelection || !providers.has(modelSelection.provider)
          || !selected.has(toolStep.agent) || !declaresEntry(toolStep.declarations, entry)) return ''
        const sdk = currentStep.run(toolStep, () => registry.renderSdk(toolStep))
        prepared.add(toolStep)
        return `${options.instruction}\n\n${sdk}`
      },
    }))
    disposers.push(host.on('agent/created', track))
    disposers.push(host.on('agent/disposed', ({ agent }) => {
      if (disposed) return undefined
      selected.delete(agent)
      agentTools.set(agent, [])
      if (agents.get(agent.session) === agent) agents.delete(agent.session)
      return undefined
    }))
    // The model choice is committed before ToolStep.capture. agent/pre-step is
    // too late: the loop has already captured both tools and prompt at that point.
    disposers.push(host.on('session/event', (session, event) => {
      if (event.type !== 'model/selection') return
      const agent = agents.get(session)
      if (agent) syncAgent(agent, event.data)
    }))
    disposers.push(host.on('tools/change', () => {
      for (const agent of host.agents.list()) syncAgent(agent)
    }))
    for (const agent of host.agents.list()) track({ agent })
  } catch (error) {
    dispose()
    throw error
  }

  logger.info('code-mode', 'scoped Code Mode transport registered', { providers: [...providers] })
  return {
    dispose,
    instruction: options.instruction,
    renderCatalog: () => '',
    catalogInSystemPrompt: true,
    matchesTransport: (tool, provider) => providers.has(provider) && tool.name === entry.name
      && tool.description === entry.description && isDeepStrictEqual(tool.parameters, entry.parameters),
  }
}
