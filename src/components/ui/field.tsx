import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

interface Common {
  label: string;
  name: string;
  hint?: ReactNode;
  error?: string;
}

function Wrapper({ label, name, hint, error, children }: Common & { children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="block font-medium">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const describedBy = ({ name, hint, error }: Common) =>
  [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;

export function Field(props: Common & InputHTMLAttributes<HTMLInputElement>) {
  const { label, hint, error, ...input } = props;
  return (
    <Wrapper label={label} name={props.name} hint={hint} error={error}>
      <input
        id={props.name}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(props)}
        {...input}
      />
    </Wrapper>
  );
}

export function TextArea(props: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { label, hint, error, ...input } = props;
  return (
    <Wrapper label={label} name={props.name} hint={hint} error={error}>
      <textarea
        id={props.name}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(props)}
        {...input}
      />
    </Wrapper>
  );
}
