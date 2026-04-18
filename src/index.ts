#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerCollectionTools } from "./tools/collection.js";
import { registerRequestTools } from "./tools/request.js";
import { registerEnvTools } from "./tools/environment.js";
import { registerBuildTools } from "./tools/build.js";
import { InvokerService } from "./services/invoker-service.js";

const server = new McpServer({
  name: "invoker-mcp-server",
  version: "0.1.0",
});

const service = new InvokerService();

registerCollectionTools(server, service);
registerRequestTools(server, service);
registerEnvTools(server, service);
registerBuildTools(server, service);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Invoker MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
