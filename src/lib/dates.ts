export const TIME_ZONE = "America/Sao_Paulo";

/** dd/mm/aaaa. Datas sem hora (aaaa-mm-dd) não mudam de dia com o fuso. */
export function formatDate(value: string | Date): string {
  if (typeof value === "string") {
    const day = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (day) return `${day[3]}/${day[2]}/${day[1]}`;
  }
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

export function formatDateTime(value: string | Date): string {
  const time = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
  return `${formatDate(new Date(value))} às ${time}`;
}

/** Dia no fuso de Brasília, como aaaa-mm-dd. */
export function localDay(value: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(value);
}
