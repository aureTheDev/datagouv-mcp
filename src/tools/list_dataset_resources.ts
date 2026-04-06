import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../helpers/datagouv_api_client.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function registerListDatasetResources(server: McpServer): void {
  server.tool(
    "list_dataset_resources",
    "List all resources (files) in a dataset with their metadata: ID, title, format, size, URL. Next step: use query_resource_data for CSV/XLSX or fetch the URL directly for other formats.",
    {
      dataset_id: z.string().describe("Dataset ID or slug"),
    },
    async ({ dataset_id }) => {
      try {
        const dataset = await api.getDatasetDetails(dataset_id) as AnyObject;
        if (!dataset.id) {
          return { content: [{ type: "text", text: `Error: Dataset '${dataset_id}' not found.` }] };
        }

        const resources = (dataset.resources ?? []) as AnyObject[];
        const lines: string[] = [
          `Resources in dataset: ${dataset.title ?? "Unknown"}`,
          `Dataset ID: ${dataset_id}`,
          `Total resources: ${resources.length}\n`,
        ];

        if (resources.length === 0) {
          lines.push("This dataset has no resources.");
          return { content: [{ type: "text", text: lines.join("\n") }] };
        }

        for (let i = 0; i < resources.length; i++) {
          const r = resources[i];
          if (!r.id) continue;
          lines.push(`${i + 1}. ${r.title ?? r.name ?? "Untitled"}`);
          lines.push(`   Resource ID: ${r.id}`);
          if (r.format) lines.push(`   Format: ${r.format}`);
          if (typeof r.filesize === "number") lines.push(`   Size: ${formatSize(r.filesize)}`);
          if (r.mime) lines.push(`   MIME type: ${r.mime}`);
          if (r.type) lines.push(`   Type: ${r.type}`);
          if (r.url) lines.push(`   URL: ${r.url}`);
          lines.push("");
        }

        return { content: [{ type: "text", text: lines.join("\n") }] };
      } catch (err) {
        return { content: [{ type: "text", text: `Error: ${err instanceof Error ? err.message : String(err)}` }] };
      }
    }
  );
}
