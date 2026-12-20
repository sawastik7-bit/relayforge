import { useCallback, useId, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Wand2 } from "lucide-react";
import { Button } from "./Button";
import { Textarea } from "./Input";
import { cn } from "@/utils/cn";
import { formatJson, parseJsonObject, payloadBytes, MAX_PAYLOAD_BYTES } from "@/utils/json";

export interface JsonEditorProps {
  value: string;
  onChange: (value: string, parsed: Record<string, unknown> | null) => void;
  label: string;
  placeholder?: string;
  rows?: number;
}

/**
 * JSON payload editor with live validation, formatting and size feedback.
 * Validation runs on every keystroke against the same parser the submit path
 * uses, so the message the user sees is the message that blocks submission.
 */
export function JsonEditor({ value, onChange, label, placeholder, rows = 14 }: JsonEditorProps) {
  const id = useId();
  const [touched, setTouched] = useState(false);

  const parsed = useMemo(() => parseJsonObject(value), [value]);
  const bytes = useMemo(() => payloadBytes(value), [value]);
  const tooLarge = bytes > MAX_PAYLOAD_BYTES;
  const showError = touched && value.trim().length > 0 && !parsed.ok;

  const handleChange = useCallback(
    (next: string) => {
      const result = parseJsonObject(next);
      onChange(next, result.ok && result.value ? result.value : null);
    },
    [onChange],
  );

  const handleFormat = useCallback(() => {
    const formatted = formatJson(value);
    if (formatted.ok) handleChange(formatted.text);
  }, [value, handleChange]);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-[12px] font-medium text-ink-2">
          {label}
        </label>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1 text-[11px]",
              parsed.ok ? "text-ok/90" : value.trim() ? "text-danger" : "text-ink-3",
            )}
          >
            {parsed.ok ? (
              <>
                <CheckCircle2 className="h-3 w-3" /> Valid JSON
              </>
            ) : value.trim() ? (
              <>
                <AlertCircle className="h-3 w-3" /> Invalid
              </>
            ) : (
              "Empty"
            )}
          </span>
          <span className={cn("font-mono text-[10.5px]", tooLarge ? "text-danger" : "text-ink-3")}>
            {bytes} B
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleFormat}
            disabled={!parsed.ok}
            title="Reformat JSON with 2-space indentation"
          >
            <Wand2 className="h-3 w-3" />
            Format
          </Button>
        </div>
      </div>

      <Textarea
        id={id}
        value={value}
        rows={rows}
        spellCheck={false}
        mono
        invalid={showError || tooLarge}
        placeholder={placeholder ?? '{\n  "example": "value"\n}'}
        onBlur={() => setTouched(true)}
        onChange={(event) => handleChange(event.target.value)}
        className="min-h-[180px] resize-y bg-[#080a0f] leading-[1.65]"
        aria-describedby={`${id}-status`}
      />

      <div id={`${id}-status`} className="min-h-[16px] text-[11.5px]">
        {tooLarge && (
          <p className="text-danger" role="alert">
            Payload exceeds {Math.round(MAX_PAYLOAD_BYTES / 1024)} KB. Trim it before sending.
          </p>
        )}
        {!tooLarge && showError && (
          <p className="text-danger" role="alert">
            {parsed.error}
            {parsed.line ? ` (line ${parsed.line})` : ""}
          </p>
        )}
        {!tooLarge && !showError && parsed.ok && (
          <p className="text-ink-3">Object with {Object.keys(parsed.value ?? {}).length} top-level keys.</p>
        )}
      </div>
    </div>
  );
}
