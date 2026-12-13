/**
 * Hold automatic session-title requests until the turn they belong to settles.
 *
 * DSH's title service starts its auxiliary model call as soon as the main
 * request header is committed. For the bridge that means a second upstream
 * request while the reply is still streaming, and a spent request even when
 * the reply fails. This gate lets a title call proceed only after the session's
 * turn completed; a failed or cancelled turn keeps the already accepted local
 * fallback title.
 */

import type { Context } from '@deepseek-ai/cordis'
import type { LoggerLike } from './logger.js'

interface SessionLike {
  readonly id: unknown
  snapshotEvents?(): readonly { readonly type: string }[]
}

interface GateHost {
  get(name: 'sessions'): { get(id: unknown): SessionLike | undefined } | undefined
  on(event: 'session/event', callback: (
    session: SessionLike,
    event: { readonly type: string; readonly data?: { readonly reason?: { readonly kind?: string } } },
  ) => void): () => void
  on(event: 'session/disposed', callback: (session: SessionLike) => void): () => void
}

export interface TitleTurnGate {
  /** Resolve true when a title request may run now, false after an incomplete turn. */
  wait(sessionId: string, signal?: AbortSignal): Promise<boolean>
  dispose(): void
}

/** One session's turn state, derived from committed events. */
interface TurnState {
  running: boolean
  waiters: Set<(completed: boolean) => void>
  /** Whether the turn boundary has been observed or recovered once. */
  initialized: boolean
}

/**
 * Create the gate for one plugin lifetime. Returns undefined when this host
 * cannot observe session events, in which case callers keep the old behavior.
 */
export function createTitleTurnGate(ctx: Context, logger: LoggerLike): TitleTurnGate | undefined {
  const host = ctx as unknown as Partial<GateHost>
  if (typeof host.on !== 'function' || typeof host.get !== 'function') return undefined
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
      const state = stateFor(sessionId)
      // The plugin may load mid-turn; one bounded scan recovers the last boundary.
      if (!state.initialized && session.snapshotEvents !== undefined) {
        let running = false
        try {
          for (const event of session.snapshotEvents()) {
            if (event.type === 'turn/start') running = true
            else if (event.type === 'turn/end') running = false
          }
        } catch {
          // A session that cannot be scanned proceeds under the old cadence.
          return true
        }
        state.running = running
        state.initialized = true
      }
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
