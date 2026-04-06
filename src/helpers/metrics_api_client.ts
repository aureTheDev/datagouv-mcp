import { getBaseUrl } from "./env_config.js";
import { USER_AGENT } from "./user_agent.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

export async function getMetrics(
  model: string,
  idValue: string,
  limit = 12,
  sortOrder = "desc"
): Promise<AnyObject[]> {
  const idField = model.endsWith("s") ? `${model.slice(0, -1)}_id` : `${model}_id`;
  const url = new URL(`${getBaseUrl("metrics_api")}${model}/data/`);
  url.searchParams.set(`${idField}__exact`, idValue);
  url.searchParams.set("metric_month__sort", sortOrder);
  url.searchParams.set("page_size", String(Math.max(1, Math.min(limit, 50))));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const payload = await res.json() as AnyObject;
    return (payload.data ?? []) as AnyObject[];
  } finally {
    clearTimeout(timer);
  }
}
