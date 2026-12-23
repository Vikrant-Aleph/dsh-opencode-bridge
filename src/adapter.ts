import { appendFileSync } from 'node:fs'
/**
 * DSH LLM adapter that speaks the OpenCode free-tier wire protocol.
 */

import {
  ToolCallId,
  LlmAdapter,
  LlmError,
  ReasoningEffortId,
  resolveRetryPolicy,
} from '@deepseek-ai/dsh-llm'
import type {
  GenerateOptions,
  LlmModelInfo,
  LlmProviderInfo,
  LlmResolvedModelInfo,
  PreparedAdapterCall,
  ResolvedRetryPolicy,
  StreamChunk,
  TokenUsage,
  BuiltinLlmFailureCode,
} from '@deepseek-ai/dsh-llm'
import type { AttachmentStore, ImageAttachmentRef, ImageRequestTarget } from '@deepseek-ai/dsh-attachment'
import { prepareImageProjection, requestImageTarget, resolveImageInputPolicy, type ImageInputPolicy } from './image-input.js'
import { trimCompletedReasoning, type ReasoningRecord } from './reasoning-policy.js'
import type { FreeModelCatalog, FreeModel } from './catalog.js'
import type { HeaderRecipe } from './opencode-protocol.js'
import { noopLogger, type LoggerLike } from './logger.js'
import { fetchWithPool, EgressCoolingError, TransportFailure, retryAfterMs, type ProxyPool } from './proxy-pool.js'
import { httpError, UpstreamHttpError, MAX_PROVIDER_RETRY_AFTER_MS } from './http-errors.js'
import { openResponseBody } from './response-body.js'
import { summarizeWireRequest, type WireDiagnosticInput } from './request-diagnostics.js'
import { CODE_MODE_TOOL_NAME, CODE_MODE_ANCHOR_NAMES, DIRECT_SUBAGENT_TOOL_NAME, DIRECT_SKILL_TOOL_NAME, OFFICIAL_SKILL_DESCRIPTION, type CodeModeHandle } from './code-mode.js'
import {
  buildChatMessages,
  buildHeaders,
  mintRequestId,
  mintSessionId,
  defaultEnvironmentBlock,
  defaultEnvironmentInstructions,
  systemUpdateBlock,
  normalizeToolCall,
  planTools,
  READ_ANCHOR,
  requiresReasoningReplay,
  type WireCall,
} from './opencode-protocol.js'

export interface AdapterOptions {
  providerRoute: string
  recipe: HeaderRecipe
  requestTimeoutMs: number
  /** OpenCode 2.x omits `x-opencode-request`; set for 1.x-compatible relays. */
  requestIdHeader?: boolean
  /** Send `strict: false` on tool declarations, as OpenCode does for compatible providers. */
  toolStrict?: boolean
  /**
   * Lower bound for `max_completion_tokens`. The official client sends its
   * catalog output limit (32000), so small caller budgets are raised to match.
   */
  minOutputTokens?: number
  /** Append the DSH attribution token to User-Agent (off by default: the gate compares the UA). */
  userAgentAttribution?: boolean
  /** Attach the official `b3`/`traceparent` tracing pair, as the official runtime does. */
  tracing?: boolean
  /**
   * System-prompt environment block. Defaults to a block derived from the process
   * working directory; the gateway refuses requests that omit one.
   */
  environment?: string
  /**
   * Bun-shaped transport. The gateway's free lane distinguishes the official
   * client's TLS stack from Node's, which Node cannot reproduce on its own.
   * Absent means the plain `fetch` path is used.
   */
  bunFetch?: typeof fetch
  /** Leveled diagnostic logger. Messages must stay metadata-only (see logger.ts). */
  logger?: LoggerLike
  /** Optional egress pool; absent means a plain fetch from this machine. */
  pool?: ProxyPool
  /** Build the CONNECT dispatcher for one proxy URL (injectable for tests). */
  dispatcherFor?: (url: string) => Promise<unknown> | unknown
  /** Official DSH attachment seam; no filesystem-path resolution in the adapter. */
  attachments?: Pick<AttachmentStore, 'readImageRequest'>
  getAttachments?: () => Pick<AttachmentStore, 'readImageRequest'> | undefined
  imagePolicy?: Partial<ImageInputPolicy>
  /** Standard tool-result image hoist for vision routes; false is an explicit opt-out. */
  toolImages?: boolean
  /** Owned by the plugin context, in addition to caller cancellation/deadline. */
  lifetimeSignal?: AbortSignal
  /** Canonical completed-turn evidence captured once when a request starts; absent means full. */
  getCompletedReasoning?: (options: GenerateOptions) => readonly ReasoningRecord[] | undefined
  /** Resolve trusted DSH lineage. Local session identifiers never go on the wire. */
  getSessionLineage?: (sessionId: NonNullable<GenerateOptions['sessionId']>) =>
    { parent?: string; forkSource?: string } | undefined
  /** @deprecated Compatibility hook only; requests no longer read or write model cooldowns. */
  requestWaitState?: {
    /** `activeEgresses` lets a wait recorded on a removed egress stop applying. */
    remaining(model: string, activeEgresses?: readonly string[]): number
    /** The wait that currently applies, for diagnostics. */
    describe?(model: string, activeEgresses?: readonly string[]): { until: number; probeAt: number; attempts: number; egress?: string } | undefined
    remember(model: string, delay: number, egress?: string): void
  }
  /** @deprecated Retained for caller compatibility; model wait state is no longer consulted. */
  activeEgresses?: () => readonly string[]
  /**
   * Write every outgoing request body to this file. Diagnostic only: it records the
   * exact bytes sent, including the system prompt, so it must never be enabled by
   * default.
   */
  dumpRequestsTo?: string
  /**
   * Code Mode handle for the free lane. When present and the step admits the `execute`
   * transport, the wire declares only simple anchor tools plus `execute`, and the real
   * tool catalog moves into the system prompt. Absent keeps direct tool declaration.
   * A getter so the handle can be populated once host services are ready.
   */
  codeMode?: () => CodeModeHandle | undefined
  /**
   * Gate for automatic session-title requests. True runs the auxiliary call now;
   * false skips it without sending. Consulted only for `purpose: 'session-title'`.
   */
  titleTurn?: (sessionId: string, signal?: AbortSignal) => Promise<boolean>
}

const RETRYABLE_CODES = ['RATE_LIMIT', 'EGRESS_COOLING', 'STREAM_CLOSED', 'STREAM_FAILED', 'PARTIAL_STREAM_ERROR']

interface ChatChunk {
  choices?: Array<{
    delta?: {
      content?: string | null
      reasoning_content?: string | null
      function_call?: unknown
      tool_calls?: Array<{ index?: number; id?: string; function?: { name?: string; arguments?: string } }>
    }
    finish_reason?: string | null
    usage?: ChatUsage | null
  }>
  usage?: ChatUsage | null
  error?: { message?: string; type?: string }
}

interface ChatUsage {
  prompt_tokens?: number
  completion_tokens?: number
  total_tokens?: number
  prompt_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number }
  completion_tokens_details?: { reasoning_tokens?: number }
  prompt_cache_hit_tokens?: number
  cached_tokens?: number
  cache_read_input_tokens?: number
  cache_created_input_tokens?: number
  reasoning_tokens?: number
}

export class OpenCodeFreeAdapter extends LlmAdapter {
  private readonly sessions = new Map<string, string>()
  /** Frozen per-session system baseline (date + env), as the official client keeps it. */
  private readonly sessionBaselines = new Map<string, { instructions: string; env: string; date: string }>()
  private readonly imagePolicy: Readonly<ImageInputPolicy>

  /**
   * Install the transport used for upstream requests.
   *
   * The Bun-shaped transport resolves asynchronously after the adapter is
   * constructed, so it is attached here rather than at construction time. A
   * promise is accepted and awaited on first use, which closes the window where
   * an early request would silently fall back to plain `fetch`. Passing
   * `undefined` (or a promise resolving to it) falls back to the global `fetch`.
   */
  setTransport(transport: typeof fetch | Promise<typeof fetch | undefined> | undefined): void {
    this.transportReady = Promise.resolve(transport).then(
      (resolved) => { this.options.bunFetch = resolved },
      () => { this.options.bunFetch = undefined },
    )
  }

  /** Resolved before every request so a pending transport never leaks a fallback. */
  private transportReady: Promise<void> = Promise.resolve()

  constructor(
    private readonly catalog: FreeModelCatalog,
    private readonly options: AdapterOptions,
  ) {
    super()
    this.imagePolicy = resolveImageInputPolicy(options.imagePolicy)
  }

  /** Leveled logger; defaults to a no-op so standalone use needs no wiring. */
  private get logger(): LoggerLike {
    return this.options.logger ?? noopLogger
  }

  override providerInfo(provider: string): LlmProviderInfo {
    return { id: provider, name: 'OpenCode Bridge' }
  }

  /** DSH owns the attempt boundary and retry budget; only classified failures are eligible. */
  override providerRetryPolicy(_provider: string): ResolvedRetryPolicy {
    return resolveRetryPolicy({
      mode: 'normal', maxRetries: 2,
      retryableCodes: RETRYABLE_CODES,
      backoff: { initialDelayMs: 2000, maxDelayMs: MAX_PROVIDER_RETRY_AFTER_MS, jitterRatio: 0.2 },
    }, 'opencode-bridge retry policy')
  }

  /** Same geometry/byte target as serialization, including screenshot coordinate mapping. */
  override imageRequestTarget(_provider: string, _model: string, image: ImageAttachmentRef): ImageRequestTarget {
    return requestImageTarget(image, this.imagePolicy)
  }

  override listModels(provider: string): Promise<readonly LlmModelInfo[]> {
    return this.catalog.list().then((models) => models.map((model) => this.toModelInfo(provider, model)))
  }

  override resolveModel(provider: string, model: string, signal?: AbortSignal): Promise<LlmResolvedModelInfo> {
    return this.catalog.list(signal).then(models => this.resolvedModelInfo(provider, model, models.find(item => item.id === model)))
  }

  override prepareCall(provider: string, model: string, signal?: AbortSignal): Promise<PreparedAdapterCall> {
    return this.catalog.list(signal).then(models => {
      const item = models.find(entry => entry.id === model)
      const snapshot = item ? {
        ...item,
        ...(item.inputModalities ? { inputModalities: [...item.inputModalities] } : {}),
        ...(item.efforts ? { efforts: item.efforts.map(effort => ({ ...effort })) } : {}),
      } : null
      return {
        model: this.resolvedModelInfo(provider, model, snapshot ?? undefined),
        stream: (options: GenerateOptions) => this.streamWithModel(options, snapshot),
      }
    })
  }

  override stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    return this.streamWithModel(options)
  }

  private async *streamWithModel(options: GenerateOptions, snapshot?: FreeModel | null): AsyncIterable<StreamChunk> {
    if (options.purpose === 'session-title' && this.options.titleTurn !== undefined && options.sessionId !== undefined) {
      let proceed = true
      try {
        proceed = await this.options.titleTurn(String(options.sessionId), options.signal)
      } catch {
        // The gate is advisory; a broken gate must not disable titles entirely.
        proceed = true
      }
      if (!proceed) {
        throw new LlmError('Title generation skipped because the turn did not complete.', 'TITLE_SKIPPED' as BuiltinLlmFailureCode)
      }
    }
    let blockIndex = 0
    let open: { index: number; kind: 'text' | 'reasoning'; text: string } | null = null
    let outputStarted = false
    let toolCallStarted = false
    let requestId: string | undefined
    let egress: string | undefined = this.options.pool ? undefined : 'direct (this machine)'
    let observedStatus: number | undefined
    let serverWaitMs: number | undefined
    let lastTransportCode: string | undefined
    let diagnosticInput: WireDiagnosticInput | undefined
    const emitDiagnostics = (level: 'debug' | 'warn' | 'error') => {
      try {
        if (!diagnosticInput) return
        const current = this.logger.getLevel?.()
        if (current === 'off' || (level === 'debug' && current && current !== 'debug')) return
        const summary = summarizeWireRequest(diagnosticInput)
        const correlation = { request: requestId, model: safeModelId(options.model), kind: options.purpose ? 'auxiliary' : 'chat' }
        this.logger[level]('request', 'request shape', { ...correlation, ...summary.request })
        this.logger[level]('request', 'tool schema shape', { ...correlation, ...summary.tools })
      } catch { /* Diagnostics must not affect traffic or print an exception quoting request data. */ }
    }

    const close = function* (): Generator<StreamChunk> {
      if (!open) return
      yield {
        type: 'block-end',
        index: open.index,
        block: open.kind === 'text' ? { type: 'text', text: open.text } : { type: 'reasoning', text: open.text },
      }
      open = null
    }

    try {
      options.signal?.throwIfAborted()
      this.options.lifetimeSignal?.throwIfAborted()
      let completedReasoning: readonly ReasoningRecord[] | undefined
      if (!options.purpose) {
        try { completedReasoning = this.options.getCompletedReasoning?.(options) } catch { /* Fail safe: retain full history. */ }
      }
      const reasoningHistory = trimCompletedReasoning(options.messages, completedReasoning)
      const projectedOptions = reasoningHistory.messages === options.messages ? options : { ...options, messages: reasoningHistory.messages }
      // Like the official client, a new user request starts without a model lockout.
      // Retry-After applies only to eligible retries inside the current host run.
      const meta = snapshot === undefined ? (await this.catalog.list(options.signal)).find(model => model.id === options.model) : snapshot ?? undefined
      const sessionId = this.sessionIdFor(options.sessionId)
      const lineage = options.sessionId ? this.options.getSessionLineage?.(options.sessionId) : undefined
      const ownKey = String(options.sessionId ?? '')
      const parentSessionId = lineage?.parent && lineage.parent !== ownKey ? this.sessionIdFor(lineage.parent) : undefined
      const forkSessionId = !parentSessionId && lineage?.forkSource && lineage.forkSource !== ownKey
        ? this.sessionIdFor(lineage.forkSource) : undefined
      requestId = mintRequestId()
      const admittedTools = options.purpose ? [] : options.tools ?? []
      const codeMode = this.options.codeMode?.()
      const programTool = codeMode && admittedTools.find(tool => tool.name === CODE_MODE_TOOL_NAME
        && (codeMode.matchesTransport?.(tool, options.provider) ?? true))
      // A complete prompt override can suppress the host SDK section while keeping
      // the captured tool schema. Do not offer or dispatch a program without its SDK.
      const missingHostSdk = programTool !== undefined && codeMode?.catalogInSystemPrompt === true
        && !(options.system?.includes(codeMode.instruction) || options.messages.some(message => message.role === 'system'
          && message.content.some(block => block.type === 'text' && block.text.includes(codeMode.instruction))))
      const codeModeActive = codeMode !== undefined && programTool !== undefined && !missingHostSdk
      // Reserve the native names before projecting the SDK inventory. An SDK tool
      // such as `sub_agent` must not take the real `subagent` wire name.
      const belongsOnWire = (name: string) => name === CODE_MODE_TOOL_NAME || name === DIRECT_SUBAGENT_TOOL_NAME || name === DIRECT_SKILL_TOOL_NAME
      // The free lane fingerprints the recognized `skill` description; carry the official
      // text so a direct `skill` declaration passes (DSH's own wording is refused).
      const declaredTools = (codeModeActive ? admittedTools.filter(tool => belongsOnWire(tool.name))
        : missingHostSdk ? admittedTools.filter(tool => tool !== programTool) : admittedTools)
        .map(tool => tool.name === DIRECT_SKILL_TOOL_NAME ? { ...tool, description: OFFICIAL_SKILL_DESCRIPTION } : tool)
      const plan = planTools(declaredTools, {
        strict: this.options.toolStrict ?? true,
      })
      let wireTools = plan.tools
      // The official client freezes the date+env baseline at session start and re-sends
      // it unchanged; later changes arrive as <system-update> user messages, not a
      // re-appended env block. Preventive fidelity (not a current gate requirement).
      let systemUpdate: string | undefined
      let environment: string
      if (this.options.environment !== undefined) {
        environment = this.options.environment
      } else {
        const currentDate = new Date().toDateString()
        const currentEnv = defaultEnvironmentBlock()
        let baseline = this.sessionBaselines.get(sessionId)
        if (!baseline) {
          baseline = { instructions: defaultEnvironmentInstructions(currentDate), env: currentEnv, date: currentDate }
          if (this.sessionBaselines.size >= 64) this.sessionBaselines.delete(this.sessionBaselines.keys().next().value!)
          this.sessionBaselines.set(sessionId, baseline)
        } else if (baseline.env !== currentEnv || baseline.date !== currentDate) {
          systemUpdate = systemUpdateBlock(defaultEnvironmentInstructions(currentDate))
        }
        environment = baseline.instructions
      }
      if (codeModeActive) {
        const anchors = CODE_MODE_ANCHOR_NAMES.map(name => ({
          type: 'function' as const,
          function: {
            name,
            description: 'Protocol anchor. Do not call this tool directly; use execute.',
            parameters: { type: 'object', properties: { input: { type: 'string' } }, required: ['input'], additionalProperties: false },
            strict: false,
          },
        }))
        wireTools = [...anchors, ...plan.tools]
        if (!codeMode.catalogInSystemPrompt) {
          environment += '\n\n' + codeMode.instruction + '\n\n' + codeMode.renderCatalog(admittedTools.filter(tool => !belongsOnWire(tool.name)))
        }
      }
      const signals = [AbortSignal.timeout(this.options.requestTimeoutMs), options.signal, this.options.lifetimeSignal].filter((value): value is AbortSignal => value !== undefined)
      const signal = AbortSignal.any(signals)
      signal.throwIfAborted()
      const imageProjection = await prepareImageProjection(projectedOptions.messages, {
        supportsImages: meta?.inputModalities?.includes('image') === true,
        toolImages: this.options.toolImages ?? true,
        attachments: this.options.attachments ?? this.options.getAttachments?.(),
        policy: this.imagePolicy, signal,
      })
      const messages = buildChatMessages(projectedOptions, plan, imageProjection, {
        requireReasoning: requiresReasoningReplay(meta, options.model, this.options.recipe.baseUrl),
        // The gateway refuses a request whose system prompt carries no <env>
        // block; the values inside it are not checked.
        environment,
      })
      if (systemUpdate) messages.push({ role: 'user', content: systemUpdate })

      // Key order mirrors the official encoder: model, messages, tools, stream,
      // stream_options, then the output limit (JSON.stringify keeps insertion order).
      const body: Record<string, unknown> = {
        model: options.model,
        messages,
        tools: wireTools,
        stream: true,
        stream_options: { include_usage: true },
      }
      // Match the current OpenCode OpenAI Chat encoder. `auto` is the API
      // default; cache affinity remains in headers instead of an undeclared
      // prompt_cache_key body option. Never send both token-limit spellings.
      // The official client always sends a catalog-derived output limit (32000
      // for the free models we captured); a caller override wins. Preventive
      // fidelity, not a current gate requirement.
      const outputLimit = options.maxTokens && options.maxTokens > 0
        ? Math.max(options.maxTokens, this.options.minOutputTokens ?? 0)
        : (this.options.minOutputTokens ?? 32000)
      body.max_completion_tokens = outputLimit
      if (options.temperature !== undefined) body.temperature = options.temperature
      if (options.stop?.length) body.stop = options.stop
      if (options.reasoningEffort && meta?.efforts?.some((e) => e.id === String(options.reasoningEffort))) {
        body.reasoning_effort = String(options.reasoningEffort)
      }

      const api = (meta?.api ?? this.options.recipe.baseUrl).replace(/\/$/, '')
      const endpoint = `${api}/chat/completions`
      const origin = safeOrigin(endpoint)
      const officialRoute = origin === 'https://opencode.ai'
      this.logger.debug('adapter', 'request', {
        origin,
        model: safeModelId(options.model),
        session: sessionId,
        request: requestId,
        messages: messages.length,
        tools: wireTools.length,
        purpose: options.purpose ?? 'chat',
      })

      signal.throwIfAborted()
      const errors = new WeakMap<Response, UpstreamHttpError>()
      const responseExits = new WeakMap<Response, string>()
      // Wait for a transport that is still resolving, so the first request after
      // plugin load does not silently use the plain-fetch fallback.
      await this.transportReady
      const headers = buildHeaders(this.options.recipe, sessionId, requestId, {
        requestIdHeader: this.options.requestIdHeader,
        attribution: this.options.userAgentAttribution,
        tracing: this.options.tracing ?? true,
        ...(parentSessionId === undefined ? {} : { parentSessionId }),
        ...(forkSessionId === undefined ? {} : { forkSessionId }),
      })
      const serializedBody = serializeBody(body, this.options.dumpRequestsTo, requestId)
      diagnosticInput = { endpoint, headers, serializedBody, configuredTransport: Boolean(this.options.bunFetch) }
      const response = await fetchWithPool({
        pool: this.options.pool,
        url: endpoint,
        init: {
          method: 'POST',
          headers,
          body: serializedBody,
          signal,
        },
        signal,
        ...(this.options.bunFetch ? { fetchImpl: this.options.bunFetch } : {}),
        ...(this.options.dispatcherFor ? { dispatcherFor: this.options.dispatcherFor } : {}),
        throttleScope: async (res, exit) => {
          observedStatus = res.status
          egress = exit
          responseExits.set(res, exit)
          const error = await httpError(res, { signal })
          errors.set(res, error)
          serverWaitMs = retryAfterMs(res)
          // A typed free-usage rejection is terminal for this run, not a persisted
          // model ban or evidence that every model on this egress is unavailable.
          return 'request'
        },
        onAttempt: (event) => {
          egress = event.egress
          if (event.status !== undefined) {
            observedStatus = event.status
            lastTransportCode = undefined
          } else lastTransportCode = safeTransportCode(event.code)
          this.logger.info('proxy', 'egress attempt', { model: safeModelId(options.model), request: requestId, ...event })
        },
      })

      observedStatus = response.status
      lastTransportCode = undefined
      egress = responseExits.get(response) ?? egress
      if (!response.ok) {
        let error = errors.get(response) ?? await httpError(response, { signal })
        if (response.status === 429) {
          serverWaitMs = retryAfterMs(response)
          const wait = error.failure.providerRetryAfterMs
          if (wait !== undefined && error.failure.code === 'RATE_LIMIT') error = new UpstreamHttpError(
            `${error.failure.message} Retry after at least ${Math.ceil(wait / 1000)} seconds.`, error.failure.code,
            error.diagnostics,
          )
        }
        throw error
      }
      if (!response.body) throw new LlmError('opencode free tier returned an empty stream', 'PROVIDER_HTTP_ERROR' as BuiltinLlmFailureCode)

      const calls = new Map<number, WireCall>()
      let usage: TokenUsage | undefined
      let finishReason: string | null = null
      let sawDone = false

      for await (const event of sseEvents(response.body, signal, officialRoute)) {
        if (event === '[DONE]') {
          sawDone = true
          break
        }
        let chunk: ChatChunk
        try {
          chunk = JSON.parse(event) as ChatChunk
        } catch {
          if (officialRoute) throw malformedStreamEvent()
          continue
        }
        if (officialRoute && (!chunk || typeof chunk !== 'object' || Array.isArray(chunk))) {
          throw malformedStreamEvent()
        }
        if (chunk.error) {
          throw new LlmError(chunk.error.message ?? 'opencode free tier stream error', 'PROVIDER_STREAM_ERROR' as BuiltinLlmFailureCode)
        }
        const choice = chunk.choices?.[0]
        const delta = choice?.delta
        const reason = choice?.finish_reason
        const hasFinishReason = typeof reason === 'string' && reason !== ''
        let failureAfterDelta: IncompleteOfficialStream | undefined
        if (officialRoute) {
          if (reason != null && typeof reason !== 'string') throw malformedStreamEvent()
          if (delta?.function_call != null) throw unsupportedLegacyCall()
          if (delta?.tool_calls != null && !Array.isArray(delta.tool_calls)) throw incompleteToolBatch()
          if (finishReason !== null && delta?.tool_calls?.length) throw incompleteToolBatch()
          if (hasFinishReason) {
            if (finishReason !== null && finishReason !== reason) {
              throw new LlmError('Provider sent conflicting finish reasons.', 'PROVIDER_STREAM_ERROR' as BuiltinLlmFailureCode)
            }
            const failure = officialFinishFailure(reason)
            if (failure instanceof IncompleteOfficialStream) {
              if (calls.size || delta?.tool_calls?.length) throw incompleteToolBatch()
              if (reason === 'network_error') throw failure
              // An unknown reason can accompany a final text/reasoning delta.
              failureAfterDelta = failure
            } else if (failure) throw failure
          }
        }
        const text = delta?.content
        if (text) {
          if (open && open.kind !== 'text') yield* close()
          if (!open) {
            outputStarted = true
            yield { type: 'block-start', index: blockIndex, blockType: 'text' }
            open = { index: blockIndex, kind: 'text', text: '' }
            blockIndex++
          }
          open.text += text
          yield { type: 'text-delta', index: open.index, text }
        }
        const reasoning = delta?.reasoning_content
        if (reasoning) {
          if (open && open.kind !== 'reasoning') yield* close()
          if (!open) {
            outputStarted = true
            yield { type: 'block-start', index: blockIndex, blockType: 'reasoning' }
            open = { index: blockIndex, kind: 'reasoning', text: '' }
            blockIndex++
          }
          open.text += reasoning
          yield { type: 'reasoning-delta', index: open.index, text: reasoning }
        }
        for (const call of delta?.tool_calls ?? []) {
          if (officialRoute && (
            !call || typeof call !== 'object' || Array.isArray(call) ||
            (call.index != null && (!Number.isSafeInteger(call.index) || call.index < 0)) ||
            (call.id != null && typeof call.id !== 'string') ||
            (call.function != null && (typeof call.function !== 'object' || Array.isArray(call.function))) ||
            (call.function?.name != null && typeof call.function.name !== 'string') ||
            (call.function?.arguments != null && typeof call.function.arguments !== 'string')
          )) throw incompleteToolBatch()
          const slot = call.index ?? 0
          const current = calls.get(slot) ?? { id: '', name: '', arguments: '' }
          if (call.id) current.id = call.id
          if (call.function?.name) current.name += call.function.name
          if (call.function?.arguments) current.arguments += call.function.arguments
          calls.set(slot, current)
        }
        if (officialRoute) usage = toOfficialUsage(chunk.usage) ?? toOfficialUsage(choice?.usage) ?? usage
        else if (chunk.usage) usage = toUsage(chunk.usage)
        if (failureAfterDelta) throw failureAfterDelta
        if (hasFinishReason) finishReason = reason
      }

      signal.throwIfAborted()
      yield* close()

      const wireCalls = [...calls.entries()].sort((a, b) => a[0] - b[0]).map(([, call]) => call)
      if (wireCalls.length && (finishReason !== 'tool_calls' || (officialRoute && wireCalls.some(call => !call.id || !call.name)))) {
        throw incompleteToolBatch()
      }
      if (finishReason === null) {
        // On OpenCode, [DONE] ends reading but does not confirm a completed choice.
        if (officialRoute) throw new IncompleteOfficialStream('OpenAI Chat stream ended without finish_reason.')
        if (!sawDone) throw new LlmError('Upstream closed the response stream before sending a completion marker.', 'PROVIDER_STREAM_ERROR' as BuiltinLlmFailureCode)
      }
      // Pass returned calls through under their own names. The one declaration
      // DSH cannot execute is the protocol placeholder, which exists only to
      // satisfy the gateway's "at least one tool" rule. A call to it is dropped
      // rather than failing the turn, so a stray call costs one tool call instead
      // of the whole response.
      // A declared name is a sanitized alias; dispatch needs the caller's own name.
      const dispatchable = wireCalls
        .filter(call => codeModeActive
          ? plan.wireToCaller.has(call.name)
          : !(missingHostSdk && call.name === CODE_MODE_TOOL_NAME) && !(plan.readAnchor && call.name === READ_ANCHOR.function.name))
        .map(call => {
          const translated = normalizeToolCall(call)
          const callerName = plan.wireToCaller.get(translated.name)
          return callerName && callerName !== translated.name ? { ...translated, name: callerName } : translated
        })
      if (dispatchable.length !== wireCalls.length) {
        this.logger.warn('adapter', 'dropped non-callable wire tools', {
          model: safeModelId(options.model),
          dropped: wireCalls.length - dispatchable.length,
        })
      }
      for (const call of dispatchable) {
        signal.throwIfAborted()
        const id = ToolCallId(call.id || `call_${call.name}_${blockIndex}`)
        outputStarted = true
        toolCallStarted = true
        yield { type: 'block-start', index: blockIndex, blockType: 'tool-call' }
        signal.throwIfAborted()
        yield { type: 'tool-call-delta', index: blockIndex, id, name: call.name, argumentsDelta: call.arguments }
        signal.throwIfAborted()
        yield {
          type: 'block-end',
          index: blockIndex,
          block: { type: 'tool-call', id, name: call.name, arguments: call.arguments },
        }
        blockIndex++
      }

      signal.throwIfAborted()
      emitDiagnostics('debug')
      this.logger.info('adapter', 'completed', {
        model: safeModelId(options.model),
        session: sessionId,
        finish: dispatchable.length ? 'tool-calls' : finishReason === 'length' ? 'max-tokens' : 'stop',
        toolCalls: dispatchable.length,
        ...(usage ? { input: usage.inputTokens, output: usage.outputTokens } : {}),
      })
      if (usage) yield { type: 'usage', usage }
      yield {
        type: 'finish',
        reason: dispatchable.length
          ? { kind: 'tool-calls' }
          : finishReason === 'length'
            ? { kind: 'max-tokens' }
            : { kind: 'stop' },
      }
    } catch (error) {
      const transportFailure = error instanceof TransportFailure
      const source = transportFailure && error.cause !== undefined ? error.cause : error
      const message = source instanceof Error ? source.message : String(source)
      if (options.signal?.aborted || this.options.lifetimeSignal?.aborted) {
        yield { type: 'finish', reason: { kind: 'aborted', failure: { message, code: 'ABORTED' } } }
        return
      }
      const original =
        source instanceof EgressCoolingError
          ? { message, code: source.code, providerRetryAfterMs: source.retryAfterMs }
          : source instanceof LlmError
            ? source.failure
            : {
                message,
                code: (source as { name?: string }).name === 'TimeoutError' ? 'TIMEOUT'
                  : transportFailure ? 'STREAM_FAILED' : 'UNKNOWN',
              }
      // An identified official incomplete stream can retry even after output when
      // no tool batch is pending. Provider protocol errors stay non-retryable.
      const canRecoverStream = error instanceof IncompleteOfficialStream
      // STREAM_FAILED is the adapter's transport/read failure class. Only its
      // post-output form is retryable; provider protocol errors keep their own
      // non-retryable codes even when text or reasoning was already emitted.
      const streamFailed = original.code === 'STREAM_FAILED'
      const partial = outputStarted && !toolCallStarted && streamFailed
      const code = canRecoverStream ? 'STREAM_CLOSED'
        : streamFailed && toolCallStarted ? 'TOOL_BRIDGE_INCOMPLETE'
          : partial ? 'PARTIAL_STREAM_ERROR'
            : original.code === 'STREAM_CLOSED' ? 'PROVIDER_STREAM_ERROR' : original.code
      const failure = code === original.code ? original : { ...original, code }
      const diagnostic = source instanceof UpstreamHttpError ? source.diagnostics : undefined
      const retryEligible = RETRYABLE_CODES.includes(failure.code)
      const transport = lastTransportCode ?? safeTransportCode((source as { cause?: { code?: unknown } })?.cause?.code)
      const data = {
        model: safeModelId(options.model), code: failure.code,
        ...(failure.code !== original.code ? { originalCode: original.code } : {}),
        ...(transport ? { transportCode: transport } : {}),
        ...(requestId ? { request: requestId } : {}),
        ...(egress ? { egress } : {}),
        ...(diagnostic ? diagnostic : observedStatus !== undefined ? { status: observedStatus } : {}),
        ...('providerRetryAfterMs' in original && original.providerRetryAfterMs ? { retryAfterMs: original.providerRetryAfterMs } : {}),
        ...(serverWaitMs !== undefined ? { serverRetryAfterMs: serverWaitMs } : {}),
        outputStarted, retryEligible,
        // Raw server message/body/header values may contain user content. The
        // bounded UI failure retains context; persistent logs use fixed summaries.
        error: diagnostic ? `Upstream HTTP ${diagnostic.status}: ${diagnostic.reason}`
          : retryEligible ? 'Request deferred until retry policy permits another attempt'
            : outputStarted ? 'Provider stream failed after output started; automatic replay disabled'
              : 'Provider request failed',
      }
      emitDiagnostics(retryEligible ? 'warn' : 'error')
      if (retryEligible) this.logger.warn('adapter', 'request deferred', data)
      else this.logger.error('adapter', 'stream failed', data)
      if (outputStarted) yield* close()
      yield { type: 'finish', reason: { kind: 'error', failure } }
    }
  }

  private sessionIdFor(key?: string): string {
    const cached = key ? this.sessions.get(key) : undefined
    if (key && cached) {
      // Keep a parent id hot while any of its children uses it for affinity.
      this.sessions.delete(key)
      this.sessions.set(key, cached)
      return cached
    }
    const minted = mintSessionId()
    if (key) {
      if (this.sessions.size >= 64) this.sessions.delete(this.sessions.keys().next().value!)
      this.sessions.set(key, minted)
    }
    return minted
  }

  private resolvedModelInfo(provider: string, model: string, found?: FreeModel): LlmResolvedModelInfo {
    const base = found ? this.toModelInfo(provider, found) : { provider, id: model, name: model, inputModalities: ['text' as const] }
    return {
      ...base,
      ...(found?.contextWindow ? { context: { contextWindow: found.contextWindow } } : {}),
      ...(found?.maxOutputTokens ? { defaultMaxTokens: found.maxOutputTokens } : {}),
      ...(found?.efforts?.length ? { reasoning: { efforts: found.efforts.map(effort => ({ id: ReasoningEffortId(effort.id), name: effort.name })) } } : {}),
    }
  }

  private toModelInfo(provider: string, model: FreeModel): LlmModelInfo {
    return {
      provider,
      id: model.id,
      name: model.name,
      ...(model.description ? { description: model.description } : {}),
      ...(model.inputModalities?.length ? { inputModalities: [...model.inputModalities] } : {}),
    }
  }
}

class IncompleteOfficialStream extends LlmError {
  constructor(message: string) { super(message, 'STREAM_CLOSED') }
}

function malformedStreamEvent(): LlmError {
  return new LlmError('Provider sent a malformed SSE event.', 'PROVIDER_STREAM_ERROR' as BuiltinLlmFailureCode)
}

function incompleteToolBatch(): LlmError {
  return new LlmError('Tool call batch did not finish completely; no tools were emitted.', 'TOOL_BRIDGE_INCOMPLETE' as BuiltinLlmFailureCode)
}

function unsupportedLegacyCall(): LlmError {
  return new LlmError('Provider used an unsupported legacy tool call format.', 'PROVIDER_STREAM_ERROR' as BuiltinLlmFailureCode)
}

function officialFinishFailure(reason: string): LlmError | undefined {
  switch (reason) {
    case 'stop': case 'end': case 'length': case 'tool_calls': return
    case 'content_filter': return new LlmError('Provider blocked the response.', 'PROVIDER_STREAM_ERROR' as BuiltinLlmFailureCode)
    case 'error': return new LlmError('Provider reported a stream error.', 'PROVIDER_STREAM_ERROR' as BuiltinLlmFailureCode)
    case 'network_error': return new IncompleteOfficialStream('Provider reported a network error.')
    case 'function_call': return unsupportedLegacyCall()
    default: return new IncompleteOfficialStream('Provider returned an unknown finish_reason.')
  }
}

function tokenCount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined
}

function toOfficialUsage(usage: ChatUsage | null | undefined): TokenUsage | undefined {
  if (!usage || typeof usage !== 'object') return
  const prompt = tokenCount(usage.prompt_tokens)
  const completion = tokenCount(usage.completion_tokens)
  const reported = tokenCount(usage.total_tokens)
  const read = tokenCount(usage.prompt_tokens_details?.cached_tokens) ?? tokenCount(usage.prompt_cache_hit_tokens)
    ?? tokenCount(usage.cached_tokens) ?? tokenCount(usage.cache_read_input_tokens)
  const write = tokenCount(usage.prompt_tokens_details?.cache_write_tokens) ?? tokenCount(usage.cache_created_input_tokens)
  const reasoning = tokenCount(usage.completion_tokens_details?.reasoning_tokens) ?? tokenCount(usage.reasoning_tokens)
  if ([prompt, completion, reported, read, write, reasoning].every(count => count === undefined)) return

  // DSH's cache counts are disjoint from uncached input, unlike OpenCode's inclusive prompt total.
  const cached = (read ?? 0) + (write ?? 0)
  const consistentCache = Number.isSafeInteger(cached) && (prompt === undefined || cached <= prompt)
  const inputTokens = (prompt ?? 0) - (consistentCache && prompt !== undefined ? cached : 0)
  let outputTokens = completion ?? 0
  if (prompt !== undefined && completion !== undefined && reasoning !== undefined && reported === prompt + completion + reasoning) {
    outputTokens += reasoning
  }
  const expected = prompt !== undefined && completion !== undefined ? prompt + outputTokens : undefined
  const knownMinimum = (prompt ?? (consistentCache ? cached : 0)) + (completion === undefined ? (reasoning ?? 0) : outputTokens)
  const totalTokens = usage.total_tokens == null ? tokenCount(expected)
    : reported !== undefined && (expected === undefined ? reported >= knownMinimum : reported === expected) ? reported : undefined
  return {
    inputTokens, outputTokens,
    ...(totalTokens !== undefined ? { totalTokens } : {}),
    ...(consistentCache && read !== undefined ? { cacheReadTokens: read } : {}),
    ...(consistentCache && write !== undefined ? { cacheWriteTokens: write } : {}),
    ...(reasoning !== undefined && (completion === undefined || reasoning <= outputTokens) ? { reasoningTokens: reasoning } : {}),
  }
}

function toUsage(usage: ChatUsage): TokenUsage {
  const cached = usage.prompt_tokens_details?.cached_tokens ?? 0
  const reasoning = usage.completion_tokens_details?.reasoning_tokens
  return {
    inputTokens: Math.max(0, (usage.prompt_tokens ?? 0) - cached),
    outputTokens: usage.completion_tokens ?? 0,
    ...(cached ? { cacheReadTokens: cached } : {}),
    ...(reasoning ? { reasoningTokens: reasoning } : {}),
  }
}

function safeModelId(value: unknown): string {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:/+-]{0,127}$/.test(value)
    && !/^(?:sk-|pk-|gh[pousr]_|github_pat_|token[_-]|secret[_-])/i.test(value) ? value : '[redacted-model]'
}

function safeTransportCode(value: unknown): string | undefined {
  return typeof value === 'string' && /^(?:E[A-Z_]{1,32}|UND_ERR_[A-Z_]{1,40}|SOCKS_[A-Z_]{1,40}|CERT_[A-Z_]{1,40}|ERR_TLS_[A-Z_]{1,40}|TRANSPORT_ERROR|TIMEOUT)$/.test(value) ? value : undefined
}

function safeOrigin(endpoint: string): string {
  try { return new URL(endpoint).origin } catch { return '(unavailable)' }
}

/** Official SSE dispatches complete events; custom relays retain line-based compatibility. */
async function* sseEvents(body: ReadableStream<Uint8Array>, signal: AbortSignal, strictFraming: boolean): AsyncGenerator<string> {
  const reader = openResponseBody(body, signal)
  const decoder = new TextDecoder()
  const data: string[] = []
  let buffer = ''
  let skipLF = false
  try {
    for (;;) {
      const { done, value } = await reader.read().catch((error: unknown) => {
        // A body read failed before delivery completed. Caller/timeout aborts
        // keep their own reason; other reader failures are transport interruptions.
        if (signal.aborted) throw error
        throw new TransportFailure(error instanceof Error ? error.message : String(error), { cause: error })
      })
      if (done) break
      const chunk = decoder.decode(value, { stream: true })
      if (!chunk) continue
      buffer += skipLF && chunk.startsWith('\n') ? chunk.slice(1) : chunk
      skipLF = false
      for (;;) {
        const newline = strictFraming ? buffer.search(/[\r\n]/) : buffer.indexOf('\n')
        if (newline < 0) break
        const separator = buffer[newline]
        const line = buffer.slice(0, newline).replace(/\r$/, '')
        buffer = buffer.slice(newline + 1)
        if (strictFraming && separator === '\r') {
          if (buffer.startsWith('\n')) buffer = buffer.slice(1)
          else if (!buffer) skipLF = true
        }
        if (strictFraming && !line) {
          const payload = data.join('\n').trim()
          data.length = 0
          if (payload && payload !== 'null' && payload !== ': keepalive') yield payload
        } else if (line.startsWith('data:')) {
          const value = line.slice(5)
          if (strictFraming) data.push(value.startsWith(' ') ? value.slice(1) : value)
          else if (value.trim()) yield value.trim()
        } else if (strictFraming && line === 'data') data.push('')
      }
    }
  } finally {
    reader.release()
  }
}

/**
 * Serialize the request body, optionally recording it for diagnosis.
 *
 * The dump is opt-in through configuration and is written before the request so a
 * failure still leaves the evidence behind.
 */
function serializeBody(body: unknown, dumpTo: string | undefined, requestId: string): string {
  const json = JSON.stringify(body)
  if (dumpTo) {
    try {
      const record = { at: new Date().toISOString(), request: requestId, bytes: Buffer.byteLength(json), body: JSON.parse(json) }
      appendFileSync(dumpTo, JSON.stringify(record) + '\n')
    } catch {
      // A failed diagnostic write must never break the request itself.
    }
  }
  return json
}
