import { randomUUID } from 'node:crypto'
import { closeSync, fstatSync, mkdirSync, openSync, readSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const MAX_CACHE_BYTES = 2 * 1024 * 1024

export interface CachedCatalog {
  updatedAt: number
  etag?: string
  registry: Record<string, unknown>
}

export function readCatalogCache(path: string, now: number): CachedCatalog {
  const fd = openSync(path, 'r')
  try {
    const stat = fstatSync(fd)
    const { size } = stat
    if (!stat.isFile() || size <= 0 || size > MAX_CACHE_BYTES) throw new Error('invalid cache file')
    const data = Buffer.alloc(size + 1)
    let total = 0
    while (total < data.length) {
      const count = readSync(fd, data, total, data.length - total, null)
      if (count === 0) break
      total += count
    }
    if (total !== size) throw new Error('cache changed during read')
    const entry = JSON.parse(data.toString('utf8', 0, total))
    if (entry?.version !== 2 || !Number.isSafeInteger(entry.updatedAt) || entry.updatedAt < 0 || entry.updatedAt > now ||
      !entry.registry || typeof entry.registry !== 'object' || Array.isArray(entry.registry) ||
      (entry.etag !== undefined && (typeof entry.etag !== 'string' || entry.etag.length > 1024 || !/^(?:W\/)?"[^"\x00-\x20\x7f]*"$/.test(entry.etag)))) {
      throw new Error('invalid cache record')
    }
    return { updatedAt: entry.updatedAt, etag: entry.etag, registry: entry.registry }
  } finally {
    closeSync(fd)
  }
}

export function writeCatalogCache(path: string, entry: CachedCatalog): void {
  const content = JSON.stringify({ version: 2, ...entry })
  if (Buffer.byteLength(content) > MAX_CACHE_BYTES) throw new Error('cache exceeds size limit')
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const temporary = `${path}.${randomUUID()}.tmp`
  const fd = openSync(temporary, 'wx', 0o600)
  try {
    try { writeFileSync(fd, content, 'utf8') } finally { closeSync(fd) }
    renameSync(temporary, path)
  } catch (error) {
    try { unlinkSync(temporary) } catch { /* Best effort for this uniquely named file. */ }
    throw error
  }
}
