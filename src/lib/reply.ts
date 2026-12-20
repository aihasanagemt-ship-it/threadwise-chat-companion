const REPLY_KEYS = ["reply", "output", "response", "text", "message", "answer", "content"];

function fromValue(value: unknown, depth: number): string | null {
  if (depth > 4) return null;
  if (typeof value === "string") {
    const text = value.trim();
    return text ? text : null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = fromValue(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of REPLY_KEYS) {
      const found = fromValue(record[key], depth + 1);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Pulls the assistant's reply out of whatever the n8n webhook answered with:
 * plain text, or JSON holding the text under a common key, optionally wrapped in a list.
 */
export function extractReply(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return text;
  }
  if (typeof parsed === "number" || typeof parsed === "boolean") return String(parsed);
  return fromValue(parsed, 0);
}
