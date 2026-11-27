"use client";

import { useActionState } from "react";
import { saveGoal } from "@/app/(app)/dashboard-actions";
import { FormStatus, type FormState } from "@/components/ui/form-status";
import { centsToInput } from "@/lib/money";

export function GoalForm({ goal }: { goal: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveGoal, {});
  return (
    <details>
      <summary className="cursor-pointer py-2 font-medium text-brand">Editar meta</summary>
      <form key={`${goal}-${state.values?.goal}`} action={action} className="flex flex-wrap items-end gap-2">
        <label className="space-y-1">
          <span className="block text-sm font-medium">Meta do mês (R$)</span>
          <input name="goal" inputMode="decimal" className="input !w-40" defaultValue={state.values?.goal ?? centsToInput(goal)} />
        </label>
        <button type="submit" className="btn-secondary" disabled={pending}>
          Salvar meta
        </button>
      </form>
      <FormStatus state={state} />
    </details>
  );
}
