import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { BUN_CIPHER_LIST, BUN_TLS_EMULATION, bunTransportAvailable, createBunFetch } from '../lib/bun-transport.js'
import { OpenCodeFreeAdapter } from '../lib/adapter.js'
import { ProxyPool } from '../lib/proxy-pool.js'

/**
 * Offline checks of the Bun-shaped transport configuration. These assert the
 * shape only; the live wire capture lives in research/.
 */
test('the cipher list is the captured official suite set, in capture order', () => {
  const names = BUN_CIPHER_LIST.split(':')
  assert.equal(names.length, 17)
  assert.equal(names[0], 'TLS_AES_128_GCM_SHA256')
  assert.equal(names[2], 'TLS_CHACHA20_POLY1305_SHA256')
  // Legacy suites that the capture includes but a default Node client would not.
  assert.ok(names.includes('ECDHE-ECDSA-AES128-SHA'))
  assert.ok(names.includes('AES256-SHA'))
})

test('the extension order is the captured one', () => {
  assert.deepEqual(BUN_TLS_EMULATION.tlsOptions.extensionPermutation, [
    0x0017, 0xff01, 0x000a, 0x000b, 0x0023, 0x0010,
    0x0005, 0x000d, 0x0012, 0x0033, 0x002d, 0x002b,
  ])
})

test('the handshake offers HTTP/1.1 only, matching the official client', () => {
  // The official ClientHello advertises exactly ['http/1.1']; offering h2 would
  // change the transcript after the handshake.
  assert.deepEqual(BUN_TLS_EMULATION.tlsOptions.alpnProtocols, ['HTTP1'])
  assert.deepEqual(BUN_TLS_EMULATION.tlsOptions.alpsProtocols, [])
})

test('Chrome-only handshake features are disabled', () => {
  assert.equal(BUN_TLS_EMULATION.tlsOptions.greaseEnabled, false)
  assert.equal(BUN_TLS_EMULATION.tlsOptions.enableEchGrease, false)
  assert.equal(BUN_TLS_EMULATION.tlsOptions.permuteExtensions, false)
  // These two produce the 0x5 and 0x12 extensions the official client sends.
  assert.equal(BUN_TLS_EMULATION.tlsOptions.enableOcspStapling, true)
  assert.equal(BUN_TLS_EMULATION.tlsOptions.enableSignedCertTimestamps, true)
})

test('availability check never throws when the native binding is missing', async () => {
  const available = await bunTransportAvailable()
  assert.equal(typeof available, 'boolean')
})

test('native fetch cancels while waiting for headers and keeps the deadline reason', { timeout: 10_000 }, async t => {
  if (!await bunTransportAvailable()) return t.skip('wreq native binding unavailable')
  const server = createServer()
  server.listen(0, '127.0.0.1')
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)) })
  await once(server, 'listening')
  const fetch = await createBunFetch({ timeoutMs: 4000 })
  t.after(() => fetch.close?.())
  const controller = new AbortController()
  const reached = once(server, 'request', { signal: AbortSignal.timeout(8000) })
  const pending = fetch(`http://127.0.0.1:${server.address().port}/fixture`, { signal: controller.signal })
  // Observe rejection immediately, even if the loopback request never arrives.
  void pending.catch(() => {})
  const [, response] = await reached
  const closed = once(response, 'close')
  const deadline = new DOMException('fixture deadline', 'TimeoutError')
  controller.abort(deadline)
  await assert.rejects(pending, error => error === deadline)
  await closed
})

test('native transport respects explicit redirects and retains the default', { timeout: 10_000 }, async t => {
  if (!await bunTransportAvailable()) return t.skip('wreq native binding unavailable')
  let followed = 0
  const server = createServer((request, response) => {
    if (request.url === '/start') return response.writeHead(307, { Location: '/target' }).end()
    followed++
    response.end('fixture')
  })
  server.listen(0, '127.0.0.1')
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)) })
  await once(server, 'listening')
  const fetch = await createBunFetch({ timeoutMs: 5000 })
  t.after(() => fetch.close?.())
  const baseUrl = `http://127.0.0.1:${server.address().port}`
  const manual = await fetch(`${baseUrl}/start`, { redirect: 'manual' })
  assert.equal(manual.status, 307)
  assert.equal(followed, 0)
  await manual.text()
  await assert.rejects(fetch(`${baseUrl}/start`, { redirect: 'error' }))
  assert.equal(followed, 0)
  const response = await fetch(`${baseUrl}/start`)
  assert.equal(response.url, `${baseUrl}/target`)
  assert.equal(await response.text(), 'fixture')
  assert.equal(followed, 1)
})

for (const status of [429, 500]) {
  test(`native HTTP ${status} diagnostics settle on cancellation after headers`, { timeout: 10_000 }, async t => {
    if (!await bunTransportAvailable()) return t.skip('wreq native binding unavailable')
    const server = createServer((_request, response) => {
      response.writeHead(status, { 'Content-Type': 'application/json' })
      response.write('{"error":') // Deliberately leave the error body unfinished.
    })
    server.listen(0, '127.0.0.1')
    t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)) })
    await once(server, 'listening')
    const native = await createBunFetch({ timeoutMs: 5000 })
    t.after(() => native.close?.())
    let startedReading
    const reading = new Promise(resolve => { startedReading = resolve })
    const fetchWithReadCheckpoint = async (...args) => {
      const response = await native(...args)
      const body = response.body
      const getReader = body.getReader.bind(body)
      body.getReader = (...options) => {
        const reader = getReader(...options)
        const read = reader.read.bind(reader)
        reader.read = () => { const pending = read(); startedReading(); return pending }
        return reader
      }
      return response
    }
    const controller = new AbortController()
    const adapter = new OpenCodeFreeAdapter({ list: async () => [] }, {
      providerRoute: 'opencode-bridge', requestTimeoutMs: 5000, bunFetch: fetchWithReadCheckpoint,
      recipe: { baseUrl: `http://127.0.0.1:${server.address().port}/v1`, apiKey: 'public', userAgent: 'fixture', client: 'cli', project: 'global', extraHeaders: {} },
      ...(status === 429 ? { pool: new ProxyPool(['direct']) } : {}),
    })
    const iterator = adapter.stream({ provider: 'opencode-bridge', model: 'fixture', messages: [], signal: controller.signal })
    const pending = iterator.next()
    await Promise.race([reading, pending.then(() => assert.fail('settled before the diagnostic read'))])
    controller.abort()
    assert.equal((await pending).value.reason.kind, 'aborted')
    await iterator.return()
  })
}
