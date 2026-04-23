import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function GET(request: NextRequest) {
  const { searchParams, protocol } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  // `request.nextUrl.origin` in Next 16's dev server always resolves to
  // `http://localhost:3000`, ignoring the actual Host header. If the user
  // reached the app via http://127.0.0.1:3000, we must redirect (and set
  // cookies) on that same host — otherwise session cookies land on
  // localhost and the browser never sends them back.
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const origin = `${protocol}//${host}`;

  // We build the redirect response up-front and wire cookie mutations straight
  // into it. Writing to `cookies()` from `next/headers` inside a Route Handler
  // that returns a redirect does not always carry Set-Cookie over to the
  // redirected response in Next 16, which silently drops the session and
  // bounces the user back to /login.
  const response = code
    ? NextResponse.redirect(`${origin}${next}`)
    : NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);

  if (!code) return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  return response;
}
