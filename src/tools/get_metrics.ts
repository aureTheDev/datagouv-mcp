import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../helpers/datagouv_api_client.js";
import { getMetrics } from "../helpers/metrics_api_client.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

export function registerGetMetrics(server: McpServer): void {
  server.tool(
    "get_metrics",
    "Get usage metrics (visits, downloads) for a dataset or resource. Returns monthly statistics sorted by most recent. At least one of dataset_id or resource_id must be provided. Only available in production.",
    {
      dataset_id: z.string().optional().describe("Dataset ID"),
      resource_id: z.string().optional().describe("Resource ID"),
      limit: z.number().int().min(1).max(50).default(12).describe("Number of months to return"),
    },
    async ({ dataset_id, resource_id, limit }) => {
      const env = (process.env.DATAGOUV_API_ENV ?? "prod").trim().toLowerCase();
      if (env === "demo") {
        return { content: [{ type: "text", text: "Error: Metrics API not available in demo environment. Set DATAGOUV_API_ENV=prod." }] };
      }
      if (!dataset_id && !resource_id) {
        return { content: [{ type: "text", text: "Error: At least one of dataset_id or resource_id must be provided." }] };
      }

      const lines: string[] = [];
      const n = Math.max(1, Math.min(limit, 50));

      if (dataset_id) {
        try {
          const dsMeta = await api.getDatasetMetadata(dataset_id) as AnyObject;
          lines.push(`Dataset Metrics: ${dsMeta.title ?? "Unknown"}`, `Dataset ID: ${dataset_id}`, "");
        } catch {
          lines.push("Dataset Metrics", `Dataset ID: ${dataset_id}`, "");
        }
        try {
          const metrics = await getMetrics("datasets", dataset_id, n);
          if (metrics.length === 0) {
            lines.push("No metrics available for this dataset.");
          } else {
            lines.push("Monthly Statistics:", "-".repeat(60), `${"Month".padEnd(12)} ${"Visits".padEnd(15)} ${"Downloads".padEnd(15)}`, "-".repeat(60));
            let totalVisits = 0, totalDownloads = 0;
            for (const e of metrics) {
              const month = String(e.metric_month ?? "Unknown");
              const visits = (e.monthly_visit ?? 0) as number;
              const dl = (e.monthly_download_resource ?? 0) as number;
              totalVisits += visits;
              totalDownloads += dl;
              lines.push(`${month.padEnd(12)} ${visits.toLocaleString().padEnd(15)} ${dl.toLocaleString().padEnd(15)}`);
            }
            lines.push("-".repeat(60), `${"Total".padEnd(12)} ${totalVisits.toLocaleString().padEnd(15)} ${totalDownloads.toLocaleString().padEnd(15)}`);
          }
        } catch (err) {
          lines.push(`Error fetching dataset metrics: ${err instanceof Error ? err.message : String(err)}`);
        }
        if (resource_id) lines.push("", "");
      }

      if (resource_id) {
        try {
          const resMeta = await api.getResourceMetadata(resource_id) as AnyObject;
          lines.push(`Resource Metrics: ${resMeta.title ?? "Unknown"}`, `Resource ID: ${resource_id}`, "");
        } catch {
          lines.push("Resource Metrics", `Resource ID: ${resource_id}`, "");
        }
        try {
          const metrics = await getMetrics("resources", resource_id, n);
          if (metrics.length === 0) {
            lines.push("No metrics available for this resource.");
          } else {
            lines.push("Monthly Statistics:", "-".repeat(40), `${"Month".padEnd(12)} ${"Downloads".padEnd(15)}`, "-".repeat(40));
            let total = 0;
            for (const e of metrics) {
              const month = String(e.metric_month ?? "Unknown");
              const dl = (e.monthly_download_resource ?? 0) as number;
              total += dl;
              lines.push(`${month.padEnd(12)} ${dl.toLocaleString().padEnd(15)}`);
            }
            lines.push("-".repeat(40), `${"Total".padEnd(12)} ${total.toLocaleString().padEnd(15)}`);
          }
        } catch (err) {
          lines.push(`Error fetching resource metrics: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );
}
