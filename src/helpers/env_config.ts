type EnvName = "demo" | "prod";
export type ApiName = "datagouv_api" | "site" | "tabular_api" | "metrics_api" | "crawler_api";

const ENV_TARGETS: Record<EnvName, Record<ApiName, string>> = {
  demo: {
    datagouv_api: "https://demo.data.gouv.fr/api/",
    site: "https://demo.data.gouv.fr/",
    tabular_api: "https://tabular-api.preprod.data.gouv.fr/api/",
    metrics_api: "https://metric-api.data.gouv.fr/api/",
    crawler_api: "https://demo-crawler.data.gouv.fr/api/",
  },
  prod: {
    datagouv_api: "https://www.data.gouv.fr/api/",
    site: "https://www.data.gouv.fr/",
    tabular_api: "https://tabular-api.data.gouv.fr/api/",
    metrics_api: "https://metric-api.data.gouv.fr/api/",
    crawler_api: "https://crawler.data.gouv.fr/api/",
  },
};

export function getBaseUrl(apiName: ApiName): string {
  const envName = (process.env.DATAGOUV_API_ENV ?? "prod").trim().toLowerCase();
  const config = ENV_TARGETS[(envName in ENV_TARGETS ? envName : "prod") as EnvName];
  return config[apiName];
}
