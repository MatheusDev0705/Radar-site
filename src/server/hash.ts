import "server-only";
import { createHmac } from "node:crypto";

/**
 * Hash usado na lista de bloqueio. A chave secreta impede descobrir o telefone
 * testando todas as combinações. Trocar a chave anula os bloqueios já feitos.
 */
export function blockHash(value: string): string {
  const secret = process.env.BLOCKLIST_HASH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("Defina BLOCKLIST_HASH_SECRET (16 caracteres ou mais) no .env.local.");
  }
  return createHmac("sha256", secret).update(value).digest("hex");
}
