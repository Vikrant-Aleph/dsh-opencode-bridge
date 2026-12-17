// Regression tests for the settings log-level selector. The browser module runs
// against the real PluginLogger + LogService through the same fetch routes the
// host exposes, so the assertions are about what the logger records, not about
// which helper a component happens to call.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'
import { PluginLogger } from '../lib/logger.js'
import { LogService, registerLogAccess } from '../lib/log-service.js'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const LEVEL_RPC = 'opencode-bridge-logs/level'

const en = (key) => ({
  refresh: 'Refresh',
  loading: 'Loading…',
  unavailable: 'Log service unreachable.',
  levelFailed: 'Could not change the log level.',
}[key] ?? key)

function walk(node, out = []) {
  if (node == null || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const item of node) walk(item, out)
    return out
  }
  out.push(node)
  for (const child of node.children ?? []) walk(child, out)
  return out
}

function sameDeps(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, index) => Object.is(value, b[index]))
}

/** Minimal stateful hooks runtime for the function components in client.js. */
function createHooks() {
  const fibers = new Set()
  let current = null
  let rendering = false
  let dirty = false

  function requireCurrent(name) {
    if (!current) throw new Error(`${name} called outside a component render`)
    return current
  }

  function schedule(fiber) {
    if (!fiber.mounted) return
    fiber.dirty = true
    dirty = true
    if (!rendering) flush()
  }

  function renderFiber(fiber) {
    const wasRendering = rendering
    rendering = true
    current = fiber
    fiber.index = 0
    try {
      fiber.tree = fiber.component(fiber.props)
      current = null
      const effects = fiber.pendingEffects
      fiber.pendingEffects = []
      for (const slot of effects) {
        if (typeof slot.cleanup === 'function') slot.cleanup()
        const cleanup = slot.fn()
        slot.cleanup = typeof cleanup === 'function' ? cleanup : undefined
      }
    } finally {
      current = null
      rendering = wasRendering
    }
  }

  function flush() {
    if (rendering) return
    let rounds = 0
    while (dirty) {
      if (++rounds > 100) throw new Error('component did not settle')
      dirty = false
      for (const fiber of [...fibers]) {
        if (!fiber.dirty) continue
        fiber.dirty = false
        renderFiber(fiber)
      }
    }
  }

  const React = {
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children: children.flat(Infinity) }
    },
    useState(initial) {
      const fiber = requireCurrent('useState')
      const index = fiber.index++
      let slot = fiber.slots[index]
      if (!slot) {
        slot = { value: typeof initial === 'function' ? initial() : initial }
        slot.set = (next) => {
          if (!fiber.mounted) return
          const value = typeof next === 'function' ? next(slot.value) : next
          if (Object.is(value, slot.value)) return
          slot.value = value
          schedule(fiber)
        }
        fiber.slots[index] = slot
      }
      return [slot.value, slot.set]
    },
    useRef(initial) {
      const fiber = requireCurrent('useRef')
      const index = fiber.index++
      if (!fiber.slots[index]) fiber.slots[index] = { current: initial }
      return fiber.slots[index]
    },
    useCallback(fn, deps) {
      const fiber = requireCurrent('useCallback')
      const index = fiber.index++
      let slot = fiber.slots[index]
      if (!slot) {
        slot = { fn, deps }
        fiber.slots[index] = slot
      } else if (deps === undefined || !sameDeps(slot.deps, deps)) {
        slot.fn = fn
        slot.deps = deps
      }
      return slot.fn
    },
    useEffect(fn, deps) {
      const fiber = requireCurrent('useEffect')
      const index = fiber.index++
      let slot = fiber.slots[index]
      const run = !slot || deps === undefined || !sameDeps(slot.deps, deps)
      if (!slot) {
        slot = { deps, fn, cleanup: undefined }
        fiber.slots[index] = slot
      } else if (run) {
        slot.deps = deps
        slot.fn = fn
      }
      if (run) fiber.pendingEffects.push(slot)
    },
  }

  function mount(component, props) {
    const fiber = { component, props, slots: [], index: 0, pendingEffects: [], tree: null, dirty: true, mounted: true }
    fibers.add(fiber)
    dirty = true
    flush()
    return {
      get tree() { return fiber.tree },
      unmount() {
        if (!fiber.mounted) return
        fiber.mounted = false
        fibers.delete(fiber)
        for (const slot of fiber.slots) if (slot && typeof slot.cleanup === 'function') slot.cleanup()
      },
    }
  }
  return { React, mount }
}

function loadClientModule(React) {
  let captured = null
  const errors = []
  const sandbox = {
    window: { __ModuleLoader__: { load(spec) { captured = spec } } },
    document: {
      createElement: () => ({ style: {}, textContent: '', select() {}, parentNode: null }),
      head: { appendChild() {}, removeChild() {} },
      body: { appendChild() {}, removeChild() {} },
      execCommand: () => true,
    },
    navigator: {},
    console: { log() {}, error: (...args) => errors.push(args.map(String).join(' ')) },
  }
  sandbox.globalThis = sandbox
  vm.createContext(sandbox)
  vm.runInContext(source, sandbox, { filename: 'client.js' })
  assert.ok(captured, '__ModuleLoader__.load must be called')
  assert.equal(captured.id, 'dsh-opencode-bridge')
  const mod = captured.factory((name) => {
    assert.equal(name, 'react')
    return React
  })
  return { mod, errors }
}

function mountLogPanel(rpc, t = en) {
  const hooks = createHooks()
  const { mod, errors } = loadClientModule(hooks.React)
  let registration = null
  mod.apply({
    effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
    on: () => () => {},
    get: (name) => (name === 'connection' ? { rpc } : undefined),
    locale: { register: () => () => {}, bind: () => (key) => key },
    slots: {
      inject: (_key, cb) => { cb(); return () => {} },
      register: (opts, component) => { registration = { opts, component }; return () => {} },
    },
  })
  assert.ok(registration, 'the settings section is registered')
  const page = hooks.mount(registration.component, { ...registration.opts.inject(), t })
  const entry = walk(page.tree).find((node) => typeof node.type === 'function' && node.type.name === 'LogPanel')
  assert.ok(entry, 'the logs tab mounts LogPanel')
  const panel = hooks.mount(entry.type, { ...entry.props, t })
  const nodes = () => walk(panel.tree)
  return {
    errors,
    nodes,
    select: () => nodes().find((node) => node.type === 'select' && node.props.id === 'ocf-log-level'),
    alerts: () => nodes().filter((node) => node.type === 'p' && node.props.role === 'alert').map((node) => node.children.join('')),
    buttons: () => nodes().filter((node) => node.type === 'button'),
    lines() {
      const pre = nodes().find((node) => node.type === 'pre')
      if (!pre) return []
      return pre.children.filter((child) => child && typeof child === 'object').map((child) => child.children.join('').replace(/\r?\n$/, ''))
    },
    unmount() { panel.unmount(); page.unmount() },
  }
}

function startHarness(level) {
  const dir = mkdtempSync(join(tmpdir(), 'ocf-log-level-'))
  const logger = new PluginLogger({ level, dir, maxBytes: 64 * 1024, maxFiles: 2 })
  const service = new LogService(logger)
  const routes = []
  const ctx = {
    inject: (_deps, cb) => cb({ connection: { fetch: { register(route) { routes.push(route); return () => {} } } } }),
    get: () => undefined,
  }
  registerLogAccess(ctx, service)
  const calls = []
  const rpc = {
    async call(channel, method, payload) {
      calls.push({ channel, method, payload })
      const path = `${channel}/${method}`
      const route = routes.find((entry) => entry.path === path)
      assert.ok(route, `route ${path} is registered`)
      const rpcId = `r${calls.length}`
      const response = await route.fetch(new Request(`http://host${path}`, {
        method: 'POST',
        body: JSON.stringify({ rpcId, method, payload }),
      }))
      assert.equal(response.status, 200)
      const envelope = await response.json()
      assert.equal(envelope.type, 'server-response')
      assert.equal(envelope.rpcId, rpcId)
      return envelope.result
    },
  }
  return { dir, logger, service, routes, calls, rpc, close: () => rmSync(dir, { recursive: true, force: true }) }
}

async function settle() {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setImmediate(resolve))
}

test('choosing Debug in the log panel raises the runtime level and debug entries are recorded', async () => {
  const h = startHarness('warn')
  try {
    h.logger.warn('test', 'warn before change')
    h.logger.debug('test', 'debug before change')
    const view = mountLogPanel(h.rpc)
    await settle()
    assert.equal(view.select().props.value, 'warn')
    assert.ok(view.lines().some((line) => line.includes('warn before change')))

    view.select().props.onChange({ target: { value: 'debug' } })
    await settle()

    assert.equal(h.logger.getLevel(), 'debug', 'the runtime logger uses the selected level')
    const levelCalls = h.calls.filter((call) => call.method === LEVEL_RPC)
    assert.equal(levelCalls.length, 1)
    assert.equal(levelCalls[0].payload.level, 'debug')
    assert.equal(view.select().props.value, 'debug')

    h.logger.debug('http', 'debug after change: request summary')
    const refresh = view.buttons().find((button) => button.children.join('') === 'Refresh')
    assert.ok(refresh)
    refresh.props.onClick()
    await settle()
    assert.ok(view.lines().some((line) => line.includes('debug after change: request summary')))
    assert.ok(readFileSync(join(h.dir, 'dsh-opencode-bridge.log'), 'utf8').includes('debug after change: request summary'))
    assert.equal(view.errors.length, 0)
    view.unmount()
  } finally { h.close() }
})

test('the selector starts at the level the host reports and offers off', async () => {
  for (const initial of ['info', 'off']) {
    const h = startHarness(initial)
    try {
      if (initial === 'info') h.logger.info('test', 'info before mount')
      const view = mountLogPanel(h.rpc)
      await settle()
      assert.equal(view.select().props.value, initial, `selector reflects the configured ${initial} level`)
      assert.ok(view.select().children.some((node) => node.props.value === 'off'))
      if (initial === 'info') assert.ok(view.lines().some((line) => line.includes('info before mount')))
      assert.equal(view.errors.length, 0)
      view.unmount()
    } finally { h.close() }
  }
})

test('a rejected or failed level change keeps the previous level and reports the error', async () => {
  const h = startHarness('warn')
  try {
    h.logger.warn('test', 'baseline warn')
    const view = mountLogPanel(h.rpc)
    await settle()
    const original = h.rpc.call
    h.rpc.call = async (channel, method, payload) => (method === LEVEL_RPC
      ? { ok: false, error: { code: 'denied', message: 'level change denied' } }
      : original(channel, method, payload))

    view.select().props.onChange({ target: { value: 'debug' } })
    await settle()
    assert.equal(h.logger.getLevel(), 'warn')
    assert.equal(view.select().props.value, 'warn')
    assert.ok(view.alerts().some((text) => text.includes('level change denied')))

    h.rpc.call = async (channel, method, payload) => {
      if (method === LEVEL_RPC) throw new Error('network down')
      return original(channel, method, payload)
    }
    view.select().props.onChange({ target: { value: 'debug' } })
    await settle()
    assert.equal(h.logger.getLevel(), 'warn')
    assert.equal(view.select().props.value, 'warn')
    assert.ok(view.alerts().some((text) => text.includes('network down')))

    h.rpc.call = async (channel, method, payload) => (method === LEVEL_RPC
      ? { ok: true, value: { level: 'bogus' } }
      : original(channel, method, payload))
    view.select().props.onChange({ target: { value: 'debug' } })
    await settle()
    assert.equal(h.logger.getLevel(), 'warn')
    assert.equal(view.select().props.value, 'warn')
    assert.ok(view.alerts().some((text) => text.includes('Could not change the log level')))

    h.rpc.call = original
    view.select().props.onChange({ target: { value: 'error' } })
    await settle()
    assert.equal(h.logger.getLevel(), 'error', 'a later valid change still works')
    assert.equal(view.select().props.value, 'error')
    assert.deepEqual(view.alerts(), [])
    assert.equal(view.errors.length, 0)
    view.unmount()
  } finally { h.close() }
})

test('Refresh follows a level changed by another caller of the same service', async () => {
  const h = startHarness('warn')
  try {
    const view = mountLogPanel(h.rpc)
    await settle()
    assert.equal(view.select().props.value, 'warn')

    h.service.setLevel('debug')
    h.logger.debug('http', 'external debug entry')
    const refresh = view.buttons().find((button) => button.children.join('') === 'Refresh')
    refresh.props.onClick()
    await settle()
    assert.equal(view.select().props.value, 'debug')
    assert.ok(view.lines().some((line) => line.includes('external debug entry')))
    assert.equal(h.logger.getLevel(), 'debug', 'a read-only refresh never overwrites the host level')
    view.unmount()
  } finally { h.close() }
})

test('selecting off stops recording and keeps the selector on off', async () => {
  const h = startHarness('debug')
  try {
    const view = mountLogPanel(h.rpc)
    await settle()
    assert.equal(view.select().props.value, 'debug')
    h.logger.debug('test', 'debug before off')

    view.select().props.onChange({ target: { value: 'off' } })
    await settle()
    assert.equal(h.logger.getLevel(), 'off')
    assert.equal(view.select().props.value, 'off')
    const before = h.logger.read({ level: 'debug' }).lines.length
    h.logger.error('test', 'error while off')
    h.logger.debug('test', 'debug while off')
    assert.equal(h.logger.read({ level: 'debug' }).lines.length, before, 'nothing new is written while off')
    assert.equal(view.errors.length, 0)
    view.unmount()
  } finally { h.close() }
})
