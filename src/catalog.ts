/** Free-model discovery from the same v2 registry as OpenCode, without gateway probes. */
import { noopLogger, type LoggerLike } from './logger.js'
import { fetchWithPool, type ProxyPool } from './proxy-pool.js'
import { retryAfterMs } from './retry-after.js'
import { bundledCatalog } from './catalog-bootstrap.js'
import { readCatalogCache, writeCatalogCache } from './catalog-cache.js'

export interface FreeModel {
  id: string
  name: string
  description?: string
  contextWindow?: number
  maxOutputTokens?: number
  inputModalities?: Array<'text' | 'image'>
  efforts?: Array<{ id: string; name: string }>
  api?: string
  /** Catalog-declared reasoning replay field for the selected protocol. */
  reasoningField?: string
}

export interface CatalogOptions {
  includeDeprecated: boolean
  extraModels: string[]
  pool?: ProxyPool
  dispatcherFor?: (url: string) => Promise<unknown> | unknown
  /** 0 disables periodic refresh, not startup prefetch or on-demand caching. */
  refreshIntervalMs?: number
  /** Deadline shared by all attempts and the response body. */
  fetchTimeoutMs?: number
  /** Opt-in profile cache; also enables the bundled cold-start snapshot. */
  cachePath?: string
  /** Observer after a committed content change; host notification belongs to the caller. */
  onUpdated?: (models: readonly FreeModel[]) => void
}

/** The official client refreshes its catalog on a five-minute TTL. */
export const DEFAULT_MODEL_REFRESH_INTERVAL_MS = 5 * 60_000
export const MIN_MODEL_REFRESH_INTERVAL_MS = 60_000
export const MAX_MODEL_REFRESH_INTERVAL_MS = 2_147_483_647
const DEFAULT_FETCH_TIMEOUT_MS = 10_000
const FAILURE_RETRY_MS = 60_000
const CATALOG_URL = 'https://models.opencode.ai/experimental/v2.0/api.json?type=chat,decision,image,video'
// OpenCode v2.3.0 App.useragent for the release CLI. Catalog only; inference has its own recipe.
const CATALOG_USER_AGENT = 'opencode/latest/2.3.0/cli'
const CATALOG_RETRIES = 2

type CatalogSnapshot = { models: FreeModel[]; registry: Record<string, unknown>; etag: string | undefined }
type CatalogHttpError = Error & { retryAfter?: number }

export function normalizeModelRefreshIntervalMs(value: unknown): number {
  if (value === 0) return 0
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return DEFAULT_MODEL_REFRESH_INTERVAL_MS
  return Math.min(MAX_MODEL_REFRESH_INTERVAL_MS, Math.max(MIN_MODEL_REFRESH_INTERVAL_MS, Math.floor(value)))
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function disposedError(): DOMException {
  return new DOMException('Model catalog disposed', 'AbortError')
}

/** One aborted caller must not cancel a refresh shared by other callers. */
function waitFor<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  signal.throwIfAborted()
  return new Promise<T>((resolve, reject) => {
    const abort = () => { cleanup(); reject(signal.reason) }
    const cleanup = () => signal.removeEventListener('abort', abort)
    signal.addEventListener('abort', abort, { once: true })
    promise.then(value => { cleanup(); resolve(value) }, error => { cleanup(); reject(error) })
  })
}

export class FreeModelCatalog {
  private models: readonly FreeModel[] = Object.freeze([])
  private registry: Record<string, unknown> | undefined
  private loadedLocal = false
  private etag: string | undefined
  private fetchedAt: number | undefined
  private retryAt = 0
  private serverRetryAt = 0
  private inFlight: Promise<readonly FreeModel[]> | undefined
  private requestAbort: AbortController | undefined
  private timer: ReturnType<typeof setTimeout> | undefined
  private started = false
  private disposed = false
  readonly refreshIntervalMs: number
  private readonly fetchTimeoutMs: number

  constructor(
    private readonly options: CatalogOptions,
    private readonly logger: LoggerLike = noopLogger,
  ) {
    this.refreshIntervalMs = normalizeModelRefreshIntervalMs(options.refreshIntervalMs)
    this.fetchTimeoutMs = typeof options.fetchTimeoutMs === 'number' && Number.isFinite(options.fetchTimeoutMs) && options.fetchTimeoutMs > 0
      ? Math.min(MAX_MODEL_REFRESH_INTERVAL_MS, Math.max(1, Math.floor(options.fetchTimeoutMs)))
      : DEFAULT_FETCH_TIMEOUT_MS
  }

  /** Network errors preserve cache; caller cancellation and disposal still reject. */
  async list(signal?: AbortSignal): Promise<readonly FreeModel[]> {
    signal?.throwIfAborted()
    if (this.disposed) throw disposedError()
    this.loadLocal()
    if (this.inFlight ? this.freshFor() > 0 : this.automaticDelay() > 0) return this.models
    if (this.options.cachePath && this.registry) {
      if (!this.inFlight) void this.update(false).catch(() => {})
      return this.models
    }
    return this.update(false, signal)
  }

  /** Force an unconditional refresh unless there is already a shared request. */
  async refresh(signal?: AbortSignal): Promise<readonly FreeModel[]> {
    return this.update(true, signal)
  }

  private async update(force: boolean, signal?: AbortSignal): Promise<readonly FreeModel[]> {
    signal?.throwIfAborted()
    if (this.disposed) throw disposedError()
    this.loadLocal()
    if (!this.inFlight) {
      const controller = new AbortController()
      this.requestAbort = controller
      const timeout = setTimeout(() => controller.abort(new DOMException('Model catalog refresh timed out', 'TimeoutError')), this.fetchTimeoutMs)
      timeout.unref?.()
      const task = (async () => {
        try {
          const next = await waitFor(this.fetchModels(controller.signal, force ? undefined : this.etag), controller.signal)
          controller.signal.throwIfAborted()
          if (this.disposed) throw disposedError()
          const changed = next !== undefined && (this.registry === undefined || JSON.stringify(next.models) !== JSON.stringify(this.models))
          if (next) {
            if (changed) this.models = Object.freeze(next.models)
            this.registry = next.registry
            this.etag = next.etag
          }
          this.fetchedAt = Date.now()
          this.retryAt = 0
          // A successful explicit refresh does not revoke the server's wait for automatic requests.
          this.persist()
          this.logger.info('catalog', 'ready', { freeModels: this.models.length, changed, ids: this.models.map(model => model.id).join(',') })
          if (changed) this.notify()
          return this.models
        } catch (error) {
          if (this.disposed) throw disposedError()
          controller.abort()
          const now = Date.now()
          this.retryAt = now + FAILURE_RETRY_MS
          const wait = (error as CatalogHttpError)?.retryAfter
          if (typeof wait === 'number' && Number.isFinite(wait) && wait > 0) {
            this.serverRetryAt = Math.max(this.serverRetryAt, Math.min(Number.MAX_SAFE_INTEGER, now + wait))
          }
          this.logger.warn('catalog', 'refresh failed; keeping cached models', {
            error: error instanceof Error ? error.message : 'catalog source unavailable', cached: this.models.length,
          })
          return this.models
        } finally {
          clearTimeout(timeout)
          if (this.requestAbort === controller) this.requestAbort = undefined
        }
      })()
      this.inFlight = task
      // Attach both branches immediately; disposal rejection must not become unhandled.
      task.then(() => { if (this.inFlight === task) this.inFlight = undefined }, () => { if (this.inFlight === task) this.inFlight = undefined })
    }
    return waitFor(this.inFlight, signal)
  }

  /** Start one immediate prefetch plus a non-overlapping, completion-relative timer. */
  start(): () => void {
    if (this.disposed) throw disposedError()
    if (!this.started) {
      this.started = true
      void this.tick()
    }
    return () => this.dispose()
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    if (this.timer !== undefined) clearTimeout(this.timer)
    this.timer = undefined
    this.requestAbort?.abort(disposedError())
  }

  private freshFor(now = Date.now()): number {
    if (this.fetchedAt === undefined) return 0
    return (this.refreshIntervalMs || DEFAULT_MODEL_REFRESH_INTERVAL_MS) - (now - this.fetchedAt)
  }

  private automaticDelay(): number {
    const now = Date.now()
    return Math.max(this.freshFor(now), this.retryAt - now, this.serverRetryAt - now)
  }

  private loadLocal(): void {
    if (this.loadedLocal) return
    this.loadedLocal = true
    if (!this.options.cachePath) return
    let models: FreeModel[] | undefined
    try {
      const cached = readCatalogCache(this.options.cachePath, Date.now())
      if (cacheRoutesAllowed(cached.registry)) {
        models = this.projectModels(cached.registry)
        this.registry = cached.registry
        this.etag = cached.etag
        this.fetchedAt = cached.updatedAt
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') this.logger.warn('catalog', 'ignoring unreadable or invalid V2 cache')
    }
    if (!models) {
      this.registry = bundledCatalog
      models = this.projectModels(bundledCatalog)
    }
    this.models = Object.freeze(models)
    this.notify()
  }

  private persist(): void {
    if (!this.options.cachePath || !this.registry || this.fetchedAt === undefined) return
    // A local cache must not introduce an inference destination or carry auth from a request.
    if (!cacheRoutesAllowed(this.registry)) return
    try {
      writeCatalogCache(this.options.cachePath, { registry: this.registry, updatedAt: this.fetchedAt, etag: this.etag })
    } catch { this.logger.warn('catalog', 'could not save V2 cache; in-memory snapshot retained') }
  }

  private notify(): void {
    try { this.options.onUpdated?.(this.models) }
    catch { this.logger.warn('catalog', 'catalog observer failed; refreshed snapshot retained') }
  }

  private async tick(): Promise<void> {
    try {
      this.loadLocal()
      if (this.automaticDelay() <= 0) await this.update(false)
    } catch { /* Expected on unload; refresh logs ordinary source failures. */ }
    finally {
      if (!this.disposed && this.refreshIntervalMs > 0) {
        // Node caps a single timer, not the server deadline. Each wake rechecks all deadlines.
        const delay = Math.min(MAX_MODEL_REFRESH_INTERVAL_MS, Math.max(1, this.automaticDelay()))
        this.timer = setTimeout(() => { this.timer = undefined; void this.tick() }, delay)
        this.timer.unref?.()
      }
    }
  }

  private async fetchModels(signal: AbortSignal, etag?: string): Promise<CatalogSnapshot | undefined> {
    const response = await fetchWithPool({
      pool: this.options.pool,
      url: CATALOG_URL,
      init: { headers: { accept: 'application/json', 'user-agent': CATALOG_USER_AGENT, ...(etag ? { 'if-none-match': etag } : {}) }, signal },
      signal,
      fetchImpl: catalogFetch(signal),
      ...(this.options.dispatcherFor ? { dispatcherFor: this.options.dispatcherFor } : {}),
    })
    if (etag && response.status === 304) return undefined
    if (!response.ok) {
      const wait = retryAfterMs(response)
      if (!response.bodyUsed) void response.body?.cancel().catch(() => {})
      const error: CatalogHttpError = new Error(`catalog HTTP ${response.status}`)
      if (wait !== undefined) error.retryAfter = wait
      throw error
    }
    const data: unknown = await response.json()
    if (!record(data) || !record(data.opencode) || !record(data.opencode.models)) {
      throw new Error('the catalog returned an invalid model registry')
    }
    const registry = data.opencode.models
    return { models: this.projectModels(registry), registry, etag: response.headers?.get('etag') || undefined }
  }

  private projectModels(registry: Record<string, unknown>): FreeModel[] {
    const rows = Object.values(registry)
    const v2 = rows.filter(row => record(row) && typeof row.id === 'string' && row.id && typeof row.type === 'string' && record(row.api))
    // Do not treat a v1 or entirely malformed registry as a valid empty v2 response.
    if (rows.length > 0 && v2.length === 0) throw new Error('the catalog returned no valid v2 model records')
    const models: FreeModel[] = []
    for (const row of v2) {
      const model = chatModel(row, this.options.includeDeprecated)
      if (model) models.push(model)
    }
    for (const id of this.options.extraModels) {
      if (!models.some(model => model.id === id)) models.push({ id, name: id })
    }
    return models.sort((a, b) => a.id.localeCompare(b.id))
  }
}

// Retry inside the selected egress so the pool only sees the final answer or failure.
// The retry allowance belongs to the refresh round, not to each proxy in the pool.
function catalogFetch(signal: AbortSignal): typeof fetch {
  let retries = 0
  return async (url, init) => {
    for (;;) {
      signal.throwIfAborted()
      let response: Response | undefined
      try { response = await fetch(url, init) }
      catch (error) {
        signal.throwIfAborted()
        if (retries >= CATALOG_RETRIES || (error as { name?: string })?.name === 'AbortError') throw error
      }
      if (response) {
        // 429 is owned by the existing egress policy. Never replay early on a server wait.
        const transient = response.status === 408 || (response.status >= 500 && response.status < 600)
        if (!transient || retries >= CATALOG_RETRIES || (response.headers && retryAfterMs(response) !== undefined)) return response
        if (!response.bodyUsed) void response.body?.cancel().catch(() => {})
      }
      const delay = Math.round(200 * 2 ** retries++ * (0.8 + 0.4 * Math.random()))
      await retryDelay(delay, signal)
    }
  }
}

function retryDelay(ms: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(signal.reason) }
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve() }, ms)
    signal.addEventListener('abort', abort, { once: true })
  })
}

function cacheRoutesAllowed(registry: Record<string, unknown>): boolean {
  return Object.values(registry).every(row => {
    const api = record(row) && record(row.api) ? row.api['chat-completions'] : undefined
    const base = record(api) ? api.base_url : undefined
    if (base === undefined || base === '') return true
    if (typeof base !== 'string') return false
    try {
      const url = new URL(base)
      return url.origin === 'https://opencode.ai' && url.pathname.startsWith('/inference/') &&
        !url.username && !url.password && !url.search && !url.hash
    } catch { return false }
  })
}

function zeroTokenPrice(value: unknown): boolean {
  // A missing price, a different billing unit or a paid tier is not free.
  return record(value) && value.price === 0 && (value.unit === undefined || value.unit === 'token') &&
    (value.overrides === undefined || (Array.isArray(value.overrides) &&
      value.overrides.every(item => record(item) && (item.price === undefined || item.price === 0))))
}

function chatModel(row: unknown, includeDeprecated: boolean): FreeModel | undefined {
  if (!record(row) || typeof row.id !== 'string' || row.type !== 'chat' || (!includeDeprecated && row.status === 'deprecated')) return
  const api = record(row.api) ? row.api['chat-completions'] : undefined
  if (!record(api)) return // The bridge only implements Chat Completions.
  const cost = record(row.cost) ? row.cost.text : undefined
  if (!record(cost) || !zeroTokenPrice(cost.input) || !zeroTokenPrice(cost.output)) return

  const input = record(row.modalities) ? row.modalities.input : undefined
  if (!Array.isArray(input)) return
  const kinds = input.map(value => typeof value === 'string' ? value.split('/')[0] : undefined)
  if (!kinds.includes('text')) return
  const limit = record(row.limit) ? row.limit : {}
  const reasoning = record(row.capabilities) ? row.capabilities.reasoning : undefined
  const efforts = record(reasoning) && reasoning.supported === true && Array.isArray(reasoning.effort)
    ? [...new Set(reasoning.effort.filter((item): item is string => typeof item === 'string' && item !== '' && item !== 'null'))]
    : []
  const field = record(api.compatibility) ? api.compatibility.reasoning_field : undefined
  return {
    id: row.id, name: typeof row.name === 'string' ? row.name : row.id,
    ...(typeof row.description === 'string' ? { description: row.description } : {}),
    ...(typeof limit.context === 'number' && limit.context > 0 ? { contextWindow: limit.context } : {}),
    ...(typeof limit.output === 'number' && limit.output > 0 ? { maxOutputTokens: limit.output } : {}),
    inputModalities: kinds.includes('image') ? ['text', 'image'] : ['text'],
    ...(efforts.length ? { efforts: efforts.map(id => ({ id, name: id })) } : {}),
    ...(typeof api.base_url === 'string' && api.base_url.trim() ? { api: api.base_url } : {}),
    ...(typeof field === 'string' && field ? { reasoningField: field } : {}),
  }
}
