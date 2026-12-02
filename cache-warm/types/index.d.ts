export type Cache = { at: number; ttlMs: number; tokens: number }

declare module 'claude-code' {
  interface PluginState {
    'cache-warm': { cache: Cache | null; now: number; isHidden: boolean; isPinging: boolean; isAuto: boolean; autoPings: number }
  }
}
