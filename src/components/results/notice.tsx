export function NoSiteNotice() {
  return (
    <p className="rounded-xl bg-signal-soft px-3 py-2 text-sm font-medium">
      ‘Sem site’ quer dizer que não achamos site nas fontes consultadas. Confira no Google antes de
      mandar mensagem.
    </p>
  );
}

export function OsmCredit() {
  return (
    <p className="text-sm text-muted">
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">
        © colaboradores do OpenStreetMap
      </a>
    </p>
  );
}
