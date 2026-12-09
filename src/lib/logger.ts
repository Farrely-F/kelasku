import "server-only";
import pino from "pino";

/** Log terstruktur (JSON, satu baris per kejadian). Level via LOG_LEVEL. Kolom sensitif disamarkan. */
export const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === "production" ? "info" : "debug"),
  base: { app: "kelasku" },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: { paths: ["password", "*.password", "token", "*.token", "authorization", "cookie", "secret"], censor: "[redacted]" },
});

export const log = (scope: string) => logger.child({ scope });
