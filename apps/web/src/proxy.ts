import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { allowsDemoTestPage } from "./features/auth/lib/demo-test-mode";
import { isAdminDemoPath } from "./features/layout/lib/admin-demo-paths";
import { supabaseEnv } from "./lib/supabase/env";

const publicPaths = new Set([
  "/", "/giris", "/kayit", "/onay-bekleniyor", "/nasil-oynanir", "/vitrin",
  "/manifest.webmanifest", "/api/cron/matchday",
]);

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path.startsWith("/paylas/")) return NextResponse.next({ request });
  const isPublic = publicPaths.has(path) || path === "/paylasim" || path.startsWith("/paylasim/");
  let response = NextResponse.next({ request });
  const redirect = (destination: string) => {
    const next = NextResponse.redirect(new URL(destination, request.url), 303);
    for (const cookie of response.cookies.getAll()) next.cookies.set(cookie);
    next.headers.set("Cache-Control", "private, no-store");
    return next;
  };

  if (!supabaseEnv) {
    return isPublic || allowsDemoTestPage(path, request.method, false, process.env.FUTBALLION_E2E_DEMO)
      ? response
      : redirect("/giris");
  }

  const supabase = createServerClient(supabaseEnv.url, supabaseEnv.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);

        const nextResponse = NextResponse.next({ request });
        for (const cookie of response.cookies.getAll()) nextResponse.cookies.set(cookie);
        for (const { name, value, options } of cookiesToSet) {
          nextResponse.cookies.set(name, value, options);
        }
        for (const name of ["cache-control", "expires", "pragma"]) {
          const value = response.headers.get(name);
          if (value !== null) nextResponse.headers.set(name, value);
        }
        for (const [name, value] of Object.entries(headers)) nextResponse.headers.set(name, value);
        response = nextResponse;
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (isPublic) return response;

  const id = data?.claims?.sub;
  if (!id) return redirect("/giris");

  const { data: profile, error } = await supabase.from("profiles")
    .select("approval_status, is_admin").eq("id", id).maybeSingle();
  if (error || profile?.approval_status !== "approved") return redirect("/onay-bekleniyor");
  if ((path === "/yonetim/uyeler" || isAdminDemoPath(path)) && profile.is_admin !== true) {
    const notFound = new NextResponse("Sayfa bulunamadı.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
    });
    for (const cookie of response.cookies.getAll()) notFound.cookies.set(cookie);
    return notFound;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|brand/|favicon[.]ico$|icon[.]png$|apple-icon1?[.]png$).*)"],
};
