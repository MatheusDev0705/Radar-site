import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/env";

const LOGIN = "/entrar";

/** Renova a sessão e manda quem não está logado para a tela de entrada. */
export async function proxy(request: NextRequest) {
  const isLogin = request.nextUrl.pathname === LOGIN;
  const env = supabaseEnv();
  if (!env) {
    return isLogin ? NextResponse.next() : NextResponse.redirect(new URL(LOGIN, request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Não coloque código entre a criação do cliente e esta chamada.
  const { data } = await supabase.auth.getClaims();
  const loggedIn = Boolean(data?.claims);
  if (loggedIn === !isLogin) return response;

  const redirect = NextResponse.redirect(new URL(loggedIn ? "/" : LOGIN, request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  matcher: ["/((?!api/|p/|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
