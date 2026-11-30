import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

export const FILES = {
  frozenScores: resolve(ROOT, 'data/frozen-scores.json'),
  knockout: resolve(ROOT, 'data/knockout.json'),
  draw: resolve(ROOT, 'data/draw.json'),
  archiveDir: resolve(ROOT, 'data/archive'),
  archiveIndex: resolve(ROOT, 'data/archive/index.ts'),
}

/**
 * Scripts read the files they rewrite straight from disk rather than importing them, so a
 * later step in the same run sees what an earlier step wrote.
 */
export function readJson<T>(path: string, fallback?: T): T {
  if (!existsSync(path)) {
    if (fallback !== undefined) return fallback
    throw new Error(`Missing file: ${path}`)
  }
  return JSON.parse(readFileSync(path, 'utf8')) as T
}

export function writeJson(path: string, data: unknown) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`)
}

export function hasFlag(name: string) {
  return process.argv.includes(`--${name}`)
}

export function argValue(name: string) {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return undefined
  const value = process.argv[index + 1]
  return value && !value.startsWith('--') ? value : undefined
}
