import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/supabase/env";

export async function proxy(request: NextRequest) {
  if (!supabaseEnv) return NextResponse.next();

  let response = NextResponse.next({ request });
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

  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
