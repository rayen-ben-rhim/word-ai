/**
 * Pure key encoding helpers used when OS safeStorage is unavailable.
 * Kept separate so unit tests can cover round-trips without Electron.
 */
export function encodeKeyFallback(key: string): string {
  return Buffer.from(key, 'utf8').toString('base64')
}

export function decodeKeyFallback(encoded: string): string {
  return Buffer.from(encoded, 'base64').toString('utf8')
}

export function isValidModelId(
  model: string,
  allowed: ReadonlyArray<{ id: string }>
): boolean {
  return allowed.some((m) => m.id === model)
}
