import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/utils/cn";

const controlBase =
  "w-full min-w-0 rounded-lg border border-line bg-[#0a0c11] px-3 text-[13px] text-ink " +
  "placeholder:text-ink-3 transition-[border-color,box-shadow] duration-150 " +
  "hover:border-line-strong focus:border-brand/70 focus:ring-3 focus:ring-brand/15 focus:outline-none " +
  "disabled:cursor-not-allowed disabled:opacity-60";

const errorRing = "border-danger/60 focus:border-danger focus:ring-danger/15";

export interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({ label, htmlFor, hint, error, required, children, className }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label
          htmlFor={htmlFor}
          className="text-[12px] font-medium tracking-[0.01em] text-ink-2"
        >
          {label}
          {required && (
            <span className="ml-1 text-danger/80" aria-hidden>
              *
            </span>
          )}
        </label>
        {hint && <span className="text-[11.5px] text-ink-3">{hint}</span>}
      </div>
      {children}
      {error && (
        <p className="text-[11.5px] leading-relaxed text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  mono?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid, mono, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(controlBase, "h-9.5", mono && "font-mono text-[12.5px]", invalid && errorRing, className)}
      {...rest}
    />
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  mono?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid, mono, ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        controlBase,
        "py-2.5 leading-relaxed",
        mono && "font-mono text-[12.5px] leading-[1.6]",
        invalid && errorRing,
        className,
      )}
      {...rest}
    />
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, invalid, children, ...rest },
  ref,
) {
  return (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(controlBase, "h-9.5 cursor-pointer pr-8", invalid && errorRing, className)}
      {...rest}
    >
      {children}
    </select>
  );
});

/** Inline labelled input: wraps Input with a Field for simple forms. */
export function LabeledInput({
  label,
  hint,
  error,
  required,
  inputProps,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  inputProps?: InputProps;
  className?: string;
}) {
  const id = useId();
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      required={required}
      className={className}
    >
      <Input id={id} invalid={Boolean(error)} {...inputProps} />
    </Field>
  );
}
