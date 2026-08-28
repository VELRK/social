import type { Response } from "express";
import { z } from "@ai-business-saas/validation";
import { isMcpToolName } from "@ai-business-saas/mcp-core";
import { businessToolExecutor } from "../../mcp/executor.js";
import { asyncHandler, success, type AuthenticatedRequest } from "../../shared/utils.js";
import { getTenantId } from "../../app/middleware/tenant-scope.js";

const invokeSchema = z.object({
  tool: z.string().min(1),
  args: z.record(z.unknown()).optional(),
  customerId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
  sessionId: z.string().uuid().optional(),
});

export class McpController {
  listTools = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
    const { MCP_TOOLS } = await import("@ai-business-saas/mcp-core");
    success(res, MCP_TOOLS);
  });

  invokeTool = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const input = invokeSchema.parse(req.body);
    if (!isMcpToolName(input.tool)) {
      res.status(400).json({
        success: false,
        error: { code: "UNKNOWN_TOOL", message: `Unknown tool: ${input.tool}` },
      });
      return;
    }

    const result = await businessToolExecutor.invoke(
      {
        tenantId: getTenantId(req),
        customerId: input.customerId,
        conversationId: input.conversationId,
        sessionId: input.sessionId,
        userId: req.auth?.user.id,
      },
      input.tool,
      input.args ?? {}
    );

    if (!result.success) {
      res.status(400).json({
        success: false,
        error: { code: "TOOL_FAILED", message: result.error ?? "Tool execution failed" },
      });
      return;
    }

    success(res, result);
  });
}
