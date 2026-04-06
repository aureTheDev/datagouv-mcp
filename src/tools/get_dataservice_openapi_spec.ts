import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../helpers/datagouv_api_client.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObject = Record<string, any>;

function summarizeParameters(params: AnyObject[]): string {
  return params.map((p) => {
    const required = p.required ? " (required)" : "";
    const schema = (p.schema ?? {}) as AnyObject;
    return `      - ${p.name ?? "?"} [${p.in ?? ""}, ${schema.type ?? ""}]${required}`;
  }).join("\n");
}

function summarizeSpec(spec: AnyObject): string {
  const parts: string[] = [];
  const info = (spec.info ?? {}) as AnyObject;
  if (info.title) parts.push(`API: ${info.title}`);
  if (info.version) parts.push(`Version: ${info.version}`);
  if (info.description) parts.push(`Description: ${String(info.description).slice(0, 300)}...`);

  const servers = (spec.servers ?? []) as AnyObject[];
  if (servers.length > 0) {
    parts.push("", "Servers:");
    for (const s of servers.slice(0, 3)) {
      parts.push(`  - ${s.url ?? ""}${s.description ? ` (${s.description})` : ""}`);
    }
  }
  if (spec.host) {
    const scheme = ((spec.schemes ?? ["https"]) as string[])[0];
    parts.push(`\nBase URL: ${scheme}://${spec.host}${spec.basePath ?? ""}`);
  }

  const paths = (spec.paths ?? {}) as AnyObject;
  const pathKeys = Object.keys(paths);
  if (pathKeys.length > 0) {
    parts.push("", `Endpoints (${pathKeys.length} paths):`);
    for (const path of pathKeys) {
      const methods = paths[path] as AnyObject;
      for (const [method, details] of Object.entries(methods)) {
        if (method.startsWith("x-") || method === "parameters") continue;
        if (typeof details !== "object" || details === null) continue;
        const d = details as AnyObject;
        const summary = String(d.summary ?? d.description ?? "").split("\n")[0].slice(0, 120);
        parts.push(`  ${method.toUpperCase()} ${path}`);
        if (summary) parts.push(`    ${summary}`);
        if (Array.isArray(d.parameters) && d.parameters.length > 0) {
          parts.push(summarizeParameters(d.parameters as AnyObject[]));
        }
      }
    }
  }
  return parts.join("\n");
}

export function registerGetDataserviceOpenApiSpec(server: McpServer): void {
  server.tool(
    "get_dataservice_openapi_spec",
    "Fetch and summarize the OpenAPI/Swagger spec for a dataservice. Returns available endpoints with parameters. Typical workflow: search_dataservices → get_dataservice_info → get_dataservice_openapi_spec → call base_api_url.",
    {
      dataservice_id: z.string().describe("Dataservice ID"),
    },
    async ({ dataservice_id }) => {
      try {
        const data = await api.getDataserviceDetails(dataservice_id) as AnyObject;
        const docUrl = data.machine_documentation_url as string | undefined;
        const baseApiUrl = data.base_api_url as string | undefined;
        const title = data.title ?? "Unknown";

        if (!docUrl) {
          const msg = `Dataservice '${title}' has no machine_documentation_url.${baseApiUrl ? ` Base API URL: ${baseApiUrl}` : ""}`;
          return { content: [{ type: "text", text: msg }] };
        }

        const spec = await api.fetchOpenApiSpec(docUrl) as AnyObject;
        const summary = summarizeSpec(spec);
        const lines: string[] = [
          `OpenAPI spec for: ${title}`,
          `Source: ${docUrl}`,
        ];
        if (baseApiUrl) lines.push(`Base API URL: ${baseApiUrl}`);
        lines.push("", summary);

        return { content: [{ type: "text", text: lines.join("\n") }] };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("404")) return { content: [{ type: "text", text: `Error: Dataservice '${dataservice_id}' not found.` }] };
        return { content: [{ type: "text", text: `Error fetching OpenAPI spec: ${msg}` }] };
      }
    }
  );
}
