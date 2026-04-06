import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../helpers/datagouv_api_client.js";
import { getBaseUrl } from "../helpers/env_config.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

export function registerGetDataserviceInfo(server: McpServer): void {
  server.tool(
    "get_dataservice_info",
    "Get detailed metadata about a specific dataservice (third-party API): title, description, organization, base_api_url, OpenAPI spec URL, license, dates. To use: get info → get_dataservice_openapi_spec → call base_api_url.",
    {
      dataservice_id: z.string().describe("Dataservice ID"),
    },
    async ({ dataservice_id }) => {
      try {
        const data = await api.getDataserviceDetails(dataservice_id) as AnyObject;
        const lines: string[] = [`Dataservice Information: ${data.title ?? "Unknown"}`, ""];

        if (data.id) lines.push(`ID: ${data.id}`);
        lines.push(`URL: ${getBaseUrl("site")}dataservices/${data.id ?? ""}/`);

        if (data.description) {
          lines.push("", `Description: ${String(data.description).slice(0, 500)}...`);
        }
        lines.push("");
        if (data.base_api_url) lines.push(`Base API URL: ${data.base_api_url}`);
        if (data.machine_documentation_url) lines.push(`OpenAPI/Swagger spec: ${data.machine_documentation_url}`);

        if (data.organization && typeof data.organization === "object") {
          const org = data.organization as AnyObject;
          lines.push("", `Organization: ${org.name ?? "Unknown"}`);
          if (org.id) lines.push(`  Organization ID: ${org.id}`);
        }

        const tags: string[] = (data.tags ?? []).map((t: unknown) =>
          typeof t === "string" ? t : (t as AnyObject).name ?? ""
        ).filter(Boolean);
        if (tags.length > 0) lines.push("", `Tags: ${tags.slice(0, 10).join(", ")}`);

        if (data.created_at) lines.push("", `Created: ${data.created_at}`);
        if (data.last_update) lines.push(`Last updated: ${data.last_update}`);
        if (data.license) lines.push("", `License: ${data.license}`);

        if (data.datasets && typeof data.datasets === "object" && (data.datasets as AnyObject).total) {
          lines.push("", `Related datasets: ${(data.datasets as AnyObject).total}`);
        }

        return { content: [{ type: "text", text: lines.join("\n") }] };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("404")) return { content: [{ type: "text", text: `Error: Dataservice '${dataservice_id}' not found.` }] };
        return { content: [{ type: "text", text: `Error: ${msg}` }] };
      }
    }
  );
}
