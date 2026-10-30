# Architecture

Kivoo is a multi-tenant booking application. One deployment serves many businesses. Each business is a `Tenant`, addressed by a public slug, and every service, booking, opening hour, closure, and time block belongs to exactly one tenant.

Public addresses stay on the path. A business is `kivoo.pro/{slug}`, not a subdomain.

## Request boundaries

| Surface | Who can call it | What it can see |
| --- | --- | --- |
| `/{slug}` | Anyone | Name, logo, colors, active services, and weekly hours |
| `/{slug}/book/{serviceId}` | Anyone | That service, the month calendar, and open slots |
| `/cita/{token}` | Anyone with the token | That one booking, and cancel when it is still allowed |
| `/success` | Anyone with the booking id | The receipt, calendar links, and the cancel link |
| `/dashboard/{slug}` | `TENANT_OWNER` of that slug, or `SUPER_ADMIN` | Agenda, walk-ins, services, hours, closures, blocks, settings, billing |
| `/super-admin` | `SUPER_ADMIN` | Every tenant, including create and edit |
| `/api/checkout` and public booking creates | Anyone | Creates a booking for the submitted tenant only |
| `/api/stripe/webhook` | Stripe | Updates payment and subscription rows after signature verification |

`/t/{slug}` only redirects to `/{slug}`. Slugs that match an application route are rejected: `dashboard`, `api`, `success`, `t`, `logo`, `login`, `register`, `super-admin`, `espacios`, `aviso-legal`, `privacidad`, `cookies`, `condiciones`, `encargado`, and `cita`.

Route protection lives in `src/middleware.ts`. Next.js 16 still executes this file and reports it as the proxy convention. The middleware checks the session cookie with `jose` and does not import Prisma. It matches `/dashboard` and `/super-admin`. API routes under `/api/admin` check `requireSuperAdmin` themselves.

Data protection lives in the server layer. `requireTenantAdmin` loads the tenant by slug, reads the session, and rejects a `TENANT_OWNER` whose `tenantId` does not match. List and write queries then use `where: { tenantId: tenant.id }`.

## Session

Passwords are stored as `scrypt` hashes (`salt:hash`). A successful login signs a JWT with the user id, email, name, role, `tenantId`, and slug. The token is stored in `kivoo_session` with `HttpOnly`, `SameSite=Lax`, and `Secure` in production. The cookie lasts seven days.

Registration creates the user and the tenant inside one transaction, then opens Stripe Checkout for the selected plan. If Checkout cannot be created, the new tenant is deleted so a failed signup does not leave an ownerless business behind.

## Booking and deposits

Money is stored in cents. A deposit is a property of the service. It is not limited by the plan. A deposit greater than zero is rejected while deposits are turned off for the business.

1. The client picks a service, a date, and a slot. Days in the past, outside the booking window, closed, or on vacation cannot be selected.
2. `listOfferedSlots` builds candidate times from that weekday’s ranges and removes times that overlap a pending or confirmed booking or a time block.
3. The API locks the tenant, rebuilds that list inside the transaction, and saves the booking only if the chosen time is still offered. The other request receives 409.
4. If the service deposit is zero, or deposits are disabled, the booking is `CONFIRMED` and the deposit is `NOT_REQUIRED`.
5. If a deposit is required, the booking stays `PENDING` and Checkout collects that amount. The webhook marks the deposit `PAID` and confirms the booking only when the signature is valid, the tenant metadata matches, the booking is still `PENDING`, and `amount_received` plus currency match.

An amount mismatch returns 200 after logging, so Stripe does not retry a payment that can never match. A missing booking that the event explicitly names returns 500, so Stripe retries once the row exists.

Refunds follow `charge.refunded`. A partial refund below the deposit amount does not clear the deposit. A client cancellation never starts a refund.

Overlap is tenant-wide. A color appointment and a haircut cannot share the same minutes. Cancelled bookings do not occupy the slot.

A walk-in is created by the owner from the agenda. It is `CONFIRMED`, has no deposit and no email, and still has a cancel token. It may sit off the public grid. It is rejected only when its real interval overlaps someone already on the list, so the owner can use the gap that the public page keeps free.

## How a slot is chosen

`src/lib/slots.ts` is the rule. The owner sets `slotIntervalMinutes` (5 to 240, default 30).

On an empty day, offered times start at opening and step by that interval for as long as the service finishes before the range ends. With a 45-minute service, a 30-minute step, and a close at 18:00, the last start is 17:00.

After a busy window, the next offer depends on how long that window is:

- If it is shorter than or equal to the interval, the next start is the busy start plus the interval. A 30-minute visit at 09:00 leaves 09:30 free.
- If it is longer, the next start is the busy end plus the interval, and the step continues from there. A visit that ends at 11:15 with a 30-minute interval offers 11:45, then 12:15.

Time blocks use the same resume rule. Minimum notice drops any slot that is not strictly after now plus `minNoticeMinutes`. A date past `bookingWindowDays` (1 to 365, default 90) returns no slots. A full-day closure returns no slots either. Existing appointments on a closed date stay where they are.

The public month endpoint marks each date `open`, `closed`, `vacation`, `past`, or `window`. Past wins over the other states. Then the window, then vacation, then a closure or a weekday with no ranges.

## Agenda figures

`GET /api/tenants/{slug}/summary` is owner-only. It counts pending, confirmed, and completed bookings in the current Madrid month. Cancelled visits and no-shows are left out.

- Today’s count is how many of those start today.
- Expected revenue is the sum of service prices, not the deposits.
- Occupancy is booked minutes divided by open minutes. Open minutes are the weekly ranges, minus full-day closures, minus the part of a time block that sits inside a range. The percentage keeps one decimal. A month with no open minutes returns null.
- `next` is the earliest pending or confirmed booking that has not ended yet. It carries the customer, the service, the staff name when there is one, and `inProgress` when the start is already in the past. It is null when nothing is left ahead. Completed, cancelled, and no-show visits are not candidates. The agenda shows that visit above the three figures and opens its day when the owner presses it.

## Client cancellation and calendar

Every booking has a unique `cancelToken`. The public page is `/cita/{token}`. The client can cancel only a `PENDING` or `CONFIRMED` visit whose start is still in the future. The success page links there and also offers Google Calendar and an `.ics` download. The calendar title and description name the service and the business. They do not include the token.

## Subscription

| Plan | Monthly price | Services | Bookings per month |
| --- | --- | --- | --- |
| Esencial | 900 cents | 5 | 80 |
| Pro | 1900 cents | 15 | 300 |
| Estudio | 3900 cents | 50 | 1000 |

- New tenants start as `INCOMPLETE`.
- Checkout is created in `subscription` mode. The first checkout for a tenant with no `trialEndsAt` and no Stripe subscription sets `trial_period_days` to 7.
- Subscription webhooks persist `stripeCustomerId`, `stripeSubscriptionId`, and `trialEndsAt`.
- Status `trialing` becomes `TRIALING`. Status `active` becomes `ACTIVE` only when the price matches one of the three EUR amounts. The webhook then writes `planKey`, `maxServices`, and `maxBookingsPerMonth`. Any other amount is logged and does not change the plan.
- `past_due`, `unpaid`, and `paused` become `PAST_DUE`. `canceled` becomes `CANCELED`.

`subscriptionAcceptsBookings` allows new bookings when the status is `ACTIVE`, or when it is `TRIALING` and `trialEndsAt` is still in the future. The same rule runs for public bookings, checkout, and walk-ins. Service creation enforces `maxServices`. Booking creation, checkout, and walk-ins enforce `maxBookingsPerMonth`.

Pro keeps the price id in `STRIPE_PRO_PRICE_ID`. Esencial and Estudio are found or created as their own Stripe products, each with one monthly price. The billing portal can switch among those three prices. Putting more than one monthly price on a single product makes the portal reject the configuration.

## Niche payloads

`Tenant.niche` selects the Zod schema for `Booking.customFields`. Registration and manual creation offer the six public trades. An older tenant can still be saved with a legacy niche.

| Niche | Required shape |
| --- | --- |
| `AESTHETICS` | Treatment area, optional look notes, first visit |
| `BARBER` | Hair length, hair type, optional color notes, first visit |
| `TATTOO` | Placement, size, style, optional reference, touch-up, piercing |
| `PHOTO` | No extra fields. The public form asks for name, email, phone, and an optional note |
| `TRAINING` | Goal, level, first session |
| `DETAILING` | Vehicle, size, work area, first visit |
| `PET` | Pet name, species, optional breed, weight, and behavior notes |
| `EDUCATION` | Student, level, subject, optional group size and materials |
| `SALON` | Same shape as `BARBER` |

A walk-in stores an empty `customFields` object. It is entered at the desk, not through the public form.

## Time

Opening hours, closures, blocks, and slots use `Europe/Madrid`. `dayOfWeek` follows JavaScript: 0 is Sunday and 6 is Saturday. The public hours list is Monday first. Dates stored on closures and time blocks are `YYYY-MM-DD` in that zone.

## Public page

The business page reads the public tenant, the active services, and `GET /api/tenants/{slug}/hours`. The hero uses `primaryColor`, the page uses `secondaryColor`, and prices and the booking button use `accentColor`. Text on those colors is chosen from the luminance. The logo is rendered with `referrerPolicy="no-referrer"` so a host that blocks hotlinking can still be shown.

## Production process

The container is a multi-stage Node 24 build with `output: "standalone"`. On start, `scripts/start.sh` runs `prisma migrate deploy` and then `node server.js`. The image does not contain `.env`. Runtime secrets are injected by the host.

The public edge is a reverse proxy on ports 80 and 443. TLS ends there. The proxy forwards HTTP to the container `kivoo-web` on port 3000, over the external Docker network `web_proxy`. The app container does not publish that port on the host. `http://` and `www` redirect to `https://kivoo.pro`. The certificate is Let's Encrypt and covers the apex and `www`. The domain is already routed, so the same names are not added again in the proxy interface.

The database service is reachable from the web container on the Compose network. Its published port is bound to localhost for local development. Account passwords, the proxy admin, certificate files, and the Search Console verification token stay on the host.

## Search

`src/app/robots.ts` allows `/` and disallows the dashboard, super admin, API, login, registration, success page, cancel links, and `/*/book/`. `src/app/sitemap.ts` is built on each request from businesses whose subscription can take bookings and that have at least one active service.

A business page is rendered on the server. Its `<title>`, description, canonical URL, and JSON-LD (the trade’s schema.org type, opening hours, and service prices) are in the HTML before any client fetch. The booking form stays out of the index. So do the panel, the cancel token, and the receipt.

The home page describes Kivoo as a website and a software application, with the three monthly prices. It does not invent an address or a legal identity.

## What is intentionally out of the client

- Marking a deposit paid, or refunding one because the client cancelled.
- Choosing another tenant's id in a dashboard query.
- Granting the 7-day trial because the browser returned from Checkout. The trial exists when Stripe sends the subscription event.
- Treating the cancel token as a session, or copying it into the calendar event.

## Not built

Transactional email is not sent. Sign-in is email and password only. Clerk and Google login are not connected. The legal notice does not yet name the operator, and the privacy, terms, and processor pages are drafts that leave that identity blank. The cookie page describes `kivoo_session` only.
