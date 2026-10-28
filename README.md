# Kivoo

Multi-tenant booking software for businesses that lose the slot when a client does not show up.

Each business gets a public page at `kivoo.pro/{slug}`, a private agenda, and a deposit that becomes paid only after Stripe confirms the charge. A long service can require a deposit. A short visit can be booked for free. The same agenda enforces both. The interface is in Spanish.

**Live product:** [kivoo.pro](https://kivoo.pro)

## The problem

A missed color appointment, tattoo session, or studio rental is an empty hour that cannot be resold. Charging a deposit on every booking also turns away clients who only needed a quick visit. Kivoo keeps that choice on the service, not on the whole business.

## What it does

- Publishes a branded page at `/{slug}` with the logo, the business colors, the services, and the weekly hours. `/{slug}/book/{serviceId}` is the booking form. `/t/{slug}` redirects to the current page.
- Holds a weekly schedule in `Europe/Madrid`. A day can have up to three ranges, so a split shift such as 09:00–14:00 and 17:00–20:00 is a normal week. A new business starts Monday to Friday, 09:00–18:00.
- Closes a whole date as closed or on vacation, and blocks a slice of one date, without rewriting the weekly template.
- Offers only slots that fit the service before closing time. The owner chooses the step between offered times. A longer appointment moves the next offer to when it ends, plus that step.
- Creates a booking that stays pending when a deposit is required, and confirmed immediately when it is not. The public summary says “seña a pagar ahora” and “resto en el local”, or “sin pago por adelantado”.
- Confirms, fails, or refunds a deposit from signed Stripe webhooks. The browser never marks a payment as paid. Cancelling a booking does not refund a deposit that was already paid.
- Lets the client add the visit to Google Calendar or download an `.ics` file, and cancel a future pending or confirmed visit at `/cita/{token}`.
- Gives the owner an agenda for the day, a walk-in form for people who arrive at the shop, service editing, hours, and settings. The agenda shows today’s count, expected revenue for the month, and how full the month is.
- Sells three monthly plans, Esencial, Pro, and Estudio, each with its own service and booking limits and a 7-day trial. Deposits are available on every plan.

## Engineering decisions

These are the parts worth reading in the code.

**Payments are confirmed on the server.** Checkout creates a pending booking and a Stripe Checkout Session. `checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed`, and `charge.refunded` are verified with the webhook signature. The handler also checks the tenant, the amount received, and the currency before it writes `PAID`. A mismatch is logged and left unpaid.

**Two people cannot take the same hour.** Creating a public booking locks the tenant row, rebuilds the offered slots inside that transaction, and rejects a time that is no longer free. Overlap is across the whole business: one person occupies the chair for every service. A walk-in does not have to land on the public grid, and it is still rejected when it overlaps someone who is already booked.

**Tenants cannot read each other.** A session cookie carries the user id, role, and `tenantId`. Dashboard queries filter by that id. A business owner who opens another slug is sent back to their own dashboard, and the API returns 403. A super admin can open any business and can create or edit one by hand.

**Access is role-based.** `SUPER_ADMIN`, `TENANT_OWNER`, and `CLIENT` are enforced before the page renders. `/dashboard` requires an owner or a super admin. `/super-admin` requires a super admin. Everyone else is redirected to `/login`. Sessions are JWTs in an `HttpOnly` cookie. The public cancel link is not a login.

**The subscription state comes from Stripe.** Registration opens Checkout in subscription mode for the chosen plan, with a 7-day trial. Subscription webhooks write the customer, the subscription, the trial end, and the plan limits. The plan becomes `ACTIVE` only when Stripe reports an active subscription whose price is one of the three EUR monthly amounts. An unknown amount is left unchanged. An expired trial that is not active blocks new bookings, including walk-ins.

**Niche data stays validated.** Each online booking stores `customFields` as JSON. Zod schemas differ by trade. New businesses use one of the six public trades. Older pet, education, and salon records remain valid.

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

A request under `/dashboard` never trusts a tenant id sent by the browser. The id comes from the session. Public booking routes stay unauthenticated and only expose active services, open slots, weekly hours, and the month calendar.

The longer write-up is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Search

Public pages are meant to be found. The home page and each business page at `/{slug}` ship a title, a description, a canonical URL, and JSON-LD in the first HTML response. `robots.txt` allows those pages and blocks the panel, the login, the booking form, and the cancel link. `sitemap.xml` lists the home page, the legal pages, and every business that can take bookings and has an active service.

Google does not index a site because the files exist. The property still has to be added in Search Console and the sitemap submitted there. Indexing takes time after that.

## Project layout

```text
src/app/(auth)          Login and business registration
src/app/[tenantSlug]    Public business page and booking form
src/app/cita            Client cancellation by token
src/app/dashboard       Owner agenda, services, hours, settings
src/app/super-admin     Cross-tenant administration
src/app/api             Bookings, checkout, auth, and Stripe webhooks
src/server              Prisma access, tenancy checks, payment handlers
src/lib                 Slot engine, plans, validators, session token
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
- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` — test keys
- `STRIPE_PRO_PRICE_ID` — the existing recurring EUR price of 1900 cents per month
- `NEXT_PUBLIC_APP_URL` — the public origin, used for Checkout return URLs

Esencial (€9, 5 services, 80 bookings) and Estudio (€39, 50 services, 1000 bookings) are resolved in Stripe from their own monthly prices. Pro stays on `STRIPE_PRO_PRICE_ID` so the portal can switch plans. Each plan is a separate Stripe product, because the portal rejects two monthly prices on the same product.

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

Deposit and subscription states are written from verified webhook events. Client redirects are not treated as proof of payment. The cancel token identifies one booking. It does not open the dashboard, and it is not written into the calendar file.

## Not in this version

Transactional email, Google or Clerk sign-in, and the legal identity of the operator are not wired up. The cookie page describes the session cookie. Privacy, terms, and the processor agreement are drafts, and the legal notice is waiting for that identity. Stripe stays in test mode until that notice is filled in.

## Author

[Agustín Rubí Hernández](https://github.com/AgustinRH)
