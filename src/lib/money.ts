/**
 * Converte um valor digitado em reais para centavos.
 * Aceita "1500", "1.500", "1.500,90", "R$ 99,9" e "99.90".
 * Vazio vira 0. Entrada inválida vira null.
 */
export function parseBRL(input: string): number | null {
  const clean = input.replace(/R\$|\s/g, "");
  if (clean === "") return 0;

  let normalized: string;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(clean) || /^\d+(,\d{1,2})?$/.test(clean)) {
    normalized = clean.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+\.\d{1,2}$/.test(clean)) {
    normalized = clean;
  } else {
    return null;
  }
  return Math.round(Number(normalized) * 100);
}

const formatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatBRL(cents: number): string {
  return formatter.format(cents / 100);
}

/** Valor para preencher um campo de formulário: "1500,00". */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}
