import type { Metadata } from "next";
import { listNiches } from "@/server/data";
import { NewBusinessForm } from "./new-business-form";

export const metadata: Metadata = { title: "Adicionar empresa" };

export default async function NewBusinessPage() {
  const niches = await listNiches();
  const categories = [...new Set(niches.map((n) => n.category_name))].map((name) => ({
    name,
    niches: niches.filter((n) => n.category_name === name).map(({ slug, name }) => ({ slug, name })),
  }));

  return (
    <>
      <h1 className="text-3xl font-bold sm:text-5xl">Adicionar empresa</h1>
      <p className="text-muted">
        Para quem você achou no Maps, na rua ou por indicação. Ela entra direto nos seus leads.
      </p>
      <NewBusinessForm categories={categories} />
    </>
  );
}
