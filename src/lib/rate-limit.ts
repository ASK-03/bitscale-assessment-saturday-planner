export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

const BURST_WINDOW_MS = 60_000; // 1 minute
const BURST_LIMIT = 12;

const SUSTAINED_WINDOW_MS = 3_600_000; // 1 hour
const SUSTAINED_LIMIT = 40;

const MAX_TRACKED_IPS = 5_000;

const requestLog = new Map<string, number[]>();

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function pruneOldKeys(now: number) {
  if (requestLog.size <= MAX_TRACKED_IPS) return;
  const cutoff = now - SUSTAINED_WINDOW_MS;
  for (const [ip, timestamps] of requestLog.entries()) {
    const recent = timestamps.filter((t) => t > cutoff);
    if (recent.length === 0) {
      requestLog.delete(ip);
    } else {
      requestLog.set(ip, recent);
    }
    if (requestLog.size <= MAX_TRACKED_IPS * 0.8) break;
  }
}

export function checkRateLimit(ip: string, now: number = Date.now()): RateLimitResult {
  pruneOldKeys(now);

  const sustainedCutoff = now - SUSTAINED_WINDOW_MS;
  const burstCutoff = now - BURST_WINDOW_MS;

  const existing = requestLog.get(ip) ?? [];
  const sustained = existing.filter((t) => t > sustainedCutoff);
  const burst = sustained.filter((t) => t > burstCutoff);

  if (burst.length >= BURST_LIMIT) {
    const oldestBurst = burst[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldestBurst + BURST_WINDOW_MS - now) / 1000)
    );
    requestLog.set(ip, sustained);
    return {
      allowed: false,
      limit: BURST_LIMIT,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  if (sustained.length >= SUSTAINED_LIMIT) {
    const oldestSustained = sustained[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldestSustained + SUSTAINED_WINDOW_MS - now) / 1000)
    );
    requestLog.set(ip, sustained);
    return {
      allowed: false,
      limit: SUSTAINED_LIMIT,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  sustained.push(now);
  requestLog.set(ip, sustained);

  const burstRemaining = Math.max(0, BURST_LIMIT - (burst.length + 1));
  const sustainedRemaining = Math.max(0, SUSTAINED_LIMIT - sustained.length);

  return {
    allowed: true,
    limit: BURST_LIMIT,
    remaining: Math.min(burstRemaining, sustainedRemaining),
    retryAfterSeconds: 0,
  };
}
