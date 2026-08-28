export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogContext {
  requestId?: string;
  tenantId?: string;
  userId?: string;
  aiSessionId?: string;
  [key: string]: unknown;
}

export interface Logger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
  child(context: LogContext): Logger;
}

function formatLog(
  level: LogLevel,
  message: string,
  context?: LogContext
): string {
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    message,
    ...context,
  });
}

export function createLogger(baseContext: LogContext = {}): Logger {
  const log =
    (level: LogLevel) =>
    (message: string, context?: LogContext): void => {
      const output = formatLog(level, message, { ...baseContext, ...context });
      if (level === "error") {
        console.error(output);
      } else if (level === "warn") {
        console.warn(output);
      } else {
        console.log(output);
      }
    };

  return {
    debug: log("debug"),
    info: log("info"),
    warn: log("warn"),
    error: log("error"),
    child: (context: LogContext) =>
      createLogger({ ...baseContext, ...context }),
  };
}

export const logger = createLogger();
