/** Recriado a cada troca de área: a tela nova entra com um movimento curto. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter space-y-4 sm:space-y-6">{children}</div>;
}
