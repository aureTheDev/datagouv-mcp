import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../helpers/datagouv_api_client.js";
import * as crawler from "../helpers/crawler_api_client.js";
import { getBaseUrl } from "../helpers/env_config.js";
import { USER_AGENT } from "../helpers/user_agent.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function registerGetResourceInfo(server: McpServer): void {
  server.tool(
    "get_resource_info",
    "Get detailed information about a specific resource (file): format, size, MIME type, URL, Tabular API availability. Helps decide whether to use query_resource_data or fetch the raw URL.",
    {
      resource_id: z.string().describe("Resource ID"),
    },
    async ({ resource_id }) => {
      try {
        const resourceData = await api.getResourceDetails(resource_id) as AnyObject;
        const resource = (resourceData.resource ?? {}) as AnyObject;
        if (!resource.id) {
          return { content: [{ type: "text", text: `Error: Resource '${resource_id}' not found.` }] };
        }

        const title = resource.title ?? resource.name ?? "Unknown";
        const lines: string[] = [`Resource Information: ${title}`, "", `Resource ID: ${resource_id}`];

        if (resource.format) lines.push(`Format: ${resource.format}`);
        if (typeof resource.filesize === "number") lines.push(`Size: ${formatSize(resource.filesize)}`);
        if (resource.mime) lines.push(`MIME type: ${resource.mime}`);
        if (resource.type) lines.push(`Type: ${resource.type}`);
        if (resource.url) { lines.push("", `URL: ${resource.url}`); }
        if (resource.description) { lines.push("", `Description: ${resource.description}`); }

        const datasetId = resourceData.dataset_id;
        if (datasetId) {
          lines.push("", `Dataset ID: ${datasetId}`);
          try {
            const dsMeta = await api.getDatasetMetadata(String(datasetId)) as AnyObject;
            if (dsMeta.title) lines.push(`Dataset: ${dsMeta.title}`);
          } catch {
            // ignore
          }
        }

        // Check Tabular API availability
        lines.push("", "Tabular API availability:");
        try {
          const isException = await crawler.isInExceptionsList(resource_id);
          const profileUrl = `${getBaseUrl("tabular_api")}resources/${resource_id}/profile/`;
          const res = await fetch(profileUrl, { headers: { "User-Agent": USER_AGENT } });
          if (res.ok) {
            lines.push(isException
              ? "✅ Available via Tabular API (large file exception)"
              : "✅ Available via Tabular API (can be queried)");
          } else {
            lines.push("⚠️  Not available via Tabular API (may not be tabular data)");
          }
        } catch {
          lines.push("⚠️  Could not check Tabular API availability");
        }

        return { content: [{ type: "text", text: lines.join("\n") }] };
      } catch (err) {
        return { content: [{ type: "text", text: `Error: ${err instanceof Error ? err.message : String(err)}` }] };
      }
    }
  );
}
