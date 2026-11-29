"use client";

import { Check, MessageCircle, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { registerMessage } from "@/app/(app)/crm-actions";
import type { Business } from "@/lib/business";
import { whatsappUrl } from "@/lib/links";
import { formatPhone } from "@/lib/phone";
import { renderMessage } from "@/lib/whatsapp";
import { useContact } from "./contact-provider";

export function WhatsAppButton({
  business,
  phone,
  city,
  onLead,
}: {
  business: Business;
  phone: Business["phones"][number];
  city: string;
  /** Avisa a tela de que a empresa entrou no CRM ou mudou de etapa. */
  onLead: (leadId: string, sent: boolean) => void;
}) {
  const contact = useContact();
  const dialog = useRef<HTMLDialogElement>(null);
  const [variant, setVariant] = useState(0);
  const [text, setText] = useState("");
  const [step, setStep] = useState<"write" | "confirm" | "done">("write");
  const [error, setError] = useState("");

  const templates = contact.niches[business.niche_slug]?.messages ?? [];
  const render = (index: number) =>
    renderMessage(templates[index] ?? "", {
      empresa: business.name,
      bairro: business.neighborhood ?? "",
      cidade: city,
      meu_nome: contact.sender.name,
      assinatura: contact.sender.signature,
      // Montada no clique, quando o endereço do sistema é conhecido.
      link_previa: business.preview_code
        ? `${window.location.origin}/p/${business.preview_code}`
        : "",
    });
  const choose = (index: number) => {
    setVariant(index);
    setText(render(index));
  };

  function open() {
    // Alterna entre as variações para as mensagens não saírem iguais.
    choose(contact.sentTotal % 3);
    setStep("write");
    setError("");
    dialog.current?.showModal();
  }

  async function register(type: "whatsapp_opened" | "message_sent") {
    const result = await registerMessage(type, { businessId: business.id, variant, text });
    if (!result.ok) return setError(result.message);
    setError("");
    onLead(result.leadId, type === "message_sent");
    if (type === "message_sent") {
      contact.countSent();
      setStep("done");
    }
  }

  const overLimit = contact.sentToday >= contact.dailyLimit;

  return (
    <>
      <button type="button" className="btn" onClick={open}>
        <MessageCircle aria-hidden className="size-5" /> WhatsApp
      </button>
      <dialog
        ref={dialog}
        aria-label={`Mensagem para ${business.name}`}
        className="sheet"
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{business.name}</h2>
              <p className="text-sm text-muted">
                {formatPhone(phone.national)}
                {phone.inferred && " (9 acrescentado)"}
              </p>
            </div>
            <button type="button" className="btn-secondary !px-3" aria-label="Fechar" onClick={() => dialog.current?.close()}>
              <X aria-hidden className="size-5" />
            </button>
          </div>

          {!contact.sender.name ? (
            <p className="rounded-xl bg-signal-soft p-3">
              Toda mensagem diz quem você é. Preencha seu nome em{" "}
              <Link href="/configuracoes" className="font-semibold underline">
                Ajustes
              </Link>
              .
            </p>
          ) : step === "done" ? (
            <div className="flex flex-col items-center gap-4 rounded-2xl bg-brand-soft p-6 text-center">
              {/* Sinal enviado: dois ecos saem do visto. */}
              <span aria-hidden className="relative flex size-16 items-center justify-center">
                <span className="absolute inset-0 rounded-full border-2 border-brand opacity-0 [animation:ping_1.4s_ease-out_2]" />
                <span className="pop flex size-16 items-center justify-center rounded-full bg-brand text-on-brand">
                  <Check className="size-8" strokeWidth={3} />
                </span>
              </span>
              <p role="status" className="font-semibold">
                Envio registrado. A empresa está como Contatado.
              </p>
            </div>
          ) : (
            <>
              {overLimit && (
                <p role="alert" className="rounded-xl bg-signal-soft p-3 font-medium">
                  Você já marcou {contact.sentToday} envios hoje. Seu limite é {contact.dailyLimit}.
                </p>
              )}
              <fieldset className="flex gap-2">
                <legend className="sr-only">Variação da mensagem</legend>
                {templates.map((_, index) => (
                  <label
                    key={index}
                    className="choice flex-1 justify-center !rounded-full text-sm font-semibold"
                  >
                    <input type="radio" className="sr-only" name={`variant-${business.id}`} checked={variant === index} onChange={() => choose(index)} />
                    Texto {index + 1}
                  </label>
                ))}
              </fieldset>
              <label className="block">
                <span className="font-medium">Mensagem</span>
                <textarea className="input mt-1" rows={10} value={text} onChange={(e) => setText(e.target.value)} />
              </label>
              <a
                href={whatsappUrl(phone.national, text)}
                target="_blank"
                rel="noreferrer"
                className="btn w-full"
                onClick={() => {
                  setStep("confirm");
                  void register("whatsapp_opened");
                }}
              >
                Abrir WhatsApp
              </a>
              {step === "confirm" && (
                <div className="space-y-2 rounded-xl border-2 border-signal p-3">
                  <p className="font-bold">Você enviou?</p>
                  <div className="flex gap-2">
                    <button type="button" className="btn flex-1" onClick={() => void register("message_sent")}>
                      Sim, enviei
                    </button>
                    <button type="button" className="btn-secondary flex-1" onClick={() => dialog.current?.close()}>
                      Não
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          {error && <p role="alert" className="font-medium text-danger">{error}</p>}
        </div>
      </dialog>
    </>
  );
}
