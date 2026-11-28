"use client";

import { Copy, Download, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";
import { saveSite } from "@/app/(app)/sites/actions";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { pendingFields } from "@/lib/site/defaults";
import { singleFile, zipFile, type ImageFile } from "@/lib/site/download";
import { lovablePrompt } from "@/lib/site/lovable";
import { renderSite } from "@/lib/site/render";
import { FONTS, FONT_KEYS, PALETTES, PALETTE_KEYS } from "@/lib/site/styles";
import type { SiteContent } from "@/lib/site/types";
import { normalizeText } from "@/lib/text";
import { ListField, TextField } from "./fields";
import { PreviewFrame } from "./preview-frame";
import { resizeImage } from "./resize-image";

const SECTION_LABELS: Record<keyof SiteContent["sections"], string> = {
  services: "Serviços",
  steps: "Como funciona",
  about: "Sobre a empresa",
  gallery: "Fotos",
  visit: "Endereço e horário",
  map: "Mapa",
};

function Group({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="card !p-0" open={open}>
      <summary className="flex min-h-12 cursor-pointer items-center px-4 font-bold">{title}</summary>
      <div className="space-y-4 border-t border-line p-4">{children}</div>
    </details>
  );
}

/** Telefone digitado livremente; o conteúdo guarda só números válidos. */
function PhoneField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [typed, setTyped] = useState(value ? formatPhone(value) : "");
  const invalid = typed.trim() !== "" && !normalizePhone(typed);
  return (
    <div>
      <TextField
        label={label}
        inputMode="tel"
        value={typed}
        onChange={(next) => {
          setTyped(next);
          onChange(normalizePhone(next)?.national ?? "");
        }}
      />
      {invalid && <p className="text-sm text-danger">Número incompleto ou inválido.</p>}
    </div>
  );
}

export function SiteEditor({
  siteId,
  initial,
  assetBase,
}: {
  siteId: string;
  initial: SiteContent;
  /** Começo do endereço público das imagens. */
  assetBase: string;
}) {
  const [content, setContent] = useState(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [tab, setTab] = useState<"edit" | "view">("edit");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState("");
  const [pending, startTransition] = useTransition();
  const dirty = JSON.stringify(content) !== saved;

  const set = <K extends keyof SiteContent>(key: K, value: SiteContent[K]) =>
    setContent((c) => ({ ...c, [key]: value }));
  const text = (key: keyof SiteContent & string, label: string, maxLength: number, multiline = false) => (
    <TextField
      label={label}
      maxLength={maxLength}
      multiline={multiline}
      value={content[key] as string}
      onChange={(v) => set(key, v as never)}
    />
  );
  const formText = (key: "title" | "help" | "listLabel" | "fieldLabel" | "fieldPlaceholder" | "button", label: string, max: number) => (
    <TextField
      label={label}
      maxLength={max}
      value={content.form[key]}
      onChange={(v) => set("form", { ...content.form, [key]: v })}
    />
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const assets = useMemo(
    () => ({
      logo: content.logo ? assetBase + content.logo : null,
      photos: content.photos.map((p) => assetBase + p),
    }),
    [content.logo, content.photos, assetBase],
  );
  const html = useMemo(() => renderSite(content, { assets }), [content, assets]);
  const missing = pendingFields(content);

  function save() {
    setMessage(null);
    const snapshot = content;
    startTransition(async () => {
      const result = await saveSite(siteId, snapshot);
      if (result.ok) setSaved(JSON.stringify(snapshot));
      setMessage({ ok: result.ok, text: result.ok ? "Site salvo." : result.message });
    });
  }

  async function upload(files: File[], kind: "logo" | "photos") {
    setMessage(null);
    try {
      for (const [index, file] of files.entries()) {
        setBusy(`Enviando imagem ${index + 1} de ${files.length}…`);
        const blob = await resizeImage(file, kind === "logo" ? 600 : 1600);
        const response = await fetch(`/api/sites/${siteId}/images`, {
          method: "POST",
          headers: { "content-type": blob.type },
          body: blob,
        });
        const data = (await response.json()) as { path?: string; error?: string };
        if (!data.path) throw new Error(data.error ?? "Não deu para enviar a imagem.");
        const path = data.path;
        setContent((c) =>
          kind === "logo" ? { ...c, logo: path } : { ...c, photos: [...c.photos, path].slice(0, 8) },
        );
      }
      setMessage({ ok: true, text: "Imagem enviada. Salve o site para guardar." });
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    }
    setBusy("");
  }

  async function download(kind: "html" | "zip") {
    setMessage(null);
    setBusy("Preparando o arquivo…");
    try {
      const load = async (url: string): Promise<ImageFile> => {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Não deu para baixar uma das imagens.");
        return {
          bytes: new Uint8Array(await response.arrayBuffer()),
          type: response.headers.get("content-type") ?? "image/webp",
        };
      };
      const images = {
        logo: assets.logo ? await load(assets.logo) : null,
        photos: await Promise.all(assets.photos.map(load)),
      };
      const data = kind === "html" ? singleFile(content, images) : zipFile(content, images);
      const url = URL.createObjectURL(
        new Blob([data as BlobPart], { type: kind === "html" ? "text/html" : "application/zip" }),
      );
      const slug = normalizeText(content.name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
      Object.assign(document.createElement("a"), {
        href: url,
        download: kind === "html" ? "index.html" : `${slug}.zip`,
      }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    }
    setBusy("");
  }

  async function copyPrompt() {
    const value = lovablePrompt(content);
    setPrompt(value);
    try {
      await navigator.clipboard.writeText(value);
      setMessage({ ok: true, text: "Prompt copiado." });
    } catch {
      setMessage({ ok: false, text: "Não deu para copiar. Selecione o texto abaixo." });
    }
  }

  return (
    <div className="space-y-4">
      {missing.length > 0 && (
        <div className="rounded-xl bg-signal-soft p-3">
          <p className="font-semibold">Falta preencher (aparece marcado no site):</p>
          <ul className="list-disc pl-5">
            {missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex gap-2 lg:hidden">
        {(
          [
            ["edit", "Editar"],
            ["view", "Ver site"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            className={tab === key ? "btn flex-1" : "btn-secondary flex-1"}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className={`space-y-3 ${tab === "edit" ? "" : "hidden lg:block"}`}>
          <Group title="Dados da empresa" open>
            {text("name", "Nome", 120)}
            <PhoneField label="WhatsApp da empresa" value={content.whatsapp} onChange={(v) => set("whatsapp", v)} />
            <PhoneField label="Telefone fixo" value={content.phone} onChange={(v) => set("phone", v)} />
            {text("address", "Endereço (rua e número)", 200)}
            {text("neighborhood", "Bairro", 120)}
            {text("city", "Cidade", 120)}
            {text("instagram", "Instagram (endereço completo)", 200)}
            {text("facebook", "Facebook (endereço completo)", 200)}
            <ListField
              legend="Horário"
              items={content.hours}
              fields={[
                { key: "days", label: "Dias", maxLength: 60 },
                { key: "time", label: "Horário (ex.: 8h às 18h)", maxLength: 60 },
              ]}
              empty={{ days: "", time: "" }}
              max={7}
              onChange={(v) => set("hours", v)}
            />
          </Group>

          <Group title="Textos">
            {text("headline", "Título principal", 120)}
            {text("subheadline", "Frase de apoio", 240, true)}
            {text("about", "Sobre a empresa", 1200, true)}
            <ListField
              legend="Passo"
              items={content.steps}
              fields={[
                { key: "title", label: "Título", maxLength: 60 },
                { key: "text", label: "Explicação", maxLength: 200 },
              ]}
              empty={{ title: "", text: "" }}
              max={6}
              onChange={(v) => set("steps", v)}
            />
          </Group>

          <Group title="Formulário do WhatsApp">
            {formText("title", "Pergunta", 80)}
            {formText("help", "Ajuda", 200)}
            <TextField
              label="Opções (uma por linha)"
              multiline
              value={content.form.options.join("\n")}
              onChange={(v) =>
                set("form", { ...content.form, options: v.split("\n").slice(0, 14).map((o) => o.slice(0, 60)) })
              }
            />
            {formText("listLabel", "Frase antes das opções, na mensagem", 60)}
            {formText("fieldLabel", "Campo de texto", 60)}
            {formText("fieldPlaceholder", "Exemplo no campo", 60)}
            {formText("button", "Texto do botão", 50)}
          </Group>

          <Group title="Serviços">
            <ListField
              legend="Serviço"
              items={content.services}
              fields={[
                { key: "name", label: "Nome", maxLength: 80 },
                { key: "description", label: "Descrição (opcional)", maxLength: 240 },
              ]}
              empty={{ name: "", description: "" }}
              max={20}
              onChange={(v) => set("services", v)}
            />
          </Group>

          <Group title="Aparência">
            <fieldset className="space-y-2">
              <legend className="font-semibold">Cores</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PALETTE_KEYS.map((key) => (
                  <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 has-checked:border-brand has-checked:bg-brand-soft">
                    <input type="radio" name="palette" className="sr-only" checked={content.palette === key} onChange={() => set("palette", key)} />
                    <span aria-hidden className="size-5 shrink-0 rounded-full border border-line" style={{ background: key === "custom" ? content.customColor : PALETTES[key].primary }} />
                    <span className="text-sm font-medium">{key === "custom" ? "Cor própria" : PALETTES[key].name}</span>
                  </label>
                ))}
              </div>
              {content.palette === "custom" && (
                <label className="flex items-center gap-3">
                  Escolha a cor
                  <input type="color" className="h-11 w-16" value={content.customColor} onChange={(e) => set("customColor", e.target.value)} />
                </label>
              )}
            </fieldset>
            <label className="block space-y-1">
              <span className="font-semibold">Fontes</span>
              <select className="input" value={content.fonts} onChange={(e) => set("fonts", e.target.value as SiteContent["fonts"])}>
                {FONT_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {FONTS[key].name}: {FONTS[key].display} e {FONTS[key].body}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="grid grid-cols-2">
              <legend className="font-semibold">Seções</legend>
              {(Object.keys(SECTION_LABELS) as (keyof SiteContent["sections"])[]).map((key) => (
                <label key={key} className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" className="size-5 accent-brand" checked={content.sections[key]} onChange={(e) => set("sections", { ...content.sections, [key]: e.target.checked })} />
                  {SECTION_LABELS[key]}
                </label>
              ))}
            </fieldset>
          </Group>

          <Group title="Logo e fotos">
            <label className="block space-y-1">
              <span className="font-semibold">Logo</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="input" onChange={(e) => { void upload([...(e.target.files ?? [])], "logo"); e.target.value = ""; }} />
            </label>
            {content.logo && (
              <button type="button" className="btn-secondary text-sm" onClick={() => set("logo", null)}>
                <Trash2 aria-hidden className="size-4" /> Remover logo
              </button>
            )}
            <label className="block space-y-1">
              <span className="font-semibold">Fotos (até 8)</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="input" disabled={content.photos.length >= 8} onChange={(e) => { void upload([...(e.target.files ?? [])].slice(0, 8 - content.photos.length), "photos"); e.target.value = ""; }} />
            </label>
            <ul className="grid grid-cols-3 gap-2">
              {content.photos.map((path, index) => (
                <li key={path} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={assetBase + path} alt={`Foto ${index + 1}`} className="aspect-square w-full rounded-lg object-cover" />
                  <button type="button" className="btn-secondary absolute top-1 right-1 !px-3" aria-label={`Remover foto ${index + 1}`} onClick={() => set("photos", content.photos.filter((p) => p !== path))}>
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </Group>

          <Group title="Baixar ou levar para o Lovable">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={() => void download("html")}>
                <Download aria-hidden className="size-4" /> index.html
              </button>
              <button type="button" className="btn-secondary" onClick={() => void download("zip")}>
                <Download aria-hidden className="size-4" /> .zip com imagens
              </button>
              <button type="button" className="btn-secondary" onClick={() => void copyPrompt()}>
                <Copy aria-hidden className="size-4" /> Prompt do Lovable
              </button>
            </div>
            <p className="text-sm text-muted">
              Os arquivos saem sem a faixa de prévia e sem o contador, prontos para Netlify, Vercel
              ou GitHub Pages.
            </p>
            {prompt && (
              <textarea className="input text-sm" rows={10} readOnly aria-label="Prompt para o Lovable" value={prompt} />
            )}
          </Group>
        </div>

        <div className={`lg:sticky lg:top-4 ${tab === "view" ? "" : "hidden lg:block"}`}>
          <PreviewFrame html={html} />
        </div>
      </div>

      <div className="sticky bottom-16 z-30 space-y-2 rounded-2xl border border-line bg-surface p-2 shadow-lg md:bottom-2">
        {(message || busy) && (
          <p role="status" className={`rounded-xl px-3 py-2 font-medium ${message && !message.ok && !busy ? "bg-danger-soft text-danger" : "bg-brand-soft"}`}>
            {busy || message?.text}
          </p>
        )}
        <button type="button" className="btn w-full" disabled={pending || !dirty || Boolean(busy)} onClick={save}>
          {pending ? "Salvando…" : dirty ? "Salvar site" : "Tudo salvo"}
        </button>
      </div>
    </div>
  );
}
