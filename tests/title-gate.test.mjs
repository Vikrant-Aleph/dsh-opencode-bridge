import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTitleTurnGate } from '../lib/title-gate.js'

const logger = { debug() {}, info() {}, warn() {}, error() {} }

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
    emit(session, type, data) { for (const { event, callback } of [...listeners]) if (event === 'session/event') callback(session, { type, ...(data === undefined ? {} : { data }) }) },
    disposed(session) { for (const { event, callback } of [...listeners]) if (event === 'session/disposed') callback(session) },
  }
}

const flush = async () => { for (let index = 0; index < 8; index++) await Promise.resolve() }

test('a title request during a turn waits for a completed turn', async () => {
  const f = fixture()
  const session = { id: 's-1', snapshotEvents: () => [] }
  f.sessions.set('s-1', session)
  const gate = createTitleTurnGate(f.ctx, logger)
  assert.ok(gate)
  f.emit(session, 'turn/start')
  let result
  void gate.wait('s-1').then(value => { result = value })
  await flush()
  assert.equal(result, undefined)
  f.emit(session, 'turn/end', { reason: { kind: 'completed' } })
  await flush()
  assert.equal(result, true)
})

test('a failed or cancelled turn skips the title request', async () => {
  const f = fixture()
  const session = { id: 's-2', snapshotEvents: () => [] }
  f.sessions.set('s-2', session)
  const gate = createTitleTurnGate(f.ctx, logger)
  assert.ok(gate)
  for (const kind of ['error', 'aborted', 'blocked', 'max-tokens']) {
    f.emit(session, 'turn/start')
    const result = gate.wait('s-2')
    f.emit(session, 'turn/end', { reason: { kind } })
    assert.equal(await result, false)
  }
})

test('no running turn passes immediately, and cancellation resolves false', async () => {
  const f = fixture()
  const session = { id: 's-3', snapshotEvents: () => [] }
  f.sessions.set('s-3', session)
  const gate = createTitleTurnGate(f.ctx, logger)
  assert.ok(gate)
  assert.equal(await gate.wait('s-3'), true)
  f.emit(session, 'turn/start')
  const controller = new AbortController()
  const pending = gate.wait('s-3', controller.signal)
  await flush()
  controller.abort()
  assert.equal(await pending, false)
  assert.equal(await gate.wait('missing-session'), true, 'unknown sessions keep the old cadence')
})

test('a plugin loaded mid-turn recovers the boundary from the session log', async () => {
  const f = fixture()
  const session = { id: 's-4', snapshotEvents: () => [{ type: 'turn/start' }] }
  f.sessions.set('s-4', session)
  const gate = createTitleTurnGate(f.ctx, logger)
  assert.ok(gate)
  let result
  void gate.wait('s-4').then(value => { result = value })
  await flush()
  assert.equal(result, undefined)
  f.emit(session, 'turn/end', { reason: { kind: 'completed' } })
  await flush()
  assert.equal(result, true)
})

test('disposal releases pending waits as skipped', async () => {
  const f = fixture()
  const session = { id: 's-5', snapshotEvents: () => [] }
  f.sessions.set('s-5', session)
  const gate = createTitleTurnGate(f.ctx, logger)
  assert.ok(gate)
  f.emit(session, 'turn/start')
  const pending = gate.wait('s-5')
  gate.dispose()
  assert.equal(await pending, false)
  assert.equal(await gate.wait('s-5'), false)
})

test('a disposed session releases its waiters and frees its state', async () => {
  const f = fixture()
  const session = { id: 's-6', snapshotEvents: () => [] }
  f.sessions.set('s-6', session)
  const gate = createTitleTurnGate(f.ctx, logger)
  assert.ok(gate)
  f.emit(session, 'turn/start')
  const pending = gate.wait('s-6')
  f.disposed(session)
  assert.equal(await pending, false)
})

test('a host without session events keeps titles untouched', () => {
  assert.equal(createTitleTurnGate({ get() {} }, logger), undefined)
})
