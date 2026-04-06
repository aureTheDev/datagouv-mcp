import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../helpers/datagouv_api_client.js";
import { fetchResourceData, ResourceNotAvailableError } from "../helpers/tabular_api_client.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

const OPERATOR_MAP: Record<string, string> = {
  exact: "exact",
  contains: "contains",
  less: "less",
  greater: "greater",
  strictly_less: "strictly_less",
  strictly_greater: "strictly_greater",
};

export function registerQueryResourceData(server: McpServer): void {
  server.tool(
    "query_resource_data",
    "Query tabular data from a resource via the Tabular API (no download needed). Works for CSV/XLSX files. Use filter_column/filter_value/filter_operator to filter, sort_column/sort_direction to sort. Operators: exact, contains, less, greater, strictly_less, strictly_greater.",
    {
      question: z.string().describe("Question or context for this query"),
      resource_id: z.string().describe("Resource ID"),
      page: z.number().int().min(1).default(1).describe("Page number"),
      page_size: z.number().int().min(1).max(200).default(20).describe("Rows per page"),
      filter_column: z.string().optional().describe("Column to filter on"),
      filter_value: z.string().optional().describe("Filter value"),
      filter_operator: z.string().default("exact").describe("Filter operator: exact, contains, less, greater, strictly_less, strictly_greater"),
      sort_column: z.string().optional().describe("Column to sort by"),
      sort_direction: z.string().default("asc").describe("Sort direction: asc or desc"),
    },
    async ({ question, resource_id, page, page_size, filter_column, filter_value, filter_operator, sort_column, sort_direction }) => {
      const op = filter_operator.toLowerCase();
      const dir = sort_direction.toLowerCase();

      if (filter_column && filter_value !== undefined && !(op in OPERATOR_MAP)) {
        return { content: [{ type: "text", text: `Error: invalid filter_operator. Supported: ${Object.keys(OPERATOR_MAP).join(", ")}` }] };
      }
      if (sort_column && dir !== "asc" && dir !== "desc") {
        return { content: [{ type: "text", text: "Error: invalid sort_direction. Use asc or desc." }] };
      }

      // Metadata
      let resourceTitle = "Unknown";
      let datasetTitle = "Unknown";
      let datasetId: string | null = null;
      try {
        const resMeta = await api.getResourceMetadata(resource_id) as AnyObject;
        resourceTitle = resMeta.title ?? "Unknown";
        datasetId = resMeta.dataset_id ?? null;
        if (datasetId) {
          const dsMeta = await api.getDatasetMetadata(String(datasetId)) as AnyObject;
          datasetTitle = dsMeta.title ?? "Unknown";
        }
      } catch {
        // ignore metadata errors
      }

      const lines: string[] = [
        `Querying resource: ${resourceTitle}`,
        `Resource ID: ${resource_id}`,
      ];
      if (datasetId) lines.push(`Dataset: ${datasetTitle} (ID: ${datasetId})`);
      lines.push(`Question: ${question}`, "");

      if (filter_column && filter_value !== undefined) {
        lines.push(`Filter: ${filter_column} ${op} ${filter_value}`);
      }
      if (sort_column) lines.push(`Sort: ${sort_column} (${dir})`);
      if (filter_column || sort_column) lines.push("");

      // Build API params
      const params: Record<string, string> = {};
      if (filter_column && filter_value !== undefined) {
        params[`${filter_column}__${OPERATOR_MAP[op]}`] = filter_value;
      }
      if (sort_column) params[`${sort_column}__sort`] = dir;

      try {
        const tabular = await fetchResourceData(resource_id, page, page_size, params) as AnyObject;
        const rows = (tabular.data ?? []) as AnyObject[];
        const meta = (tabular.meta ?? {}) as AnyObject;
        const totalCount = meta.total as number | undefined;
        const pageSizeMeta = meta.page_size as number | undefined;

        if (rows.length === 0) {
          lines.push("⚠️  No rows available (resource may be empty or filtered).");
          return { content: [{ type: "text", text: lines.join("\n") }] };
        }

        if (totalCount !== undefined) {
          lines.push(`Total rows (Tabular API): ${totalCount}`);
          if (pageSizeMeta && pageSizeMeta > 0) {
            const totalPages = Math.ceil(totalCount / pageSizeMeta);
            lines.push(`Total pages: ${totalPages} (page size: ${pageSizeMeta})`);
          }
        }
        lines.push(`Retrieved: ${rows.length} row(s) from page ${meta.page ?? page}`);

        const columns = Object.keys(rows[0]);
        lines.push(`Columns: ${columns.join(", ")}`, "");
        lines.push(`Data (${rows.length} row${rows.length > 1 ? "s" : ""}):`);

        for (let i = 0; i < rows.length; i++) {
          lines.push(`  Row ${i + 1}:`);
          for (const [k, v] of Object.entries(rows[i])) {
            const val = v === null || v === undefined ? "" : String(v);
            lines.push(`    ${k}: ${val.length > 100 ? val.slice(0, 100) + "..." : val}`);
          }
        }

        const links = (tabular.links ?? {}) as AnyObject;
        if (links.next) {
          lines.push("");
          if (totalCount && totalCount > 1000) {
            lines.push(`⚠️ Large dataset (${totalCount} rows). Use page=${page + 1} or fetch raw URL via get_resource_info.`);
          } else {
            lines.push(`📄 More data available. Use page=${page + 1} to see the next page.`);
          }
        }
      } catch (err) {
        if (err instanceof ResourceNotAvailableError) {
          lines.push(`⚠️  ${err.message}`);
        } else {
          lines.push(`❌ Error querying resource: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );
}
