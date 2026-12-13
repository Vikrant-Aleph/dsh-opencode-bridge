/**
 * Import the built plugin while the optional PTC executor is unresolvable, then exercise
 * Code Mode creation. Prints one JSON line so the parent test asserts on behavior, not on
 * console formatting. Exits non-zero only for an unexpected process-level failure.
 */
import { register } from 'node:module'
import { pathToFileURL } from 'node:url'

register(new URL('./block-ptc-hooks.mjs', import.meta.url))

const [indexPath, codeModePath] = process.argv.slice(2)
const result = { imported: false, exportCount: 0, handle: 'unset', warnings: [] }

try {
  const plugin = await import(pathToFileURL(indexPath).href)
  result.imported = true
  result.exportCount = Object.keys(plugin).length
} catch (error) {
  result.error = `${error.code ?? 'ERR'}: ${String(error.message).split('\n')[0]}`
}

if (result.imported) {
  const codeMode = await import(pathToFileURL(codeModePath).href)
  const logger = {
    debug() {},
    info() {},
    warn(scope, message, data) { result.warnings.push({ scope, message, data }) },
    error() {},
  }
  const ctx = { get: () => ({ language: 'typescript', programFormat: 'function-body' }) }
  const handle = codeMode.createCodeMode(ctx, { providers: ['opencode-bridge'], logger })
  result.handle = handle === undefined ? 'undefined' : 'present'
}

console.log(JSON.stringify(result))
