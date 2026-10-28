# Architecture

Kivoo is a multi-tenant booking application. One deployment serves many businesses. Each business is a `Tenant`, addressed by a public slug, and every service, booking, and opening hour belongs to exactly one tenant.

## Request boundaries

| Surface | Who can call it | What it can see |
| --- | --- | --- |
| `/{slug}` and `/{slug}/book/{serviceId}` | Anyone | Active services and open slots for that slug |
| `/dashboard/{slug}` | `TENANT_OWNER` of that slug, or `SUPER_ADMIN` | That tenant's agenda, services, hours, and settings |
| `/super-admin` | `SUPER_ADMIN` | Every tenant |
| `/api/checkout` and public booking creates | Anyone | Creates a booking for the submitted tenant only |
| `/api/stripe/webhook` | Stripe | Updates payment and subscription rows after signature verification |

Route protection lives in `src/middleware.ts`. Next.js 16 still executes this file and reports it as the proxy convention. The middleware checks the session cookie with `jose` and does not import Prisma.

Data protection lives in the server layer. `requireTenantAdmin` loads the tenant by slug, reads the session, and rejects a `TENANT_OWNER` whose `tenantId` does not match. List and write queries then use `where: { tenantId: tenant.id }`.

## Session

Passwords are stored as `scrypt` hashes (`salt:hash`). A successful login signs a JWT with the user id, email, name, role, `tenantId`, and slug. The token is stored in `kivoo_session` with `HttpOnly`, `SameSite=Lax`, and `Secure` in production. The cookie lasts seven days.

Registration creates the user and the tenant inside one transaction, then opens Stripe Checkout. If Checkout cannot be created, the new tenant is deleted so a failed signup does not leave an ownerless business behind.

## Booking and deposits

Money is stored in cents.

1. The client picks a service, a date, and a slot.
2. `getAvailableSlots` builds candidate times from the weekly `Availability` rows and removes intervals that overlap a pending or confirmed booking.
3. The API creates the booking. If the service deposit is zero, or deposits are disabled, the booking is `CONFIRMED` and the deposit is `NOT_REQUIRED`.
4. If a deposit is required, the booking stays `PENDING` and the API creates a Stripe Checkout Session for that amount.
5. The webhook marks the deposit `PAID` and confirms the booking only when the signature is valid, the tenant metadata matches, and `amount_received` plus currency match the booking.

An amount mismatch returns 200 after logging, so Stripe does not retry a payment that can never match. A missing booking that the event explicitly names returns 500, so Stripe retries once the row exists.

Refunds follow `charge.refunded`. A partial refund below the deposit amount does not clear the deposit.

## Subscription

There is one plan, Pro, at 1900 euro cents per month.

- New tenants start as `INCOMPLETE`.
- Checkout is created in `subscription` mode. The first checkout for a tenant with no `trialEndsAt` and no Stripe subscription sets `trial_period_days` to 7.
- Subscription webhooks persist `stripeCustomerId`, `stripeSubscriptionId`, and `trialEndsAt`.
- Status `trialing` becomes `TRIALING`. Status `active` becomes `ACTIVE` only when the price is 1900 cents in EUR. Any other amount is ignored.
- `past_due`, `unpaid`, and `paused` become `PAST_DUE`. `canceled` becomes `CANCELED`.

`subscriptionAcceptsBookings` allows new bookings when the status is `ACTIVE`, or when it is `TRIALING` and `trialEndsAt` is still in the future. The dashboard shows a reactivation notice in every other case. The same rule is enforced in the booking API, so hiding the button is not the control.

## Niche payloads

`Tenant.niche` selects the Zod schema for `Booking.customFields`.

| Niche | Required shape |
| --- | --- |
| `PET` | Pet name, species, optional breed, weight, and behavior notes |
| `TATTOO` | Placement, size, style, optional reference image, touch-up flag |
| `EDUCATION` | Student, level, subject, optional group size and materials |
| `SALON` | Hair length, hair type, optional color notes, first-visit flag |

The public landing page describes a wider set of trades. Those pages explain the product. They do not add new Prisma enum values.

## Time

Opening hours and slots use `Europe/Madrid`. `dayOfWeek` follows JavaScript: 0 is Sunday and 6 is Saturday. A new tenant receives Monday to Friday, 09:00 to 18:00. The owner can replace that week from the dashboard.

## Production process

The container is a multi-stage Node 24 build with `output: "standalone"`. On start, `scripts/start.sh` runs `prisma migrate deploy` and then `node server.js`. The image does not contain `.env`. Runtime secrets are injected by the host.

## What is intentionally out of the client

- Marking a deposit paid.
- Choosing another tenant's id in a dashboard query.
- Granting the 7-day trial because the browser returned from Checkout. The trial exists when Stripe sends the subscription event.
