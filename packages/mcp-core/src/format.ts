import type { ToolInvokeResult } from "./types.js";

export function formatToolResultsForPrompt(results: ToolInvokeResult[]): string {
  if (results.length === 0) return "No business tools were executed.";

  return results
    .map((r) => {
      if (!r.success) {
        return `Tool ${r.tool} failed: ${r.error ?? "unknown error"}`;
      }
      const payload = JSON.stringify(r.data, null, 2);
      return `Tool ${r.tool} result:\n${payload}`;
    })
    .join("\n\n");
}
