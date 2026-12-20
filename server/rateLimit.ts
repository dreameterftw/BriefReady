/**
 * Best-effort sliding-window limiter, in memory per serverless instance (no storage, nothing
 * persisted). Keys are hashed client IPs and are forgotten when the window passes.
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(
    private limit = 8,
    private windowMs = 60_000,
    private now: () => number = Date.now,
  ) {}

  allow(key: string): boolean {
    const t = this.now();
    const recent = (this.hits.get(key) ?? []).filter((x) => t - x < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(t);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) this.sweep(t);
    return true;
  }

  private sweep(t: number) {
    for (const [k, v] of this.hits) if (!v.some((x) => t - x < this.windowMs)) this.hits.delete(k);
  }
}
