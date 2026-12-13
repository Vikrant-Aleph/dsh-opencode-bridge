/**
 * Module hook that makes the optional PTC executor peer unresolvable.
 *
 * DSH 0.2.3-alpha.3 replaced `@deepseek-ai/dsh-tool-executor-ptc` with
 * `@deepseek-ai/dsh-tool-registry-ptc`, so hosts from that version on do not ship it. The
 * bridge must still load there; this hook simulates that host without needing a second
 * installation. Resolution of every other specifier is unchanged.
 */
export async function resolve(specifier, context, nextResolve) {
  if (specifier === '@deepseek-ai/dsh-tool-executor-ptc') {
    const error = new Error(`Cannot find package '${specifier}' imported from ${context.parentURL}`)
    error.code = 'ERR_MODULE_NOT_FOUND'
    throw error
  }
  return nextResolve(specifier, context)
}
