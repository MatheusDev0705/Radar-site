"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui/field";
import { FormStatus, type FormState } from "@/components/ui/form-status";
import { signIn } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action} className="space-y-4">
      <Field
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
      />
      <Field label="Senha" name="password" type="password" autoComplete="current-password" required />
      <FormStatus state={state} />
      <button type="submit" className="btn w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
