# Family Kitchen — takeaway & delivery app

A small full-stack app for a family-run takeaway/delivery business. Three surfaces share one Next.js codebase and one database:

- **`/`** — customer storefront (today's menu, cart, checkout, live order tracking)
- **`/admin`** — kitchen dashboard (incoming orders, status advance, daily menu builder, settings)
- **`/delivery`** — driver view (assigned orders, tap-to-call, mark delivered)

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind · Prisma + SQLite (dev) / Postgres (prod) · Zustand for cart · SWR for live polling · Razorpay for online payments · jose for JWT sessions.

## Run locally

```bash
npm install
npm run db:push       # create the SQLite database (./prisma/dev.db)
npm run db:seed       # seed today's menu + admin/delivery users
npm run dev
```

Open http://localhost:3000.

### Test accounts

The seed script creates two non-customer users. Log in by entering their phone and any 6-digit code (`123456` is convenient in dev).

| Phone        | Role     | Where to go    |
| ------------ | -------- | -------------- |
| `9999900001` | Owner    | `/admin`       |
| `9999900002` | Driver   | `/delivery`    |
| any other 10-digit | Customer | `/` |

In dev mode the OTP is also printed to the server console so you can copy a real one.

### Testing the end-to-end flow

1. Visit `/`, add a few items to the cart, go to checkout.
2. Sign in with any 10-digit phone (e.g. `8888800001`) and OTP `123456`.
3. Pick delivery → add an address → choose ASAP → choose **UPI/Card** (in dev this auto-marks paid without keys) → place order.
4. You'll land on the live tracking page. Open `/admin` in another tab (sign in as `9999900001`) and watch the order appear with a sound alert. Advance it: Accept → Preparing → Ready → assign driver → Out for delivery.
5. Open `/delivery` (sign in as `9999900002`) on phone or another tab to mark Delivered.

## Going to production

You only need to flip a few env vars — no code changes. See `.env.example`:

- `DATABASE_URL` — switch to a Postgres URL. Then change `prisma/schema.prisma`'s `datasource` provider from `sqlite` to `postgresql` and run `npm run db:push`.
- `SESSION_SECRET` — generate a long random string.
- `MSG91_AUTH_KEY` + `MSG91_TEMPLATE_ID` — wire real OTP. The provider stub lives in `src/lib/otp.ts`. Twilio is a one-function swap.
- `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` + `NEXT_PUBLIC_RAZORPAY_KEY_ID` — real payments. The fake provider auto-disables when these are set.

Deploy to Vercel (free for small businesses); use Neon or Supabase for managed Postgres.

## Architecture notes

**Money:** stored as paise (integers). Never floats — see `src/lib/format.ts`.

**Order state machine:** `PLACED → ACCEPTED → PREPARING → READY → (OUT_FOR_DELIVERY → DELIVERED) | PICKED_UP`, with `CANCELLED` allowed before READY. Transitions are enforced server-side in `src/lib/orders.ts` + `src/app/api/admin/orders/[id]/status/route.ts`.

**Daily menu:** each day is a `MenuDay` row with its own `MenuItem`s. The menu builder lets you clone yesterday and edit. Customers only see published days.

**Stock:** optional `stockLeft` per item; decremented atomically inside the order-create transaction so two simultaneous orders can't oversell.

**Auth:** phone + OTP, signed JWT in an httpOnly cookie (Edge-verifiable so middleware protects routes without a DB call).

**Realtime:** SWR polling (4s for kitchen, 6s for delivery, 8s for customer tracking). Keeps the architecture simple. Easy upgrade path to SSE/Pusher later.

## Project layout

```
src/
  app/
    page.tsx                    customer storefront
    cart/, checkout/, login/    customer flow
    orders/[id]/                live tracking
    admin/                      kitchen pages
    delivery/                   driver view
    api/                        all server routes
  components/                   shared UI
  lib/                          prisma, session, otp, payments, helpers
  store/cart.ts                 Zustand cart with localStorage persist
  middleware.ts                 protects /admin and /delivery
prisma/
  schema.prisma                 domain model
  seed.ts                       seeds today's menu + roles
```
