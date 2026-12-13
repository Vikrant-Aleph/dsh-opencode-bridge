import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { CODE_MODE_TOOL_NAME, createCodeMode } from '../lib/code-mode.js'

/**
 * DSH 0.2.3-alpha.3 replaced `@deepseek-ai/dsh-tool-executor-ptc` with
 * `@deepseek-ai/dsh-tool-registry-ptc` and stopped shipping the old package. The bridge
 * declares it as an optional peer, so nothing fails at install time; before the fix a
 * top-level static import failed module evaluation and the host reported the whole plugin
 * as not loaded. These tests pin the observable contract: a missing optional executor
 * turns Code Mode off, it never breaks the plugin.
 */

const root = fileURLToPath(new URL('..', import.meta.url))
const driver = fileURLToPath(new URL('./helpers/import-without-ptc.mjs', import.meta.url))
const indexPath = fileURLToPath(new URL('../lib/index.js', import.meta.url))
const codeModePath = fileURLToPath(new URL('../lib/code-mode.js', import.meta.url))

test('the plugin loads when the host does not ship the optional PTC executor', () => {
  const child = spawnSync(process.execPath, [driver, indexPath, codeModePath], { cwd: root, encoding: 'utf8' })
  assert.equal(child.status, 0, `child failed: ${child.stderr}`)
  const out = JSON.parse(child.stdout.trim().split('\n').at(-1))
  assert.equal(out.imported, true, `plugin import must survive a missing optional executor: ${out.error}`)
  assert.ok(out.exportCount > 0, 'the plugin entry must still expose its exports')
  assert.equal(out.handle, 'undefined', 'Code Mode must degrade instead of registering a broken transport')
  assert.equal(out.warnings.length, 1, 'the degradation must be logged once')
  assert.equal(out.warnings[0].scope, 'code-mode')
  assert.match(String(out.warnings[0].data?.reason), /ERR_MODULE_NOT_FOUND/)
})

test('the executor still enables Code Mode when the host ships it', () => {
  const registered = []
  const ctx = {
    get: name => name === 'ptcRuntime' ? { language: 'typescript', programFormat: 'function-body' } : undefined,
    on: () => () => {},
    effect: () => () => {},
    tools: { get: () => undefined, register: (tool, options) => { registered.push({ tool, options }); return () => {} } },
    systemPrompt: { getSectionOrder: () => 100 },
  }
  const handle = createCodeMode(ctx, { providers: ['opencode-bridge'] })
  assert.ok(handle, 'a host with the PTC executor must keep Code Mode')
  assert.equal(registered.length, 1)
  assert.equal(registered[0].tool.name, CODE_MODE_TOOL_NAME)
  assert.equal(registered[0].options.when({ modelSelection: { provider: 'opencode-bridge' } }), true)
  assert.equal(registered[0].options.when({ modelSelection: { provider: 'another-provider' } }), false)
})
