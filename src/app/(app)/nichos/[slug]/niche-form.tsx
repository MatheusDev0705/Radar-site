"use client";

import { useActionState, useState } from "react";
import { TextArea } from "@/components/ui/field";
import { FormStatus, type FormState } from "@/components/ui/form-status";
import { renderMessage, type MessageValues } from "@/lib/whatsapp";
import { saveNiche } from "./actions";

function MessageField({
  index,
  initial,
  error,
  sample,
}: {
  index: number;
  initial: string;
  error?: string;
  sample: MessageValues;
}) {
  const [text, setText] = useState(initial);
  return (
    <div className="space-y-2">
      <TextArea
        label={`Mensagem ${index + 1}`}
        name={`message_${index}`}
        rows={9}
        maxLength={1000}
        error={error}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <details>
        <summary className="cursor-pointer py-2 font-medium text-brand">Ver exemplo</summary>
        <p className="whitespace-pre-wrap rounded-xl bg-brand-soft p-3">{renderMessage(text, sample)}</p>
      </details>
    </div>
  );
}

export function NicheForm({
  slug,
  messages,
  services,
  sample,
}: {
  slug: string;
  messages: string[];
  services: string[];
  sample: MessageValues;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    saveNiche.bind(null, slug),
    {},
  );

  return (
    // A chave recria os campos após erro, salvamento ou volta ao padrão.
    <form
      key={JSON.stringify([state.values, messages, services])}
      action={action}
      className="space-y-4"
    >
      <div className="card space-y-4">
        <h2 className="text-lg font-bold">Mensagens de WhatsApp</h2>
        <p className="text-sm text-muted">
          Variáveis: {"{empresa}, {bairro}, {cidade}, {meu_nome}, {link_previa} e {assinatura}"}. Um
          trecho entre [[ ]] some quando falta o dado.
        </p>
        {messages.map((message, index) => (
          <MessageField
            key={index}
            index={index}
            initial={state.values?.[`message_${index}`] ?? message}
            error={state.errors?.[`message_${index}`]}
            sample={sample}
          />
        ))}
      </div>
      <div className="card">
        <TextArea
          label="Serviços padrão do site (um por linha)"
          name="services"
          rows={8}
          error={state.errors?.services}
          defaultValue={state.values?.services ?? services.join("\n")}
        />
      </div>
      <FormStatus state={state} />
      <button type="submit" className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
