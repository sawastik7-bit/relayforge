/** JSON helpers for the payload editor. Nothing here talks to the network. */

export interface JsonParseResult {
  ok: boolean;
  value?: Record<string, unknown>;
  error?: string;
  line?: number;
}

export function parseJsonObject(text: string): JsonParseResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, error: "Payload is empty" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON";
    const lineMatch = /position (\d+)/.exec(message);
    let line: number | undefined;
    if (lineMatch?.[1]) {
      const position = Number(lineMatch[1]);
      line = trimmed.slice(0, position).split("\n").length;
    }
    return { ok: false, error: message, ...(line ? { line } : {}) };
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Payload must be a JSON object (not an array or a primitive)" };
  }

  return { ok: true, value: parsed as Record<string, unknown> };
}

export function formatJson(text: string): { ok: boolean; text: string; error?: string } {
  const result = parseJsonObject(text);
  if (!result.ok || !result.value) {
    return { ok: false, text, ...(result.error ? { error: result.error } : {}) };
  }
  return { ok: true, text: JSON.stringify(result.value, null, 2) };
}

export const MAX_PAYLOAD_BYTES = 100 * 1024;

export function payloadBytes(text: string): number {
  return new TextEncoder().encode(text).length;
}
