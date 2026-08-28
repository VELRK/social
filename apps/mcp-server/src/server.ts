import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createLogger } from "@ai-business-saas/logger";
import {
  MCP_TOOLS,
  toolInputSchemas,
  type McpToolName,
} from "@ai-business-saas/mcp-core";
import { businessToolExecutor } from "@ai-business-saas/api/mcp";

const log = createLogger({ module: "mcp-server" });

function getTenantId(): string {
  const tenantId = process.env.MCP_TENANT_ID;
  if (!tenantId) {
    throw new Error("MCP_TENANT_ID environment variable is required");
  }
  return tenantId;
}

export async function startMcpServer() {
  const tenantId = getTenantId();
  const customerId = process.env.MCP_CUSTOMER_ID ?? null;
  const conversationId = process.env.MCP_CONVERSATION_ID ?? null;

  const server = new McpServer({
    name: "ai-business-saas",
    version: "0.1.0",
  });

  for (const tool of MCP_TOOLS) {
    const name = tool.name as McpToolName;
    const schema = toolInputSchemas[name];

    server.tool(tool.name, tool.description, schema.shape, async (args) => {
      const result = await businessToolExecutor.invoke(
        { tenantId, customerId, conversationId },
        tool.name,
        args as Record<string, unknown>
      );

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    });
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);

  log.info("MCP server started (stdio)", { tenantId });
}

startMcpServer().catch((err) => {
  log.error("MCP server failed", { error: String(err) });
  process.exit(1);
});
