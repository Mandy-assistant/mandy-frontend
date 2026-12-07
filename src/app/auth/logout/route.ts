import { NextResponse, type NextRequest } from "next/server";

/**
 * The API has no logout endpoint yet. The httpOnly `access_token` cookie lives on this origin (the
 * API is reached through the /api/v1 rewrite), so the frontend can clear it itself.
 */
export function POST(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/login", request.url), 303);
  response.cookies.delete("access_token");
  return response;
}
