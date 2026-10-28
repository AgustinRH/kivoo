# Kivoo

Multi-tenant booking software for businesses that lose the slot when a client does not show up.

Each business gets a public booking page, a private agenda, and a deposit that becomes paid only after Stripe confirms the charge. A long service can require a deposit. A short visit can be booked for free. The same agenda enforces both.

**Live product:** [kivoo.pro](https://kivoo.pro)

## The problem

A missed color appointment, tattoo session, or studio rental is an empty hour that cannot be resold. Charging a deposit on every booking also turns away clients who only needed a quick visit. Kivoo keeps that choice on the service, not on the whole business.

## What it does

- Publishes a branded booking page at `/{slug}` with services, duration, and open slots.
- Holds a weekly schedule in `Europe/Madrid` and offers only slots that fit the service duration.
- Creates a booking that stays pending when a deposit is required, and confirmed immediately when it is not.
- Confirms, fails, or refunds a deposit from signed Stripe webhooks. The browser never marks a payment as paid.
- Gives the owner an agenda, service editor, opening hours, and settings, scoped to their own business.
- Sells one plan, Kivoo Pro at €19 per month, with a 7-day trial started through Stripe Checkout.

The marketing site speaks to aesthetics, barbershops, tattoo studios, photographers, trainers, and vehicle detailing. Booking forms currently collect niche-specific fields for pets, tattoo, education, and hair salons.

## Engineering decisions

These are the parts worth reading in the code.

**Payments are confirmed on the server.** Checkout creates a pending booking and a Stripe Checkout Session. `checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed`, and `charge.refunded` are verified with the webhook signature. The handler also checks the tenant, the amount received, and the currency before it writes `PAID`. A mismatch is logged and left unpaid.

**Tenants cannot read each other.** A session cookie carries the user id, role, and `tenantId`. Dashboard queries filter by that id. A business owner who opens another slug is sent back to their own dashboard, and the API returns 403. A super admin can open any business.

**Access is role-based.** `SUPER_ADMIN`, `TENANT_OWNER`, and `CLIENT` are enforced before the page renders. `/dashboard` requires an owner or a super admin. `/super-admin` requires a super admin. Everyone else is redirected to `/login`. Sessions are JWTs in an `HttpOnly` cookie.

**The subscription state comes from Stripe.** Registration opens a Checkout Session in subscription mode with a 7-day trial. `customer.subscription.created` and `customer.subscription.updated` write `trialEndsAt` and the status. The plan becomes `ACTIVE` only when Stripe reports an active subscription at €19. An expired trial that is not active blocks new bookings and shows a reactivation notice.

**Niche data stays validated.** Each booking stores `customFields` as JSON. Zod schemas differ by niche, so a salon booking cannot be saved with a pet record.

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 App Router, React 19, TypeScript |
| UI | Tailwind CSS 4, shadcn/ui, Lucide |
| Data | PostgreSQL 16, Prisma 6 |
| Payments | Stripe Checkout, Billing, and signed webhooks |
| Auth | `jose` JWTs, scrypt password hashes, HTTP-only cookies |
| Validation | Zod |
| Delivery | Multi-stage Docker image, `prisma migrate deploy` on boot |

## Architecture

```mermaid
flowchart LR
  client[Client] --> page[Public page]
  page --> api[Booking API]
  api --> db[(PostgreSQL)]
  api --> checkout[Stripe Checkout]
  checkout --> hook[Signed webhook]
  hook --> db
  owner[Owner] --> dashboard[Dashboard]
  dashboard --> session[Session cookie]
  session --> db
```

A request under `/dashboard` never trusts a tenant id sent by the browser. The id comes from the session. Public booking routes stay unauthenticated and only expose active services.

The longer write-up is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Project layout

```text
src/app/(auth)          Login and business registration
src/app/[tenantSlug]    Public booking page
src/app/dashboard       Owner agenda, services, hours, settings
src/app/super-admin     Cross-tenant administration
src/app/api             Bookings, checkout, auth, and Stripe webhooks
src/server              Prisma access, tenancy checks, payment handlers
src/lib                 Slot engine, validators, session token
prisma                  Schema, migrations, and demo seed
```

## Local development

Requirements: Node.js 24, npm, and Docker.

```bash
docker compose up -d db
cp .env.example .env
```

Fill in at least:

- `AUTH_SECRET` — 32 or more random characters
- `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` — optional account created by the seed
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` — test keys
- `STRIPE_PRO_PRICE_ID` — a recurring EUR price of 1900 cents per month
- `NEXT_PUBLIC_APP_URL` — the public origin, used for Checkout return URLs

Then:

```bash
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

The database in Compose is published on `127.0.0.1:5433`. The web service in `docker-compose.yml` expects an external Docker network named `web_proxy`, which is specific to the production host. For local work, run only the `db` service and start Next with `npm run dev`.

Stripe webhooks during development can be forwarded to `/api/stripe/webhook` or `/api/webhooks/stripe`. Both routes share the same handler.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Next.js development server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Create a migration in development |
| `npm run db:seed` | Load demo businesses and, when configured, the super admin |
| `npm run start:prod` | Apply migrations and start the standalone server |

## Security

Secrets stay in `.env`, which is gitignored. `.env.example` lists the variable names and nothing else. Do not commit Stripe keys, webhook secrets, or `AUTH_SECRET`.

Deposit and subscription states are written from verified webhook events. Client redirects are not treated as proof of payment.

## Author

[Agustín Rubí Hernández](https://github.com/AgustinRH)
