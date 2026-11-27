"use client";

import { Plus, Trash2 } from "lucide-react";
import { useId } from "react";

export function TextField({
  label,
  value,
  onChange,
  multiline,
  ...rest
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  maxLength?: number;
  placeholder?: string;
  inputMode?: "tel" | "text";
}) {
  const id = useId();
  const props = { id, className: "input", value, ...rest };
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {multiline ? (
        <textarea {...props} rows={4} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...props} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

/** Lista editável de itens com um ou dois campos. */
export function ListField<T extends Record<string, string>>({
  legend,
  items,
  fields,
  empty,
  max,
  onChange,
}: {
  legend: string;
  items: T[];
  fields: { key: keyof T & string; label: string; maxLength: number }[];
  empty: T;
  max: number;
  onChange: (items: T[]) => void;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="font-semibold">{legend}</legend>
      {items.map((item, index) => (
        <div key={index} className="flex items-end gap-2">
          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
            {fields.map((field) => (
              <input
                key={field.key}
                className="input"
                aria-label={`${legend} ${index + 1}: ${field.label}`}
                placeholder={field.label}
                maxLength={field.maxLength}
                value={item[field.key]}
                onChange={(e) =>
                  onChange(items.map((x, i) => (i === index ? { ...x, [field.key]: e.target.value } : x)))
                }
              />
            ))}
          </div>
          <button
            type="button"
            className="btn-secondary !px-3"
            aria-label={`Remover ${legend} ${index + 1}`}
            onClick={() => onChange(items.filter((_, i) => i !== index))}
          >
            <Trash2 aria-hidden className="size-4" />
          </button>
        </div>
      ))}
      {items.length < max && (
        <button type="button" className="btn-secondary text-sm" onClick={() => onChange([...items, { ...empty }])}>
          <Plus aria-hidden className="size-4" /> Adicionar
        </button>
      )}
    </fieldset>
  );
}
