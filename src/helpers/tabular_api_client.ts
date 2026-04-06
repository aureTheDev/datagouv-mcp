import { getBaseUrl } from "./env_config.js";
import { USER_AGENT } from "./user_agent.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

export class ResourceNotAvailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResourceNotAvailableError";
  }
}

export async function fetchResourceData(
  resourceId: string,
  page = 1,
  pageSize = 20,
  params: Record<string, string> = {}
): Promise<AnyObject> {
  const url = new URL(`${getBaseUrl("tabular_api")}resources/${resourceId}/data/`);
  url.searchParams.set("page", String(Math.max(page, 1)));
  url.searchParams.set("page_size", String(Math.max(1, Math.min(pageSize, 200))));
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
    });
    if (res.status === 404) {
      throw new ResourceNotAvailableError(`Resource ${resourceId} not available via Tabular API`);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    return await res.json() as AnyObject;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchResourceProfile(resourceId: string): Promise<AnyObject> {
  const url = `${getBaseUrl("tabular_api")}resources/${resourceId}/profile/`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
    });
    if (res.status === 404) {
      throw new ResourceNotAvailableError(`Resource ${resourceId} profile not available via Tabular API`);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    return await res.json() as AnyObject;
  } finally {
    clearTimeout(timer);
  }
}
