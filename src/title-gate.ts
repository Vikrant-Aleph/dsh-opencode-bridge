/**
 * Hold automatic session-title requests until the turn they belong to settles.
 *
 * DSH's title service starts its auxiliary model call as soon as the main
 * request header is committed. For the bridge that means a second upstream
 * request while the reply is still streaming, and a spent request even when
 * the reply fails. This gate lets a title call proceed only after the session's
 * turn completed; a failed or cancelled turn keeps the already accepted local
 * fallback title. Only sessions whose primary request uses one of this plugin's
 * providers are held; other sessions keep the host cadence even when the shared
 * title model resolves through the bridge.
 */

import type { Context } from '@deepseek-ai/cordis'
import type { LoggerLike } from './logger.js'

interface RequestHeaderLike {
  readonly config?: { readonly provider?: unknown }
}

interface SessionEventLike {
  readonly type: string
  readonly data?: {
    readonly reason?: { readonly kind?: string }
    readonly header?: RequestHeaderLike
  }
}

interface SessionLike {
  readonly id: unknown
  requestHeader?(): RequestHeaderLike | undefined
  snapshotEvents?(): readonly SessionEventLike[]
}

interface GateHost {
  get(name: 'sessions'): { get(id: unknown): SessionLike | undefined } | undefined
  on(event: 'session/event', callback: (
    session: SessionLike,
    event: SessionEventLike,
  ) => void): () => void
  on(event: 'session/disposed', callback: (session: SessionLike) => void): () => void
}

export interface TitleTurnGate {
  /** Resolve true when a title request may run now, false after an incomplete turn; non-bridge sessions pass immediately. */
  wait(sessionId: string, signal?: AbortSignal): Promise<boolean>
  dispose(): void
}

/** One session's turn state, derived from committed events. */
interface TurnState {
  running: boolean
  waiters: Set<(completed: boolean) => void>
  /** Whether the turn boundary has been observed or recovered once. */
  initialized: boolean
  /** Latest provider from a request/header event when requestHeader() is unavailable. */
  primaryProvider?: string
}

function providerOf(header: RequestHeaderLike | undefined): string | undefined {
  const provider = header?.config?.provider
  return typeof provider === 'string' && provider.length > 0 ? provider : undefined
}

/**
 * Create the gate for one plugin lifetime. Returns undefined when this host
 * cannot observe session events, in which case callers keep the old behavior.
 * Only sessions whose primary request uses one of primaryProviders are delayed.
 */
export function createTitleTurnGate(
  ctx: Context,
  logger: LoggerLike,
  primaryProviders: readonly string[],
): TitleTurnGate | undefined {
  const host = ctx as unknown as Partial<GateHost>
  if (typeof host.on !== 'function' || typeof host.get !== 'function') return undefined
  const ownedProviders = new Set(primaryProviders)
  const states = new Map<string, TurnState>()
  let disposed = false

  const stateFor = (id: string): TurnState => {
    const existing = states.get(id)
    if (existing !== undefined) return existing
    const created: TurnState = { running: false, waiters: new Set(), initialized: false }
    states.set(id, created)
    return created
  }

  const settle = (id: string, completed: boolean): void => {
    const state = states.get(id)
    if (state === undefined) return
    state.running = false
    for (const resolve of [...state.waiters]) resolve(completed)
    state.waiters.clear()
  }

  const stops: (() => void)[] = []
  try {
    stops.push(host.on('session/event', (session, event) => {
      if (disposed) return
      const id = String(session.id)
      if (event.type === 'request/header') {
        const provider = providerOf(event.data?.header)
        if (provider !== undefined) stateFor(id).primaryProvider = provider
        return
      }
      if (event.type === 'turn/start') {
        const state = stateFor(id)
        state.running = true
        state.initialized = true
        return
      }
      if (event.type === 'turn/end') {
        const reason = event.data?.reason
        stateFor(id).initialized = true
        settle(id, reason?.kind === 'completed')
      }
    }))
    stops.push(host.on('session/disposed', (session) => {
      if (disposed) return
      const id = String(session.id)
      settle(id, false)
      states.delete(id)
    }))
  } catch {
    for (const stop of stops) stop()
    logger.debug('title', 'session events unavailable; title requests keep the host cadence')
    return undefined
  }

  return {
    async wait(sessionId, signal) {
      if (disposed || signal?.aborted) return false
      const sessions = host.get?.('sessions')
      if (sessions === undefined) return true
      let session: SessionLike | undefined
      try {
        session = sessions.get(sessionId)
      } catch {
        return true
      }
      if (session === undefined) return true
      let primaryProvider: string | undefined
      if (typeof session.requestHeader === 'function') {
        try {
          primaryProvider = providerOf(session.requestHeader())
        } catch {
          primaryProvider = undefined
        }
      }
      const state = stateFor(sessionId)
      // The plugin may load mid-turn; one bounded scan recovers the boundary and route.
      if ((!state.initialized || (primaryProvider === undefined && state.primaryProvider === undefined))
        && session.snapshotEvents !== undefined) {
        let running = state.running
        let provider = state.primaryProvider
        try {
          for (const event of session.snapshotEvents()) {
            if (event.type === 'turn/start') running = true
            else if (event.type === 'turn/end') running = false
            else if (event.type === 'request/header') {
              const fromEvent = providerOf(event.data?.header)
              if (fromEvent !== undefined) provider = fromEvent
            }
          }
        } catch {
          // A session that cannot be scanned proceeds under the host cadence.
          return true
        }
        state.running = running
        state.initialized = true
        if (provider !== undefined) state.primaryProvider = provider
      }
      if (primaryProvider === undefined) primaryProvider = state.primaryProvider
      if (primaryProvider === undefined || !ownedProviders.has(primaryProvider)) return true
      if (!state.running) return true
      return new Promise<boolean>((resolve) => {
        let settled = false
        const finish = (completed: boolean): void => {
          if (settled) return
          settled = true
          signal?.removeEventListener('abort', onAbort)
          state.waiters.delete(finish)
          resolve(completed)
        }
        const onAbort = (): void => finish(false)
        signal?.addEventListener('abort', onAbort, { once: true })
        state.waiters.add(finish)
      })
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const stop of stops) stop()
      for (const id of [...states.keys()]) settle(id, false)
      states.clear()
    },
  }
}
