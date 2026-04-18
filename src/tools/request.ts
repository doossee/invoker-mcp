import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { InvokerService } from "../services/invoker-service.js";

export function registerRequestTools(server: McpServer, service: InvokerService) {
  server.registerTool(
    "invoker_read_request",
    {
      title: "Read Request",
      description:
        "Read and parse an .ivk file. Returns the parsed request with method, URL, headers, body, directives, and scripts. Use this to inspect what a request does before sending it.",
      inputSchema: {
        file_path: z.string().describe("Path to the .ivk file"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ file_path }) => {
      try {
        const request = service.readRequest(file_path);
        return {
          content: [{ type: "text", text: JSON.stringify(request, null, 2) }],
        };
      } catch (e) {
        return {
          content: [{ type: "text", text: `Error: ${(e as Error).message}` }],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    "invoker_create_request",
    {
      title: "Create Request",
      description:
        "Create a new .ivk request file. Specify the HTTP method, URL, and optionally headers, body, auth, scripts. The file is written to disk in .ivk format.",
      inputSchema: {
        file_path: z.string().describe("Path where the .ivk file should be created"),
        method: z
          .enum(["GET", "POST", "PUT", "PATCH", "DELETE"])
          .describe("HTTP method"),
        url: z.string().describe("Request URL (can contain {{variables}})"),
        name: z.string().optional().describe("Request name (@name directive)"),
        description: z
          .string()
          .optional()
          .describe("Request description (@description directive)"),
        headers: z
          .record(z.string())
          .optional()
          .describe("HTTP headers as key-value pairs"),
        body: z.string().optional().describe("Request body (usually JSON)"),
        auth: z
          .string()
          .optional()
          .describe("Auth directive (e.g. 'bearer {{token}}', 'basic user pass', 'none')"),
        pre_script: z
          .string()
          .optional()
          .describe("JavaScript pre-request script"),
        post_script: z
          .string()
          .optional()
          .describe("JavaScript post-response script (can extract values with ivk.env.set)"),
        test_script: z
          .string()
          .optional()
          .describe("JavaScript test assertions"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ file_path, method, url, name, description, headers, body, auth, pre_script, post_script, test_script }) => {
      try {
        const content = service.createRequest(file_path, {
          method,
          url,
          name,
          description,
          headers,
          body,
          auth,
          preScript: pre_script,
          postScript: post_script,
          testScript: test_script,
        });
        return {
          content: [
            { type: "text", text: `Created ${file_path}:\n\n${content}` },
          ],
        };
      } catch (e) {
        return {
          content: [{ type: "text", text: `Error: ${(e as Error).message}` }],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    "invoker_send_request",
    {
      title: "Send Request",
      description:
        "Execute an HTTP request from an .ivk file or inline params. Resolves {{variables}} from the active environment, runs pre/post scripts, and returns the full response with status, headers, body, test results, and console logs.",
      inputSchema: {
        file_path: z
          .string()
          .optional()
          .describe("Path to an .ivk file to execute. If omitted, use inline params."),
        method: z
          .enum(["GET", "POST", "PUT", "PATCH", "DELETE"])
          .optional()
          .describe("HTTP method (when not using file_path)"),
        url: z.string().optional().describe("Request URL (when not using file_path)"),
        headers: z
          .record(z.string())
          .optional()
          .describe("HTTP headers (when not using file_path)"),
        body: z.string().optional().describe("Request body (when not using file_path)"),
      },
      annotations: { readOnlyHint: false, openWorldHint: true },
    },
    async ({ file_path, method, url, headers, body }) => {
      try {
        let result;
        if (file_path) {
          result = await service.sendRequestByPath(file_path);
        } else if (method && url) {
          const { parseIvk } = await import("ivkjs");
          const lines = [`${method} ${url}`];
          if (headers) {
            for (const [k, v] of Object.entries(headers)) lines.push(`${k}: ${v}`);
          }
          if (body) {
            lines.push("");
            lines.push(body);
          }
          const request = parseIvk(lines.join("\n"));
          result = await service.sendRequest(request);
        } else {
          return {
            content: [{ type: "text", text: "Error: provide either file_path or method+url" }],
            isError: true,
          };
        }

        const output = {
          status: result.response.status,
          time_ms: result.response.time,
          size_bytes: result.response.size,
          headers: result.response.headers,
          body: result.response.body,
          error: result.response.error ?? null,
          tests: result.testResults.map((t) => ({
            name: t.name,
            passed: t.passed,
            error: t.error ?? null,
          })),
          logs: result.logs,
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
