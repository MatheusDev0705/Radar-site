"use client";

import { useActionState, useState } from "react";
import { CityPicker, type City } from "@/components/search/city-picker";
import { Field, TextArea } from "@/components/ui/field";
import { FormStatus, type FormState } from "@/components/ui/form-status";
import { addBusiness } from "./actions";

export function NewBusinessForm({
  categories,
}: {
  categories: { name: string; niches: { slug: string; name: string }[] }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(addBusiness, {});
  const [city, setCity] = useState<City | null>(null);
  const field = (name: string) => ({
    name,
    error: state.errors?.[name],
    defaultValue: state.values?.[name] ?? "",
  });

  return (
    // A chave devolve o que foi digitado depois de um erro.
    <form key={JSON.stringify(state.values)} action={action} className="space-y-4">
      <div className="card space-y-4">
        <Field label="Nome da empresa" maxLength={120} required {...field("name")} />
        <div className="space-y-1">
          <label htmlFor="niche" className="block font-medium">Nicho</label>
          <select id="niche" name="niche" className="input" required defaultValue={state.values?.niche ?? "oficina-mecanica"}>
            {categories.map((category) => (
              <optgroup key={category.name} label={category.name}>
                {category.niches.map((niche) => (
                  <option key={niche.slug} value={niche.slug}>{niche.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <CityPicker value={city} onChange={setCity} />
        <input type="hidden" name="ibgeCode" value={city?.ibge_code ?? ""} />
        {state.errors?.ibgeCode && <p className="text-sm font-medium text-danger">{state.errors.ibgeCode}</p>}
        <Field label="Bairro" {...field("neighborhood")} />
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <Field label="Rua" {...field("street")} />
          <Field label="Número" {...field("houseNumber")} />
        </div>
      </div>

      <div className="card space-y-4">
        <Field label="Telefone ou WhatsApp" type="tel" inputMode="tel" placeholder="(21) 98765-4321" {...field("phone")} />
        <Field label="Instagram" placeholder="@nomedaloja" {...field("instagram")} />
        <Field label="Site, se tiver" hint="Deixe vazio se a empresa não tem site." {...field("website")} />
        <TextArea label="O que você viu nas avaliações (opcional)" rows={4} maxLength={2000} hint="Vira uma nota no lead. Só você vê." {...field("note")} />
      </div>

      <FormStatus state={state} />
      <button type="submit" className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? "Salvando…" : "Adicionar empresa"}
      </button>
    </form>
  );
}
