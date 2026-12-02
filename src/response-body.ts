/** Own one response reader through EOF, explicit cancellation, or early exit. */
export function openResponseBody(body: ReadableStream<Uint8Array>, signal: AbortSignal) {
  const reader = body.getReader()
  let ended = false
  let cancelled = false
  const cancel = () => {
    if (ended || cancelled) return
    cancelled = true
    // Cancellation wakes pending reads even when transport cleanup takes longer.
    void reader.cancel(signal.reason).catch(() => {})
  }
  signal.addEventListener('abort', cancel, { once: true })
  return {
    async read() {
      signal.throwIfAborted()
      const result = await reader.read()
      signal.throwIfAborted()
      if (result.done) ended = true
      return result
    },
    release() {
      signal.removeEventListener('abort', cancel)
      cancel()
      reader.releaseLock()
    },
  }
}
