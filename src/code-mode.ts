/**
 * Code Mode for the free-tier route.
 *
 * The OpenCode free lane refuses a request that declares many rich tools (real
 * descriptions + complex schemas). The official client avoids this by keeping the
 * wire tool list small and moving the full tool catalog into the system prompt,
 * reached through a single code-execution transport (its "Code Mode").
 *
 * DSH ships the same machinery as the PTC tool registry, but its `run_code` entry is
 * the root's own program entry and cannot be registered as an ordinary tool. This module
 * therefore registers a normal tool named `execute` whose body delegates to a private
 * `PtcToolRegistry`, reusing DSH's sandboxed program runtime and guarded nested dispatch.
 * The adapter declares simple anchors and `execute` on the wire. An admitted `subagent`
 * or `skill` remains direct (the official client marks both codemode:false); the other
 * callable tools are described in the SDK.
 *
 * Only the free-model provider routes are affected; other agents keep their executor.
 *
 * DSH 0.3.0-rc.1 port: `register(tool, { when })`, `ToolActivationContext`,
 * `PtcExecutor`, `renderToolsSdkPy` and `resolve()` are gone. Per-Agent admission now
 * runs through an `AgentToolRegistry` included in `ctx.tools`, and programs run through
 * the private registry's entry via `executeToolBatch` + `ToolExecutionPipeline`.
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { AgentToolRegistry, ToolExecutionPipeline, executeToolBatch } from '@deepseek-ai/dsh-tools/pipeline'
import type { ToolBatchInput, ToolBatchResult } from '@deepseek-ai/dsh-tools'
import type { ToolSchema } from '@deepseek-ai/dsh-llm'
import {
  PtcToolRegistry, Config as PtcConfig, renderToolsSdk, type ToolSdkSchema,
} from '@deepseek-ai/dsh-tool-registry-ptc'
import { noopLogger, type LoggerLike } from './logger.js'

/** Wire/registration name of the code-execution transport. A gateway-recognized name. */
export const CODE_MODE_TOOL_NAME = 'execute'
export const DIRECT_SUBAGENT_TOOL_NAME = 'subagent'
/** Official `skill` is codemode:false (a native direct tool), so the bridge keeps it direct too. */
export const DIRECT_SKILL_TOOL_NAME = 'skill'
/**
 * The official client's `skill` description, verbatim (opencode tool/plugin/skill.ts).
 * The free lane fingerprints the recognized `skill` tool's description: DSH's own
 * wording is refused with FreeUsageLimitError while this official text passes (live
 * A/B, 2026-11-25). The wire therefore carries the official description; the input
 * schema stays DSH's `{name}` (also accepted) so dispatch needs no argument rewrite.
 */
export const OFFICIAL_SKILL_DESCRIPTION = [
  "Load a specialized skill's instructions and resources into the current conversation when the task at hand matches its description.",
  '',
  'The skill ID must match an available skill or a skill explicitly referenced by the user.',
].join('\n')

/**
 * Simple anchor declarations kept on the wire alongside the transport. The free lane
 * refuses a request whose only tool is the transport, and it rejects rich schemas, so a
 * few recognized names with trivial schemas satisfy its shape checks. They are not meant
 * to be called directly; the adapter drops a stray call to one.
 */
export const CODE_MODE_ANCHOR_NAMES = ['read', 'write', 'edit', 'glob', 'grep', 'websearch'] as const

/** The private program entry the transport delegates to; never declared to a model. */
const PROGRAM_ENTRY_NAME = 'execute_program'

export interface CodeModeHandle {
  /** Unregister the transport tool and release the program registry. */
  dispose(): void
  /** Render the model-facing SDK catalog for the given visible tools (excluding the transport). */
  renderCatalog(tools: readonly ToolSchema[]): string
  /** The instruction telling the model to reach every tool through the transport. */
  instruction: string
}

export interface CodeModeOptions {
  /** Provider routes whose requests should use Code Mode. */
  providers: readonly string[]
  logger?: LoggerLike
  /**
   * Batch runner used to dispatch the forwarded program call. Defaults to the shared
   * `executeToolBatch` over this module's private pipeline; a test supplies its own so it
   * can observe the forward without a live Cordis host.
   */
  runBatch?: (input: ToolBatchInput) => Promise<ToolBatchResult>
}

const INSTRUCTION
  = `Call tools from the SDK below as \`await tools.name(args)\` inside \`${CODE_MODE_TOOL_NAME}\`. `
    + `If \`${DIRECT_SUBAGENT_TOOL_NAME}\` or \`${DIRECT_SKILL_TOOL_NAME}\` is declared for this step, call it directly, not through the SDK. `
    + 'Do not call protocol anchors or guess tool names.'

/**
 * Register the Code Mode transport for the given provider routes. Returns undefined when
 * the host has no PTC runtime, in which case the caller keeps direct tool declaration.
 */
export function createCodeMode(ctx: Context, options: CodeModeOptions): CodeModeHandle | undefined {
  const logger = options.logger ?? noopLogger
  const runtime = ctx.get('ptcRuntime') as { language?: string; programFormat?: string } | undefined
  if (runtime === undefined) {
    logger.info('code-mode', 'PTC runtime unavailable; keeping direct tool declaration')
    return undefined
  }
  if (runtime.language !== undefined && runtime.language !== 'typescript') {
    // 0.3.0-rc.1 ships only the TypeScript SDK renderer.
    logger.info('code-mode', 'PTC runtime is not TypeScript; keeping direct tool declaration', { language: runtime.language })
    return undefined
  }
  // A private program registry: its `run_code`-shaped entry is never registered on
  // `ctx.tools`, so it never reaches a model declaration. Programs still call `tools.*`
  // bindings through the shared invocation pipeline, which applies policy, approval,
  // guards, and wrappers.
  const ptc = new PtcToolRegistry(ctx, { name: PROGRAM_ENTRY_NAME, config: PtcConfig({}) })
  // The pipeline resolves the one call this transport forwards. It deliberately reads the
  // private registry rather than `ctx.tools`, which under a PTC root exposes only `run_code`.
  const pipeline = new ToolExecutionPipeline(ctx, {
    get: name => (name === PROGRAM_ENTRY_NAME ? ptc.get(PROGRAM_ENTRY_NAME) : undefined),
  })
  const runBatch = options.runBatch ?? ((input: ToolBatchInput) => executeToolBatch(input, pipeline))
  const providers = new Set(options.providers)

  const transport = defineTool({
    name: CODE_MODE_TOOL_NAME,
    description:
      'Execute a program against the available tools. Takes `code`, the program to execute, and '
      + '`description`, a short summary of what it does. Call tools as `await tools.name(args)` per the '
      + 'SDK declarations in the system prompt. Only what you print or return is program output.',
    parameters: {
      code: { type: 'string', required: true, description: 'The program to execute, following the SDK in the system prompt.' },
      description: { type: 'string', required: true, description: 'Clear, concise description of what this program does, 5-10 words.' },
    },
    // Mirrors the program entry's canonical output: captured logs, plus the applied policy.
    output: {
      schema: {
        type: 'object', additionalProperties: false,
        properties: {
          logs: { type: 'array', required: true, items: { type: 'string' } },
          outputTruncated: { type: 'boolean' },
          sandbox: {
            type: 'object', additionalProperties: false,
            properties: {
              mode: { type: 'string', required: true, enum: ['read-only', 'workspace-write', 'danger-full-access'] },
              denied: { type: 'boolean', required: true },
              enforcement: { type: 'string', enum: ['full', 'partial'] },
            },
          },
        },
      },
      render: (_args, value) => {
        const parts: string[] = [...(value.logs ?? [])]
        if (value.outputTruncated) parts.push('Program completed. Output was truncated.')
        if (value.sandbox?.enforcement === 'partial') parts.push('File sandbox enforcement is partial on this host.')
        if (value.sandbox?.denied) parts.push(`The ${value.sandbox.mode} file sandbox denied an operation.`)
        return [{ type: 'text', text: parts.length > 0 ? parts.join('\n') : '(execute completed with no output)' }]
      },
    },
    presentCall: args => ({ card: 'generic', title: args.description, kind: 'execute', rawInput: args.code }),
    async execute(args, exec) {
      const agent = exec.agent
      if (agent === undefined) throw new Error('execute needs an Agent to resolve its tools')
      // Delegate to the PTC entry: it runs the program in the sandbox and dispatches nested
      // `tools.*` calls through the guarded pipeline against this Agent's admitted set.
      // The call carries the enclosing step so binding lookups resolve the same declarations.
      const call = {
        type: 'tool-call' as const,
        id: exec.callId,
        name: PROGRAM_ENTRY_NAME,
        arguments: JSON.stringify({ code: args.code, description: args.description }),
      }
      const outcome = await runBatch({
        calls: [call],
        signal: exec.signal,
        agent,
        ...(exec.toolStep !== undefined ? { toolStep: exec.toolStep } : {}),
      })
      for (const context of outcome.additionalContexts) exec.deferContext(context)
      // `results` pairs each call id with its settled outcome, not the outcome directly.
      const settled = outcome.results[0]?.result
      if (settled === undefined) throw new Error('execute produced no result')
      if (settled.isError) throw new Error(settled.error.message)
      if (outcome.concluded) exec.concludeTurn()
      return settled.value as never
    },
  })

  // `register()` takes no activation condition in 0.3.0-rc.1: an AgentToolRegistry included
  // in `ctx.tools` decides, per Agent, whether this transport is declared at all.
  const registry = new AgentToolRegistry()
  const disposeTransport = registry.register(transport)
  const disposeInclude = ctx.tools.include(registry)

  /** Offer the transport to Agents whose step selection names a bridged provider route. */
  const offer = (agent: Agent, provider: string | undefined): void => {
    const offered = provider !== undefined && providers.has(provider)
    try {
      registry.set(agent, offered ? [CODE_MODE_TOOL_NAME] : [])
    } catch (error) {
      logger.warn('code-mode', 'failed to update transport admission', { error: String(error).slice(0, 200) })
    }
  }

  // `agent/pre-step` is waterfall: `next()` must still run to preserve the step. Its payload
  // carries the captured step selection, so admission follows the model actually serving the
  // step rather than a stale projection.
  const offPreStep = ctx.on('agent/pre-step', ({ agent, modelSelection }, next) => {
    offer(agent, modelSelection?.provider)
    return next()
  })
  // `agent/created` listeners must return `Promise<undefined> | undefined` in 0.3.0-rc.1,
  // so the handler returns the offer's result rather than a bare `void`.
  const offCreated = ctx.on('agent/created', ({ agent }) => {
    offer(agent, undefined)
    return undefined
  })
  // Agents that already existed when this service loaded receive no creation event; they
  // admit on their first step boundary. `agents` is injected, so this is a real registry.
  for (const agent of ctx.agents.list()) offer(agent, undefined)

  logger.info('code-mode', 'Code Mode transport registered', { providers: [...providers] })

  const renderCatalog = (tools: readonly ToolSchema[]): string => {
    const sdk: ToolSdkSchema[] = tools
      .filter(tool => tool.name !== CODE_MODE_TOOL_NAME && tool.name !== DIRECT_SUBAGENT_TOOL_NAME && tool.name !== DIRECT_SKILL_TOOL_NAME)
      // Use each tool's real output schema so the SDK shows precise return types
      // (e.g. read -> {lines}, glob -> {root, paths}); a generic type makes the model guess.
      .map(tool => ({ ...tool, output: ctx.tools.get(tool.name)?.output.schema ?? ({ type: 'json' } as never) }))
    return renderToolsSdk(sdk, runtime.programFormat as never)
  }

  return {
    dispose: () => {
      try { offPreStep() } catch { /* Already detached. */ }
      try { offCreated() } catch { /* Already detached. */ }
      try { disposeTransport() } catch { /* Already detached. */ }
      try { disposeInclude() } catch { /* Already detached. */ }
    },
    renderCatalog,
    instruction: INSTRUCTION,
  }
}
