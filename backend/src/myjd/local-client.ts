import { NEUTRAL, READ_TTL_MS, type JdApiClient } from './client.js'

// A JDownloader device that is talked to directly, over the LAN, through its own old "Deprecated API" (Advanced Settings ->
// RemoteAPIConfig.DeprecatedApiEnabled, default port 3128) instead of the MyJDownloader relay: no account, no session, no
// encryption. Same action names and parameter shapes as the relay/device API (confirmed against a live device), just plain
// JSON over HTTP. Unauthenticated by design: only meant for a trusted LAN, never exposed further.
const TIMEOUT_MS = 20_000

export class LocalJdClient implements JdApiClient {
  calls = 0
  private readonly epochs = new Map<string, number>()
  private rid = Date.now()

  constructor(private readonly base: string) {}

  async callDevice<T = unknown>(deviceId: string, action: string, params: unknown[] = []): Promise<T> {
    const isRead = Boolean(READ_TTL_MS[action]) || NEUTRAL.test(action)
    if (!isRead) this.bump(deviceId)
    try {
      return await this.send<T>(action, params)
    } finally {
      if (!isRead) this.bump(deviceId)
    }
  }

  // Always local: the business logic uses this to poll it at the quicker, direct-connection interval.
  isDirect(): boolean {
    return true
  }

  epoch(deviceId: string): number {
    return this.epochs.get(deviceId) ?? 0
  }

  private bump(deviceId: string): void {
    this.epochs.set(deviceId, this.epoch(deviceId) + 1)
  }

  private async send<T>(action: string, params: unknown[]): Promise<T> {
    this.calls++
    const res = await fetch(`${this.base}${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: action, params, rid: ++this.rid, apiVer: 1 }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    const text = await res.text()
    if (!res.ok) throw new Error(`Local JD API error ${res.status}: ${text.slice(0, 200)}`)
    // The Click'n'Load (flash) API answers in plain text, not JSON; the call itself went through (same as MyJdClient).
    if (/^\/flash\//i.test(action)) return undefined as T
    const data = JSON.parse(text) as { data: T }
    return data.data
  }
}
