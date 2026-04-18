import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { InvokerService } from "../services/invoker-service.js";

export function registerCollectionTools(server: McpServer, service: InvokerService) {
  server.registerTool(
    "invoker_list_collection",
    {
      title: "List Collection",
      description:
        "Scan a folder for .ivk request files and .md documentation files. Returns the file tree with counts. Use this to discover what requests and docs exist in a collection.",
      inputSchema: {
        folder_path: z.string().describe("Absolute or relative path to the collection folder"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ folder_path }) => {
      try {
        const result = service.scanCollection(folder_path);
        const output = {
          folder: folder_path,
          ivk_count: result.ivkFiles.length,
          md_count: result.mdFiles.length,
          ivk_files: result.ivkFiles,
          md_files: result.mdFiles,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
        };
      } catch (e) {
        return {
          content: [{ type: "text", text: `Error: ${(e as Error).message}` }],
          isError: true,
        };
      }
    },
  );
}
