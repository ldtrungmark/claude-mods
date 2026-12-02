export type UsageCardWindow = { kind: string; percentUsed: number; resetsAt?: string }
export type UsageCardSnap = { ctx?: number; windows: UsageCardWindow[] }

declare module 'claude-code' {
  interface PluginState {
    'usage-card': { snap: UsageCardSnap; tick: number }
  }
}
