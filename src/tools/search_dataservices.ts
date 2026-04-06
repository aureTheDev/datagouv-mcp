import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../helpers/datagouv_api_client.js";
import { cleanSearchQuery } from "./search_datasets.js";

export function registerSearchDataservices(server: McpServer): void {
  server.tool(
    "search_dataservices",
    "Search for dataservices (third-party APIs) on data.gouv.fr. Typical workflow: search_dataservices → get_dataservice_info → get_dataservice_openapi_spec.",
    {
      query: z.string().describe("Search query"),
      page: z.number().int().min(1).default(1).describe("Page number"),
      page_size: z.number().int().min(1).max(100).default(20).describe("Results per page"),
    },
    async ({ query, page, page_size }) => {
      const cleaned = cleanSearchQuery(query);
      let result = await api.searchDataservices(cleaned, page, page_size);
      let items = result.data as Record<string, unknown>[];

      if (items.length === 0 && cleaned !== query) {
        result = await api.searchDataservices(query, page, page_size);
        items = result.data as Record<string, unknown>[];
      }

      if (items.length === 0) {
        return { content: [{ type: "text", text: `No dataservices found for query: '${query}'` }] };
      }

      const lines: string[] = [
        `Found ${result.total} dataservice(s) for query: '${query}'`,
        `Page ${page} of results:\n`,
      ];
      for (let i = 0; i < items.length; i++) {
        const ds = items[i] as Record<string, unknown>;
        lines.push(`${i + 1}. ${ds.title ?? "Untitled"}`);
        lines.push(`   ID: ${ds.id}`);
        if (ds.description) lines.push(`   Description: ${String(ds.description).slice(0, 200)}...`);
        if (ds.organization) lines.push(`   Organization: ${ds.organization}`);
        if (ds.base_api_url) lines.push(`   Base API URL: ${ds.base_api_url}`);
        if (Array.isArray(ds.tags) && ds.tags.length > 0) lines.push(`   Tags: ${ds.tags.slice(0, 5).join(", ")}`);
        lines.push(`   URL: ${ds.url}`);
        lines.push("");
      }

      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );
}
