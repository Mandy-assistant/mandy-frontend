import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth redirect. The API's httpOnly `access_token` cookie (a JWT) reaches this origin
 * through the /api/v1 rewrite. We only check that it exists and hasn't expired; the signature is
 * checked by the API on every protected request.
 */
const AUTH_PAGES = ["/login"];

function isSignedIn(request: NextRequest) {
  const token = request.cookies.get("access_token")?.value;
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp !== "number" || payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = isSignedIn(request);
  const onAuthPage = AUTH_PAGES.includes(pathname);

  if (!signedIn && !onAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  if (signedIn && onAuthPage) {
    const next = request.nextUrl.searchParams.get("next");
    const url = request.nextUrl.clone();
    url.pathname = next?.startsWith("/") && !next.startsWith("//") ? next : "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Everything except the API rewrite, the logout handler, the PWA offline page (the service worker
  // precaches it, possibly before sign-in), Next internals and static files.
  matcher: ["/((?!api/|auth/|offline$|_next/|favicon.ico|icon|.*\\.[\\w]+$).*)"],
};
