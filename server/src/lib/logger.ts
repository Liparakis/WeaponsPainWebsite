const REDACTED_KEY_PATTERN = /(authorization|cookie|pass(word)?|secret|token|api[-_]?key|session)/i;

function sanitize(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: process.env.NODE_ENV === "production" ? undefined : value.stack
    };
  }

  if (!value || typeof value !== "object") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((entry) => sanitize(entry, seen));
  }

  if (seen.has(value)) {
    return "[Circular]";
  }

  seen.add(value);

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      REDACTED_KEY_PATTERN.test(key) ? "[REDACTED]" : sanitize(entry, seen)
    ])
  );
}

function write(level: "error" | "info" | "warn", event: string, context?: unknown): void {
  const payload = {
    level,
    event,
    timestamp: new Date().toISOString(),
    ...(context !== undefined ? { context: sanitize(context) } : {})
  };

  const serialized = JSON.stringify(payload);
  if (level === "error") {
    console.error(serialized);
    return;
  }

  console.log(serialized);
}

export const logger = {
  error(event: string, context?: unknown): void {
    write("error", event, context);
  },
  info(event: string, context?: unknown): void {
    write("info", event, context);
  },
  warn(event: string, context?: unknown): void {
    write("warn", event, context);
  }
};
