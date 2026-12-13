// Run in the isolated 0.3.0-rc.1 fixture, not against the project's 0.2.x lockfile.
// Real host registries, prompt assembly, Cordis scopes and dispatch; fake model/runtime I/O.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { Context } from '@deepseek-ai/cordis'
import { createScope, scopeTarget } from '@deepseek-ai/dsh-scope'
import SystemPrompt, { renderPrompt } from '@deepseek-ai/dsh-system-prompt'
import Tools, { defineTool } from '@deepseek-ai/dsh-tools'
import { NativeToolRegistry, ToolStep } from '@deepseek-ai/dsh-tools/pipeline'
import { PtcToolRegistry } from '@deepseek-ai/dsh-tool-registry-ptc'

// Typechecking still needs the old executor's declarations; the 0.3 runtime does not ship it.
register(new URL('./helpers/block-ptc-hooks.mjs', import.meta.url))
const { OpenCodeFreeAdapter } = await import('../lib/adapter.js')
const { CODE_MODE_ANCHOR_NAMES, createCodeMode } = await import('../lib/code-mode.js')

const bridge = 'opencode-bridge'
const other = 'other-provider'

test('0.3 host activates only its admitted Agent, pins the step and preserves nested guards', { timeout: 5_000 }, async t => {
  const root = new Context()
  function provide(name, value) {
    root.provide(name)
    root.set(name, value)
  }
  const agents = []
  const effects = []
  const modelSelections = new WeakMap()
  const observed = []
  let run
  provide('sessionProjections', { async register() { return { stateOf: () => undefined } } })
  provide('agents', { list: () => agents })
  provide('workingDirectory', { ensure: async () => process.cwd() })
  provide('ptcRuntime', {
    language: 'typescript', programFormat: 'function-body', retainsState: false,
    release: async () => {}, resolve: input => ({ ...input, timeoutMs: null }),
    async run(input) {
      observed.push(input)
      // Run a fixture callback, never an arbitrary program or a real service.
      const text = await run(input.bindings[0].functions)
      return { output: [{ type: 'text', text }], outputTruncated: false }
    },
  })
  async function activate(plugin, config) {
    const fiber = root.plugin(plugin, config)
    effects.push(() => fiber.dispose())
    await fiber.await()
    return fiber
  }
  t.after(async () => {
    for (const dispose of effects.reverse()) await dispose()
  })
  await activate(SystemPrompt, {})
  await activate(Tools, {})
  const host = (await activate({ inject: ['tools', 'systemPrompt', 'ptcRuntime', 'workingDirectory', 'agents'], apply(ctx) {
    return ctx.tools.setRoot(new NativeToolRegistry())
  } })).ctx

  function makeAgent(id, provider, parent) {
    const agent = {
      id, session: { id, append() {}, firstLiveSeq: 0 },
      model: { current: () => modelSelections.get(agent) },
    }
    modelSelections.set(agent, { provider })
    const scope = createScope(host, agent, { parent })
    agent.ctx = scope.ctx
    effects.push(scope.dispose)
    agents.push(agent)
    return agent
  }
  const a = makeAgent('a', bridge)
  const b = makeAgent('b', other, a)
  const ptcAgent = makeAgent('ptc', bridge)
  const ptcRoot = new PtcToolRegistry(ptcAgent.ctx, { name: 'run_code' })
  ptcAgent.ctx.tools.setRoot(ptcRoot)

  const tool = (name, value) => defineTool({ name, description: `${name} fixture`, parameters: {}, output: {
    schema: { type: 'string' }, render: (_args, text) => [{ type: 'text', text }],
  }, async execute() { return value } })
  a.ctx.tools.register(tool('allowed', 'from-a'))
  const removeReplaceable = a.ctx.tools.register(tool('replaceable', 'stale'))
  let guardedRuns = 0
  a.ctx.tools.register({ ...tool('guarded', 'unexpected'), async execute() { guardedRuns++; return 'bad' } })
  a.ctx.tools.guard(exec => exec.name === 'guarded' ? 'fixture deny' : undefined)
  a.ctx.tools.register(tool('skill', 'native only'))
  a.ctx.tools.register(tool('subagent', 'native only'))
  a.ctx.tools.register({ ...tool('deferred', 'hidden'), deferLoading: true })
  b.ctx.tools.register(tool('only_b', 'from-b'))

  let handle
  const plugin = await activate({ inject: ['tools', 'systemPrompt', 'ptcRuntime'], apply(ctx) {
    handle = createCodeMode(ctx, { providers: [bridge] })
    return () => handle?.dispose()
  } })
  assert.ok(handle, 'expected the actual 0.3 registry path without a legacy executor')

  function capture(agent) { return ToolStep.capture(host.tools, agent) }
  const names = step => step.declarations.map(tool => tool.name)
  const assemble = (agent, toolStep) => host.systemPrompt.assemble({
    scope: agent, toolStep, modelSelection: agent.model.current(),
  })
  const aStep = capture(a)
  assert.ok(names(aStep).includes('execute'), 'a previously existing Agent gets execute on its first request')
  assert.ok(!names(capture(b)).includes('execute'), 'other-provider child does not inherit execute')
  assert.deepEqual(names(capture(ptcAgent)), ['run_code'], 'existing PTC root is not replaced')
  assert.ok(!ptcRoot.bindings(ptcAgent).some(tool => tool.name === 'execute'))

  function switchTo(agent, provider) {
    const selection = { provider }
    modelSelections.set(agent, selection)
    host.emit(scopeTarget(host, agent), 'session/event', agent.session, { type: 'model/selection', data: selection })
  }

  const draft = await assemble(a, aStep)
  const sdk = draft.sections.find(section => section.name === 'opencode-bridge:code-mode')?.text
  assert.match(sdk, /allowed/)
  assert.doesNotMatch(sdk, /only_b|native only|deferred/)
  assert.ok(!(await assemble(b, capture(b))).sections.some(s => s.name === 'opencode-bridge:code-mode' && s.text))
  // Same inherited native tools and session input, but enter the provider via a committed model selection.
  const switched = makeAgent('switched', other, a)
  await host.serial(scopeTarget(host, switched), 'agent/created', { agent: switched })
  assert.ok(!names(capture(switched)).includes('execute'))
  switchTo(switched, bridge)
  const switchedDraft = await assemble(switched, capture(switched))
  assert.deepEqual(switchedDraft.tools, draft.tools)
  assert.equal(renderPrompt(switchedDraft), renderPrompt(draft))

  const auth = { signal: new AbortController().signal }
  let nextCall = 0
  async function execute(agent, toolStep, args = { code: 'synthetic fixture', description: 'Run harmless fixture' }) {
    const batch = await host.tools.execute({
      agent, toolStep, ...auth, calls: [{ type: 'tool-call', id: `fixture-${++nextCall}`, name: 'execute', arguments: JSON.stringify(args) }],
    })
    return batch.results[0].result
  }

  assert.equal((await execute()).isError, true, 'global catalogue entry is not executable without an Agent and step')
  assert.equal((await execute(a, capture(a))).isError, true, 'an unprepared step does not acquire bindings on demand')
  assert.equal((await execute(a, aStep, { code: 'fixture', description: 'fixture', sandbox_permissions: 'danger-full-access' })).isError, true)
  const entry = host.tools.get('execute', a)
  const args = { code: 'fixture', description: 'fixture' }
  await assert.rejects(entry.execute(args, { ...auth, agent: b, toolStep: aStep }), /admitted OpenCode Bridge/)
  await assert.rejects(entry.execute(args, { ...auth, agent: a, toolStep: aStep, parent: {} }), /admitted OpenCode Bridge/)
  assert.equal(observed.length, 0, 'rejected calls did not reach the runtime')

  removeReplaceable()
  a.ctx.tools.register(tool('replaceable', 'replacement'))
  a.ctx.tools.register(tool('late', 'new'))
  run = async (bindings) => {
    assert.deepEqual(Object.keys(bindings).sort(), ['allowed', 'guarded', 'replaceable'])
    await assert.rejects(bindings.replaceable({}), /replaceable/)
    await assert.rejects(bindings.guarded({}), /fixture deny/)
    return await bindings.allowed({})
  }
  const data = await execute(a, aStep)
  assert.equal(data.isError, false, JSON.stringify(data.error))
  assert.deepEqual(data.value.logs, ['from-a'])
  assert.equal(guardedRuns, 0, 'the nested guard ran before its body')

  let body, endpoint, headers
  const adapter = new OpenCodeFreeAdapter({ list: async () => [] }, {
    providerRoute: bridge, requestTimeoutMs: 1000, codeMode: () => handle,
    recipe: { baseUrl: 'https://example.invalid/v1', apiKey: 'fixture', userAgent: 'fixture', client: 'cli', project: 'global', extraHeaders: {} },
  })
  const emitted = [
    { choices: [{ delta: { tool_calls: [{ index: 0, id: 'fixture-wire', function: { name: 'execute', arguments: '{"code":"fixture","description":"fixture"}' } }] }, finish_reason: 'tool_calls' }] },
  ]
  adapter.setTransport(async (url, init) => {
    endpoint = String(url)
    headers = Object.fromEntries(new Headers(init.headers))
    body = JSON.parse(init.body)
    return new Response(emitted.map(event => `data: ${JSON.stringify(event)}\n\n`).join('') + 'data: [DONE]\n\n')
  })
  const chunks = []
  const system = text => ({ role: 'system', content: [{ type: 'text', text }] })
  for await (const chunk of adapter.stream({ provider: bridge, model: 'fixture', sessionId: a.id, tools: draft.tools, messages: [system(renderPrompt(draft))] })) chunks.push(chunk)
  assert.equal(chunks.at(-1).reason.kind, 'tool-calls')
  assert.deepEqual(body.tools.map(tool => tool.function.name), [...CODE_MODE_ANCHOR_NAMES, 'execute', 'skill', 'subagent'])
  assert.deepEqual(Object.keys(body.tools.find(tool => tool.function.name === 'execute').function.parameters.properties).sort(), ['code', 'description'])
  assert.equal(body.messages[0].content.split('Use `inspect(...values)`').length, 2, 'host SDK appears exactly once')
  const preselectedBody = body
  const preselectedEndpoint = endpoint
  const preselectedHeaders = headers
  for await (const _ of adapter.stream({ provider: bridge, model: 'fixture', sessionId: switched.id, tools: switchedDraft.tools, messages: [system(renderPrompt(switchedDraft))] })) {}
  assert.equal(endpoint, preselectedEndpoint)
  assert.deepEqual(body, preselectedBody, 'the first wire body is independent of how the bridge model was selected')
  const generatedHeaders = new Set(['x-opencode-session', 'x-opencode-session-id', 'x-session-affinity', 'x-session-id', 'b3', 'traceparent'])
  assert.notEqual(headers['x-opencode-session-id'], preselectedHeaders['x-opencode-session-id'])
  for (const sent of [headers, preselectedHeaders]) {
    assert.match(sent.traceparent, /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/)
    assert.match(sent.b3, /^[0-9a-f]{32}-[0-9a-f]{16}-1-[0-9a-f]{16}$/)
  }
  const stableHeaders = all => Object.fromEntries(Object.entries(all).filter(([key]) => !generatedHeaders.has(key)))
  assert.deepEqual(stableHeaders(headers), stableHeaders(preselectedHeaders))
  const foreignTools = draft.tools.map(tool => tool.name === 'execute' ? { ...tool, description: 'Unrelated execute' } : tool)
  for await (const _ of adapter.stream({ provider: bridge, model: 'fixture', tools: foreignTools, messages: [] })) {}
  assert.ok(body.tools.some(tool => tool.function.name === 'allowed'), 'a same-name foreign tool does not select Code Mode')
  const override = a.ctx.systemPrompt.section({ name: 'fixture-complete', order: 0, complete: true, text: 'Complete fixture prompt.' })
  const overridden = await assemble(a, capture(a))
  assert.ok(overridden.tools.some(tool => tool.name === 'execute'))
  assert.deepEqual(overridden.sections.map(section => section.name), ['fixture-complete'])
  const fallback = []
  for await (const chunk of adapter.stream({ provider: bridge, model: 'fixture', tools: overridden.tools, messages: [system('Complete fixture prompt.')] })) fallback.push(chunk)
  assert.ok(!body.tools.some(tool => tool.function.name === 'execute'), 'do not advertise the bridge transport with no SDK')
  assert.ok(body.tools.some(tool => tool.function.name === 'allowed'), 'the host-admitted native tools remain direct')
  assert.ok(!fallback.some(chunk => chunk.type === 'block-end' && chunk.block.type === 'tool-call'), 'drop unsolicited execute in the fallback')
  await override()

  const entered = Promise.withResolvers()
  const resume = Promise.withResolvers()
  run = async (bindings) => {
    entered.resolve()
    await resume.promise
    await assert.rejects(bindings.allowed({}), /allowed/)
    return 'withdrawn'
  }
  const inFlight = execute(a, aStep)
  await Promise.race([entered.promise, inFlight.then(() => { throw new Error('program did not start') })])
  switchTo(a, other)
  resume.resolve()
  assert.deepEqual((await inFlight).value?.logs, ['withdrawn'], 'provider change withdraws even not-yet-started nested calls')
  assert.ok(!names(capture(a)).includes('execute'))
  assert.equal((await execute(a, aStep)).isError, true, 'old captured step cannot execute after withdrawal')
  assert.ok(!names(capture(b)).includes('execute'))
  switchTo(b, bridge)
  assert.ok(names(capture(b)).includes('execute'))
  assert.ok(!names(capture(a)).includes('execute'))
  const created = makeAgent('created', bridge)
  created.ctx.tools.register(tool('only_created', 'from-created'))
  await host.serial(scopeTarget(host, created), 'agent/created', { agent: created })
  assert.ok(names(capture(created)).includes('execute'), 'a later Agent also gets execute on its first step')
  const bStep = capture(b)
  const createdStep = capture(created)
  await Promise.all([assemble(b, bStep), assemble(created, createdStep)])
  const bothEntered = Promise.withResolvers()
  let enteredCount = 0
  run = async (bindings) => {
    if (++enteredCount === 2) bothEntered.resolve()
    await bothEntered.promise
    assert.notEqual('only_b' in bindings, 'only_created' in bindings)
    return 'only_b' in bindings ? bindings.only_b({}) : bindings.only_created({})
  }
  const [bResult, createdResult] = await Promise.all([execute(b, bStep), execute(created, createdStep)])
  assert.deepEqual([bResult.value?.logs, createdResult.value?.logs], [['from-b'], ['from-created']])
  const lift = b.ctx.tools.restrict({ deny: ['execute'] })
  assert.ok(!names(capture(b)).includes('execute'), 'Agent restrictions still apply to the transport')
  assert.equal((await execute(b, bStep)).isError, true)
  await lift()
  class FaultyLookupRoot extends NativeToolRegistry {
    get(name, scope) {
      if (name === 'run_code') throw new Error('fixture root lookup failed')
      return super.get(name, scope)
    }
  }
  const removeFaulty = b.ctx.tools.setRoot(new FaultyLookupRoot())
  assert.ok(!names(capture(b)).includes('execute'), 'a faulty foreign lookup does not veto root installation')
  assert.ok(names(capture(created)).includes('execute'), 'the lookup failure does not disable another Agent')
  await removeFaulty()
  const replacementRoot = new PtcToolRegistry(b.ctx, { name: 'run_code' })
  b.ctx.tools.setRoot(replacementRoot)
  assert.ok(!replacementRoot.bindings(b).some(tool => tool.name === 'execute'), 'root changes do not expose execute inside PTC')
  agents.splice(agents.indexOf(created), 1)
  host.emit(scopeTarget(host, created), 'agent/disposed', { agent: created })
  assert.ok(!names(capture(created)).includes('execute'))
  switchTo(a, bridge)
  assert.ok(names(capture(a)).includes('execute'))
  await plugin.dispose()
  assert.ok(!names(capture(a)).includes('execute'))
  assert.ok(!names(capture(b)).includes('execute'))
  assert.ok(!names(capture(created)).includes('execute'))
})
