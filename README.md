# mandy-frontend

Frontend for Mandy, a single-user personal assistant. Right now it covers **sign-in only**: the home screen is a placeholder.

**Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui (base-ui), motion.
API: [`mandy-backend`](https://github.com/Mandy-assistant/mandy-backend) (FastAPI) on :8000.

## Sign-in flow

1. `/login` → **Email me a code** calls `POST /api/v1/auth/send-otp`; the API emails a 6-digit code to the admin inbox (valid 5 minutes).
2. Entering the code calls `POST /api/v1/auth/verify-otp`; on success the API sets an httpOnly `access_token` cookie (JWT).
3. `src/proxy.ts` sends visitors without a valid (unexpired) cookie to `/login` and signed-in visitors away from it, to `/`.
4. **Sign out** posts to `/auth/logout`, a route handler that clears the cookie.

The browser always calls `/api/v1/*` on the frontend's own origin and `next.config.ts` forwards it to `API_PROXY_TARGET`
(default `http://localhost:8000`), so the cookie is first-party.

## Getting started

```bash
cp .env.example .env.local
npm install
npm run dev        # http://localhost:3001
```

| Script              | What it does                    |
| ------------------- | ------------------------------- |
| `npm run dev`       | Dev server on :3001             |
| `npm run build`     | Production build                |
| `npm run lint`      | ESLint                          |
| `npm run typecheck` | Route types + `tsc`             |
| `npm run format`    | Prettier (Tailwind class order) |

Colours, radii and shadows live in `src/styles/tokens.css` (theme "Ink & Sage", light and dark).
