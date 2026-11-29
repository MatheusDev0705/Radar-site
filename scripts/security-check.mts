/**
 * Conferência de segurança do projeto real. Só lê: não cria, altera nem apaga nada,
 * e não imprime chaves, e-mails nem dados.
 *
 *   npm run seguranca
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !publishable || !secret) {
  console.error("Preencha o .env.local antes (veja o GUIA.md).");
  process.exit(1);
}

let problems = 0;
function check(ok: boolean, good: string, bad: string) {
  console.log(ok ? `  ok       ${good}` : `  ATENÇÃO  ${bad}`);
  if (!ok) problems++;
}

const anonymous = { apikey: publishable, "content-type": "application/json" };

console.log("Contas");
const settings = (await (await fetch(`${url}/auth/v1/settings`, { headers: anonymous })).json()) as {
  disable_signup?: boolean;
  external?: Record<string, boolean>;
};
check(
  settings.disable_signup === true,
  "cadastro de novas contas desligado",
  "cadastro de novas contas LIGADO. No painel do Supabase: Authentication > Sign In / Providers > desligue \"Allow new users to sign up\".",
);
check(!settings.external?.anonymous_users, "entrada anônima desligada", "entrada anônima ligada.");

const admin = await fetch(`${url}/auth/v1/admin/users?per_page=200`, { headers: { apikey: secret } });
if (admin.ok) {
  const { users } = (await admin.json()) as { users: unknown[] };
  check(users.length === 1, "só existe a sua conta", `existem ${users.length} contas. Confira em Authentication > Users.`);
} else {
  check(false, "", `não consegui contar as contas (${admin.status}).`);
}

console.log("Banco, sem login");
const tables = [
  "profiles", "municipalities", "niches", "niche_overrides", "neighborhoods", "businesses",
  "business_phones", "business_sources", "searches", "search_items", "search_results", "leads",
  "lead_events", "lead_notes", "blocklist", "sites", "preview_events", "daily_salts",
  "rate_limits", "cnpj_establishments", "geocode_cache", "geocode_throttle", "api_usage",
];
const open: string[] = [];
for (const table of tables) {
  const response = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, { headers: anonymous });
  if (response.ok) open.push(table);
}
check(open.length === 0, `${tables.length} tabelas fechadas`, `tabelas abertas: ${open.join(", ")}`);

const functions = ["public_preview", "today_salt", "crm_leads", "dashboard_data", "take_google_quota"];
const callable: string[] = [];
for (const name of functions) {
  const body = name === "public_preview" ? { p_code: "x" } : {};
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: anonymous,
    body: JSON.stringify(body),
  });
  if (response.ok) callable.push(name);
}
check(callable.length === 0, "funções do banco fechadas", `funções abertas: ${callable.join(", ")}`);

console.log("Este computador");
check(
  Boolean(process.env.OWNER_EMAIL?.trim()),
  "só a conta do dono usa o sistema (OWNER_EMAIL)",
  "preencha OWNER_EMAIL no .env.local com o seu e-mail de login.",
);
check(
  (process.env.BLOCKLIST_HASH_SECRET?.length ?? 0) >= 32,
  "chave da lista de bloqueio com bom tamanho",
  "BLOCKLIST_HASH_SECRET curta. Atenção: trocar anula os bloqueios já feitos.",
);

console.log(problems === 0 ? "\nTudo certo." : `\n${problems} ponto(s) para resolver.`);
process.exitCode = problems === 0 ? 0 : 1;
