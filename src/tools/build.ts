import { z } from "zod";
import { execSync } from "node:child_process";
import * as path from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { InvokerService } from "../services/invoker-service.js";

export function registerBuildTools(server: McpServer, service: InvokerService) {
  server.registerTool(
    "invoker_build_site",
    {
      title: "Build Documentation Site",
      description:
        "Build a static documentation site from an Invoker collection folder. Produces a deployable dist/ with markdown docs and inline runnable .ivk request widgets. Requires the invoker-app to be installed.",
      inputSchema: {
        collection_path: z.string().describe("Path to the collection folder containing .ivk and .md files"),
        output_path: z.string().optional().describe("Output directory (default: ./dist-site)"),
        title: z.string().optional().describe("Override site title"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ collection_path, output_path, title }) => {
      try {
        const out = output_path ?? "./dist-site";
        const args = [collection_path, "--out", out];
        if (title) args.push("--title", title);

        // Try to find the invoker-app build script
        const invokerAppPath = path.resolve(collection_path, "..", "invoker-app");
        const cmd = `npx tsx ${invokerAppPath}/scripts/build-site.ts ${args.join(" ")}`;

        const output = execSync(cmd, {
          encoding: "utf-8",
          timeout: 60000,
        });

        return {
          content: [{ type: "text", text: output }],
        };
      } catch (e) {
        return {
          content: [
            {
              type: "text",
              text: `Build failed: ${(e as Error).message}\n\nMake sure invoker-app is installed and accessible.`,
            },
          ],
          isError: true,
        };
      }
    },
  );
}
