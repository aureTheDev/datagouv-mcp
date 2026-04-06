import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../helpers/datagouv_api_client.js";

const STOP_WORDS = new Set([
  "données", "donnee", "donnees", "fichier", "fichiers",
  "tableau", "tableaux", "csv", "excel", "xlsx", "json", "xml",
]);

export function cleanSearchQuery(query: string): string {
  const words = query.split(/\s+/).filter((w) => !STOP_WORDS.has(w.toLowerCase()));
  return words.join(" ").trim();
}

export function registerSearchDatasets(server: McpServer): void {
  server.tool(
    "search_datasets",
    "Search for datasets on data.gouv.fr by keywords. First step in exploring data.gouv.fr. Use short, specific queries (AND logic — generic words like 'données' return zero results). Typical workflow: search_datasets → list_dataset_resources → query_resource_data.",
    {
      query: z.string().describe("Search query"),
      page: z.number().int().min(1).default(1).describe("Page number"),
      page_size: z.number().int().min(1).max(100).default(20).describe("Results per page"),
    },
    async ({ query, page, page_size }) => {
      const cleaned = cleanSearchQuery(query);
      let result = await api.searchDatasets(cleaned, page, page_size);
      let datasets = result.data as Record<string, unknown>[];

      if (datasets.length === 0 && cleaned !== query) {
        result = await api.searchDatasets(query, page, page_size);
        datasets = result.data as Record<string, unknown>[];
      }

      if (datasets.length === 0) {
        return { content: [{ type: "text", text: `No datasets found for query: '${query}'` }] };
      }

      const lines: string[] = [
        `Found ${result.total} dataset(s) for query: '${query}'`,
        `Page ${page} of results:\n`,
      ];
      for (let i = 0; i < datasets.length; i++) {
        const ds = datasets[i] as Record<string, unknown>;
        lines.push(`${i + 1}. ${ds.title ?? "Untitled"}`);
        lines.push(`   ID: ${ds.id}`);
        if (ds.description_short) lines.push(`   Description: ${String(ds.description_short).slice(0, 200)}...`);
        if (ds.organization) lines.push(`   Organization: ${ds.organization}`);
        if (Array.isArray(ds.tags) && ds.tags.length > 0) lines.push(`   Tags: ${ds.tags.slice(0, 5).join(", ")}`);
        lines.push(`   Resources: ${ds.resources_count}`);
        lines.push(`   URL: ${ds.url}`);
        lines.push("");
      }

      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );
}
