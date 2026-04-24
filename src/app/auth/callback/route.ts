import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { saveGoogleTokens } from "@/lib/integrations/google";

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

  // Build the redirect up-front and attach cookies directly to it. Writing to
  // `cookies()` from `next/headers` inside a Route Handler that returns a
  // redirect does not reliably carry Set-Cookie over to the redirected
  // response in Next 16, which silently drops the session.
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

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  // If this was a Google OAuth sign-in, Supabase returns the provider's access
  // + refresh token ONCE on the session. Persist them so the server can act
  // as the user against the Gmail / Calendar APIs later.
  const session = data.session;
  const providerToken = session.provider_token;
  const providerRefreshToken = session.provider_refresh_token;
  const googleIdentity = data.user?.identities?.find((i) => i.provider === "google");

  if (providerToken && googleIdentity) {
    try {
      await saveGoogleTokens({
        user_id: data.user.id,
        provider_user_id: googleIdentity.id,
        provider_account_email: googleIdentity.identity_data?.email ?? data.user.email ?? null,
        access_token: providerToken,
        refresh_token: providerRefreshToken ?? null,
        expires_in: session.expires_in,
        scope: (googleIdentity.identity_data?.scope as string | undefined) ?? null,
      });
    } catch (err) {
      // Don't block sign-in if token persistence fails — the user is still
      // authenticated, they just won't have a Gmail sync. We log and keep
      // moving. Reconnect flow will retry.
      console.error("saveGoogleTokens failed", err);
    }
  }

  return response;
}
