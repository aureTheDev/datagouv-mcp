import { getBaseUrl } from "./env_config.js";
import { fetchJson, fetchText } from "./fetch.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

export async function getResourceDetails(resourceId: string): Promise<AnyObject> {
  const url = `${getBaseUrl("datagouv_api")}2/datasets/resources/${resourceId}/`;
  return fetchJson(url) as Promise<AnyObject>;
}

export async function getResourceMetadata(resourceId: string): Promise<AnyObject> {
  const data = await getResourceDetails(resourceId);
  const resource = (data.resource ?? {}) as AnyObject;
  return {
    id: resource.id ?? resourceId,
    title: resource.title ?? resource.name ?? null,
    description: resource.description ?? null,
    dataset_id: data.dataset_id ?? null,
  };
}

export async function getDatasetDetails(datasetId: string): Promise<AnyObject> {
  const url = `${getBaseUrl("datagouv_api")}1/datasets/${datasetId}/`;
  return fetchJson(url) as Promise<AnyObject>;
}

export async function getDatasetMetadata(datasetId: string): Promise<AnyObject> {
  const data = await getDatasetDetails(datasetId);
  return {
    id: data.id ?? null,
    title: data.title ?? data.name ?? null,
    description_short: data.description_short ?? null,
    description: data.description ?? null,
  };
}

export async function getDataserviceDetails(dataserviceId: string): Promise<AnyObject> {
  const url = `${getBaseUrl("datagouv_api")}1/dataservices/${dataserviceId}/`;
  return fetchJson(url) as Promise<AnyObject>;
}

export async function searchDatasets(
  query: string,
  page = 1,
  pageSize = 20
): Promise<AnyObject> {
  const url = new URL(`${getBaseUrl("datagouv_api")}2/datasets/search/`);
  url.searchParams.set("q", query);
  url.searchParams.set("page", String(page));
  url.searchParams.set("page_size", String(Math.min(pageSize, 100)));

  const data = await fetchJson(url.toString()) as AnyObject;
  const datasets = (data.data ?? []) as AnyObject[];

  const results = datasets.map((ds) => {
    const tags: string[] = (ds.tags ?? []).map((t: unknown) =>
      typeof t === "string" ? t : (t as AnyObject).name ?? ""
    );
    return {
      id: ds.id ?? null,
      title: ds.title ?? ds.name ?? "",
      description_short: ds.description_short ?? "",
      organization: ds.organization?.name ?? null,
      tags,
      resources_count: (ds.resources ?? []).length,
      url: `${getBaseUrl("site")}datasets/${ds.slug ?? ds.id ?? ""}`,
    };
  });

  return { data: results, page, total: data.total ?? results.length };
}

export async function searchDataservices(
  query: string,
  page = 1,
  pageSize = 20
): Promise<AnyObject> {
  const url = new URL(`${getBaseUrl("datagouv_api")}2/dataservices/search/`);
  url.searchParams.set("q", query);
  url.searchParams.set("page", String(page));
  url.searchParams.set("page_size", String(Math.min(pageSize, 100)));

  const data = await fetchJson(url.toString()) as AnyObject;
  const services = (data.data ?? []) as AnyObject[];

  const results = services.map((ds) => {
    const tags: string[] = (ds.tags ?? []).map((t: unknown) =>
      typeof t === "string" ? t : (t as AnyObject).name ?? ""
    );
    return {
      id: ds.id ?? null,
      title: ds.title ?? "",
      description: ds.description ?? "",
      organization: ds.organization?.name ?? null,
      base_api_url: ds.base_api_url ?? null,
      machine_documentation_url: ds.machine_documentation_url ?? null,
      tags,
      url: `${getBaseUrl("site")}dataservices/${ds.id ?? ""}`,
    };
  });

  return { data: results, page, total: data.total ?? results.length };
}

export async function fetchOpenApiSpec(url: string): Promise<AnyObject> {
  const text = await fetchText(url, 15000);
  // Try JSON first
  try {
    return JSON.parse(text) as AnyObject;
  } catch {
    // Try YAML via dynamic import fallback — we only have js-yaml if added
    // Since we want zero extra deps, do a basic YAML→JSON approximation
    // Most OpenAPI specs are JSON anyway; for YAML we fall back to raw text
    throw new Error(`Could not parse spec as JSON. Raw content (first 500 chars):\n${text.slice(0, 500)}`);
  }
}
