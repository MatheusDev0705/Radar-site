"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card space-y-3" role="alert">
      <h1 className="text-xl font-bold">Não deu para carregar esta tela</h1>
      <p>
        Confira sua internet e clique em Tentar de novo. Se for a primeira vez usando o sistema,
        veja no README se as tabelas e os dados já foram carregados no banco.
      </p>
      <button type="button" className="btn" onClick={reset}>
        Tentar de novo
      </button>
    </div>
  );
}
