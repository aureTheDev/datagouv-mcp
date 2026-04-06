import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../helpers/datagouv_api_client.js";
import { getBaseUrl } from "../helpers/env_config.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

export function registerGetDatasetInfo(server: McpServer): void {
  server.tool(
    "get_dataset_info",
    "Get detailed metadata about a specific dataset: title, description, organization, tags, resources count, dates, license.",
    {
      dataset_id: z.string().describe("Dataset ID or slug"),
    },
    async ({ dataset_id }) => {
      try {
        const data = await api.getDatasetDetails(dataset_id) as AnyObject;
        const lines: string[] = [`Dataset Information: ${data.title ?? "Unknown"}`, ""];

        if (data.id) lines.push(`ID: ${data.id}`);
        if (data.slug) {
          lines.push(`Slug: ${data.slug}`);
          lines.push(`URL: ${getBaseUrl("site")}datasets/${data.slug}/`);
        }
        if (data.description_short) {
          lines.push("", `Description: ${data.description_short}`);
        }
        if (data.description && data.description !== data.description_short) {
          lines.push("", `Full description: ${String(data.description).slice(0, 500)}...`);
        }
        if (data.organization && typeof data.organization === "object") {
          const org = data.organization as AnyObject;
          lines.push("", `Organization: ${org.name ?? "Unknown"}`);
          if (org.id) lines.push(`  Organization ID: ${org.id}`);
        }

        const tags: string[] = (data.tags ?? []).map((t: unknown) =>
          typeof t === "string" ? t : (t as AnyObject).name ?? ""
        ).filter(Boolean);
        if (tags.length > 0) lines.push("", `Tags: ${tags.slice(0, 10).join(", ")}`);

        const resources = data.resources ?? [];
        lines.push("", `Resources: ${resources.length} file(s)`);

        if (data.created_at) lines.push("", `Created: ${data.created_at}`);
        if (data.last_update) lines.push(`Last updated: ${data.last_update}`);
        if (data.license) lines.push("", `License: ${data.license}`);
        if (data.frequency) lines.push(`Update frequency: ${data.frequency}`);

        return { content: [{ type: "text", text: lines.join("\n") }] };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("404")) return { content: [{ type: "text", text: `Error: Dataset '${dataset_id}' not found.` }] };
        return { content: [{ type: "text", text: `Error: ${msg}` }] };
      }
    }
  );
}
