import { getBaseUrl } from "./env_config.js";
import { USER_AGENT } from "./user_agent.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

let exceptionsCache: Set<string> | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 3600 * 1000;

export async function fetchResourceExceptions(forceRefresh = false): Promise<Set<string>> {
  const now = Date.now();
  if (!forceRefresh && exceptionsCache !== null && now - cacheTimestamp < CACHE_TTL_MS) {
    return exceptionsCache;
  }

  const url = `${getBaseUrl("crawler_api")}resources-exceptions`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json() as AnyObject[];
    const exceptions = new Set<string>(
      data.map((item) => item.resource_id as string).filter(Boolean)
    );
    exceptionsCache = exceptions;
    cacheTimestamp = now;
    return exceptions;
  } catch {
    return exceptionsCache ?? new Set<string>();
  } finally {
    clearTimeout(timer);
  }
}

export async function isInExceptionsList(resourceId: string): Promise<boolean> {
  const exceptions = await fetchResourceExceptions();
  return exceptions.has(resourceId);
}
