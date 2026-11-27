export interface FormState {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  /** O que foi digitado, para não apagar o formulário quando há erro. */
  values?: Record<string, string>;
}

export function FormStatus({ state }: { state: FormState }) {
  return (
    <p
      role="status"
      aria-live="polite"
      className={
        state.message
          ? `rounded-xl px-3 py-2 font-medium ${state.ok ? "bg-brand-soft text-brand-dark" : "bg-danger-soft text-danger"}`
          : "sr-only"
      }
    >
      {state.message}
    </p>
  );
}
