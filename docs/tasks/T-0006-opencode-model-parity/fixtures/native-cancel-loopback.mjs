import { once } from 'node:events'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

// Supply the ESM entrypoint of an already installed package. Network is loopback only.
const entry = process.argv[2]
if (!entry) throw new Error('Pass the wreq-js ESM entrypoint')
const { fetch: nativeFetch, createTransport } = await import(pathToFileURL(resolve(entry)).href)
const windowMs = 1500

for (const mode of ['node', 'native-standalone', 'native-pooled', 'native-read-timeout', 'native-close-private-pool']) {
  const server = createServer()
  const received = once(server, 'request', { signal: AbortSignal.timeout(5000) })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  let transport
  try {
    if (mode.startsWith('native') && mode !== 'native-standalone') {
      transport = await createTransport(mode === 'native-read-timeout' ? { readTimeout: 250 } : {})
    }
    const controller = new AbortController()
    const url = `http://127.0.0.1:${server.address().port}/fixture`
    const pending = mode === 'node' ? fetch(url, { signal: controller.signal }) : nativeFetch(url, {
      signal: controller.signal, ...(transport ? { transport } : {}), timeout: 4000,
    })
    void pending.catch(() => {})
    const [, response] = await received
    const closed = once(response, 'close')
    response.writeHead(200, { 'Content-Type': 'text/event-stream' })
    response.write('data: fixture\n\n')
    const reply = await pending
    const reader = reply.body.getReader()
    const initial = await reader.read()
    if (initial.done || !initial.value?.length) throw new Error('Missing pre-cancel payload')
    const inFlight = reader.read().catch(error => ({ error: error.name }))
    const cancellation = reader.cancel().then(() => 'returned', () => 'rejected')
    controller.abort()
    if (mode === 'native-close-private-pool') await transport.close()
    const jsSettled = await Promise.race([Promise.all([inFlight, cancellation]).then(() => true), delay(windowMs, false)])
    const socketClosedInWindow = await Promise.race([closed.then(() => true), delay(windowMs, false)])
    console.log(JSON.stringify({ mode, jsSettled, socketClosedInWindow }))
    if (jsSettled) reader.releaseLock()
  } finally {
    server.closeAllConnections()
    await new Promise(done => server.close(done))
    if (transport && !transport.closed) await transport.close()
  }
}
