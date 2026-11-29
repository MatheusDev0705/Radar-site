import { createServerClient } from "@supabase/ssr";
import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/env";
import { appCsp, isOwner, sessionCookie } from "@/lib/security";
import { FORM_SCRIPT } from "@/lib/site/html";
import { THEME_SCRIPT } from "@/lib/theme";

const LOGIN = "/entrar";

// O script do tema e o do formulário (na prévia do editor) são fixos.
const HASHES = [THEME_SCRIPT, FORM_SCRIPT].map((script) =>
  createHash("sha256").update(script).digest("base64"),
);

/**
 * Renova a sessão, manda quem não está logado para a tela de entrada e aplica a
 * política de conteúdo da tela.
 */
export async function proxy(request: NextRequest) {
  const isLogin = request.nextUrl.pathname === LOGIN;
  const env = supabaseEnv();
  const csp = appCsp({
    nonce: randomBytes(16).toString("base64"),
    hashes: HASHES,
    supabaseOrigin: env ? new URL(env.url).origin : "",
    development: process.env.NODE_ENV === "development",
  });
  // O Next lê a política do pedido para marcar os próprios scripts.
  const pass = () => {
    const headers = new Headers(request.headers);
    headers.set("content-security-policy", csp);
    const next = NextResponse.next({ request: { headers } });
    next.headers.set("content-security-policy", csp);
    return next;
  };
  if (!env) {
    return isLogin ? pass() : NextResponse.redirect(new URL(LOGIN, request.url));
  }

  const protocol = request.headers.get("x-forwarded-proto");
  let response = pass();
  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = pass();
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, sessionCookie(options, protocol));
        }
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Não coloque código entre a criação do cliente e esta chamada.
  const { data } = await supabase.auth.getClaims();
  // Outra conta que não a do dono é tratada como visitante.
  const loggedIn = Boolean(data?.claims) && isOwner(data?.claims.email);
  if (loggedIn === !isLogin) return response;

  const redirect = NextResponse.redirect(new URL(loggedIn ? "/" : LOGIN, request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  matcher: ["/((?!api/|p/|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
