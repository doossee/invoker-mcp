import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { InvokerService } from "../services/invoker-service.js";

export function registerEnvTools(server: McpServer, service: InvokerService) {
  server.registerTool(
    "invoker_list_environments",
    {
      title: "List Environments",
      description:
        "List all environments with their variables. Shows which environment is currently active. Use this to see available environments before switching or setting variables.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const envs = service.listEnvironments();
      return {
        content: [{ type: "text", text: JSON.stringify(envs, null, 2) }],
      };
    },
  );

  server.registerTool(
    "invoker_set_variable",
    {
      title: "Set Variable",
      description:
        "Set an environment variable in the active environment. The variable will be used to resolve {{name}} placeholders in subsequent requests.",
      inputSchema: {
        name: z.string().describe("Variable name (e.g. 'baseUrl', 'sessionSecret')"),
        value: z.string().describe("Variable value"),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    async ({ name, value }) => {
      service.setVariable(name, value);
      return {
        content: [{ type: "text", text: `Set {{${name}}} = "${value}"` }],
      };
    },
  );

  server.registerTool(
    "invoker_switch_environment",
    {
      title: "Switch Environment",
      description:
        "Switch the active environment by name or index. All subsequent variable resolution will use the new environment's values.",
      inputSchema: {
        environment: z
          .string()
          .describe("Environment name (e.g. 'dev', 'stage', 'production') or numeric index"),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    async ({ environment }) => {
      try {
        const idx = parseInt(environment);
        if (!isNaN(idx)) {
          service.switchEnvironment(idx);
        } else {
          service.switchEnvironment(environment);
        }
        const envs = service.listEnvironments();
        const active = envs.find((e) => e.active);
        return {
          content: [
            {
              type: "text",
              text: `Switched to environment: ${active?.name ?? environment}`,
            },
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
    "invoker_add_environment",
    {
      title: "Add Environment",
      description: "Create a new environment with optional initial variables.",
      inputSchema: {
        name: z.string().describe("Environment name (e.g. 'production')"),
        variables: z
          .record(z.string())
          .optional()
          .describe("Initial variables as key-value pairs"),
      },
      annotations: { readOnlyHint: false },
    },
    async ({ name, variables }) => {
      service.addEnvironment(name, variables);
      return {
        content: [
          {
            type: "text",
            text: `Created environment: ${name}${variables ? ` with ${Object.keys(variables).length} variables` : ""}`,
          },
        ],
      };
    },
  );
}
