import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerSearchDatasets } from "./search_datasets.js";
import { registerSearchDataservices } from "./search_dataservices.js";
import { registerGetDatasetInfo } from "./get_dataset_info.js";
import { registerListDatasetResources } from "./list_dataset_resources.js";
import { registerGetResourceInfo } from "./get_resource_info.js";
import { registerQueryResourceData } from "./query_resource_data.js";
import { registerGetDataserviceInfo } from "./get_dataservice_info.js";
import { registerGetDataserviceOpenApiSpec } from "./get_dataservice_openapi_spec.js";
import { registerGetMetrics } from "./get_metrics.js";

export function registerTools(server: McpServer): void {
  registerSearchDatasets(server);
  registerSearchDataservices(server);
  registerGetDatasetInfo(server);
  registerListDatasetResources(server);
  registerGetResourceInfo(server);
  registerQueryResourceData(server);
  registerGetDataserviceInfo(server);
  registerGetDataserviceOpenApiSpec(server);
  registerGetMetrics(server);
}
