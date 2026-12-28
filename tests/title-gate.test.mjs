import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTitleTurnGate } from '../lib/title-gate.js'

const logger = { debug() {}, info() {}, warn() {}, error() {} }
const BRIDGE_PROVIDERS = ['opencode-bridge']
const headerFor = provider => ({ config: { provider, model: 'fixture-free' } })

function makeSession(id, { provider = 'opencode-bridge', withHeader = true, events = [] } = {}) {
  return {
    id,
    ...(withHeader ? {
      requestHeader: () => provider === undefined ? undefined : headerFor(provider),
    } : {}),
    snapshotEvents: () => events,
  }
}

function fixture(sessions = new Map()) {
  const listeners = []
  const ctx = {
    on(event, callback) {
      assert.ok(event === 'session/event' || event === 'session/disposed')
      const entry = { event, callback }
      listeners.push(entry)
      return () => { listeners.splice(listeners.indexOf(entry), 1) }
    },
    get(name) { return name === 'sessions' ? { get: id => sessions.get(id) } : undefined },
  }
  return {
    ctx,
    sessions,
    emit(session, type, data) {
      for (const { event, callback } of [...listeners]) {
        if (event === 'session/event') callback(session, { type, ...(data === undefined ? {} : { data }) })
      }
    },
    disposed(session) {
      for (const { event, callback } of [...listeners]) {
        if (event === 'session/disposed') callback(session)
      }
    },
  }
}

function gateFor(f, providers = BRIDGE_PROVIDERS) {
  const gate = createTitleTurnGate(f.ctx, logger, providers)
  assert.ok(gate)
  return gate
}

async function settled(promise) {
  let result
  void promise.then(value => { result = value })
  for (let index = 0; index < 8; index++) await Promise.resolve()
  return result
}

test('a title request for a bridge session during a turn waits for a completed turn', async () => {
  const f = fixture()
  const session = makeSession('s-1')
  f.sessions.set('s-1', session)
  const gate = gateFor(f)
  f.emit(session, 'turn/start')
  const pending = gate.wait('s-1')
  assert.equal(await settled(pending), undefined)
  f.emit(session, 'turn/end', { reason: { kind: 'completed' } })
  assert.equal(await pending, true)
})

test('a failed or cancelled turn skips the title request for a bridge session', async () => {
  const f = fixture()
  const session = makeSession('s-2')
  f.sessions.set('s-2', session)
  const gate = gateFor(f)
  for (const kind of ['error', 'aborted', 'blocked', 'max-tokens']) {
    f.emit(session, 'turn/start')
    const result = gate.wait('s-2')
    f.emit(session, 'turn/end', { reason: { kind } })
    assert.equal(await result, false)
  }
})

test('no running turn passes immediately, and cancellation resolves false', async () => {
  const f = fixture()
  const session = makeSession('s-3')
  f.sessions.set('s-3', session)
  const gate = gateFor(f)
  assert.equal(await gate.wait('s-3'), true)
  f.emit(session, 'turn/start')
  const controller = new AbortController()
  const pending = gate.wait('s-3', controller.signal)
  await Promise.resolve()
  controller.abort()
  assert.equal(await pending, false)
  assert.equal(await gate.wait('missing-session'), true, 'unknown sessions keep the host cadence')
})

test('a plugin loaded mid-turn recovers the route and boundary from the session log', async () => {
  const f = fixture()
  const session = makeSession('s-4', {
    withHeader: false,
    events: [
      { type: 'request/header', data: { header: headerFor('opencode-bridge') } },
      { type: 'turn/start' },
    ],
  })
  f.sessions.set('s-4', session)
  const gate = gateFor(f)
  const pending = gate.wait('s-4')
  assert.equal(await settled(pending), undefined)
  f.emit(session, 'turn/end', { reason: { kind: 'completed' } })
  assert.equal(await pending, true)
})

test('disposal releases pending waits as skipped', async () => {
  const f = fixture()
  const session = makeSession('s-5')
  f.sessions.set('s-5', session)
  const gate = gateFor(f)
  f.emit(session, 'turn/start')
  const pending = gate.wait('s-5')
  gate.dispose()
  assert.equal(await pending, false)
  assert.equal(await gate.wait('s-5'), false)
})

test('a disposed session releases its waiters and frees its state', async () => {
  const f = fixture()
  const session = makeSession('s-6')
  f.sessions.set('s-6', session)
  const gate = gateFor(f)
  f.emit(session, 'turn/start')
  const pending = gate.wait('s-6')
  f.disposed(session)
  assert.equal(await pending, false)
})

test('a host without session events keeps titles untouched', () => {
  assert.equal(createTitleTurnGate({ get() {} }, logger, BRIDGE_PROVIDERS), undefined)
})

test('a session whose primary request uses another provider keeps the host cadence', async () => {
  const f = fixture()
  const session = makeSession('s-other', { provider: 'deepseek-official' })
  f.sessions.set('s-other', session)
  const gate = gateFor(f)
  f.emit(session, 'request/header', { header: headerFor('opencode-bridge') })
  f.emit(session, 'turn/start')
  assert.equal(await settled(gate.wait('s-other')), true, 'the primary request header wins over an older event')
})

test('only the configured bridge providers are gated', async () => {
  const f = fixture()
  const configured = makeSession('s-custom', { provider: 'route-two' })
  const foreign = makeSession('s-foreign', { provider: 'opencode-bridge' })
  f.sessions.set('s-custom', configured)
  f.sessions.set('s-foreign', foreign)
  const gate = gateFor(f, ['route-one', 'route-two'])
  f.emit(configured, 'turn/start')
  const pending = gate.wait('s-custom')
  assert.equal(await settled(pending), undefined)
  f.emit(configured, 'turn/end', { reason: { kind: 'completed' } })
  assert.equal(await pending, true)
  f.emit(foreign, 'turn/start')
  assert.equal(await settled(gate.wait('s-foreign')), true)
})

test('request/header events scope the gate when the session API is unavailable', async () => {
  const f = fixture()
  const bridge = makeSession('s-event-bridge', { withHeader: false })
  const other = makeSession('s-event-other', { withHeader: false })
  f.sessions.set('s-event-bridge', bridge)
  f.sessions.set('s-event-other', other)
  const gate = gateFor(f)
  f.emit(bridge, 'request/header', { header: headerFor('opencode-bridge') })
  f.emit(bridge, 'turn/start')
  const pending = gate.wait('s-event-bridge')
  assert.equal(await settled(pending), undefined)
  f.emit(bridge, 'turn/end', { reason: { kind: 'completed' } })
  assert.equal(await pending, true)
  f.emit(other, 'request/header', { header: headerFor('deepseek-official') })
  f.emit(other, 'turn/start')
  assert.equal(await settled(gate.wait('s-event-other')), true)
})

test('a session without a confirmed primary route is not delayed', async () => {
  const f = fixture()
  const session = makeSession('s-unknown', { withHeader: false })
  f.sessions.set('s-unknown', session)
  const gate = gateFor(f)
  f.emit(session, 'turn/start')
  assert.equal(await settled(gate.wait('s-unknown')), true)
})
