# Courtside

A sports venue booking app. Customers find a venue, create an account and book a slot. Admins manage venues, slots and bookings.

**Live demo:** https://hudle-assignment.vercel.app (the first load can take about a minute while the free server wakes up)

**Stack:** React + TypeScript (Vite) with axios, Node.js + Express + TypeScript, PostgreSQL with Prisma ORM.

## Run it

With Docker:

```sh
docker compose up --build
```

Open http://localhost:8080. Demo venues with 30 days of slots are added on first start.
Anyone can browse; create an account with any email to book.
The admin area is at `/admin`, and the local demo password is `admin123`. The live demo uses a different one.

### Local development

Needs Node 22+ and PostgreSQL. This uses the database from Docker Compose; to use your own, change the URLs in `.env`.

```sh
cp .env.example .env
npm install
docker compose up -d db
npm run db:setup     # generate the Prisma client, create tables, add demo venues
npm run dev          # http://localhost:5173, API on :4000
```

To change the database, edit `server/prisma/schema.prisma`, then run `npm run migrate:dev -w server` and `npm run generate -w server`.

### Tests

```sh
npm test             # needs the database running
npm run typecheck
```

Server tests call the real API against a separate PostgreSQL database (`TEST_DATABASE_URL`), which is created automatically and wiped on every run. They include 20 simultaneous requests for the same slot. Client tests cover signing in and booking.

## Architecture

```mermaid
flowchart TB
    customer(["Customer"])
    admin(["Admin"])

    subgraph web["Web app: React + Vite"]
        pages["Customer pages<br/>venues, slots, sign in, my bookings"]
        adminPages["Admin pages<br/>venues, slots, bookings"]
        hooks["Data hooks<br/>useApi, useAction"]
        cache[("Cache in localStorage<br/>venue data only")]
        client["API client<br/>axios"]
        pages --> hooks
        adminPages --> hooks
        hooks <--> cache
        hooks --> client
    end

    subgraph api["API server: Node.js + Express"]
        publicRoutes["Public routes<br/>/api/venues, /api/auth, /api/bookings"]
        adminRoutes["Admin routes<br/>/api/admin, admin token required"]
        auth["Auth<br/>login controller, token middleware"]
        services["Services<br/>booking rules"]
        prisma["Prisma ORM"]
        publicRoutes --> services
        adminRoutes --> services
        services --> prisma
        publicRoutes --> auth
        adminRoutes --> auth
        auth --> prisma
    end

    subgraph db["PostgreSQL"]
        tables[("customers<br/>venues<br/>slots<br/>bookings")]
        rules["Enforced on every write<br/>one booking per slot<br/>no overlapping slots<br/>one account per email"]
        rules -.- tables
    end

    customer --> web
    admin --> web
    web -->|"JSON over HTTP"| api
    api -->|"SQL"| db

    classDef box fill:#ffffff,stroke:#b5aea8,color:#14110f
    classDef person fill:#14110f,stroke:#14110f,color:#ffffff
    classDef rule fill:#ffffff,stroke:#ff6b2c,stroke-width:3px,color:#14110f
    class pages,adminPages,hooks,cache,client,publicRoutes,adminRoutes,auth,services,prisma,tables box
    class customer,admin person
    class rules rule
    style web fill:#f6f4f2,stroke:#e6e2de,color:#14110f
    style api fill:#f6f4f2,stroke:#e6e2de,color:#14110f
    style db fill:#f6f4f2,stroke:#e6e2de,color:#14110f
```

Pages load data with `useApi` (`useEffect` and axios), which shows a cached copy of venue data first and then the latest from the server. `useAction` runs bookings, cancellations and admin changes, then clears the cache so everything reloads.

Routes check the input (Zod) and hand over to services, which hold the business rules. Signing up and logging in have their own controller, and `authMiddleware` or `adminMiddleware` checks the token before protected routes. In production, Express also serves the built web app, so there is one container to deploy plus the database.

## Project structure

```
server/
  prisma/         schema and migrations
  src/routes/     HTTP: parse input, call a service, send the response
  src/controllers/ sign-up, login and admin login
  src/middleware/ checks the token before protected routes
  src/services/   business rules and queries for venues, slots, bookings
  src/lib/        validation, passwords, time, errors, response helpers
  test/           API tests
client/
  src/pages/      one file per screen (admin/ for the admin area)
  src/components/ shared UI
  src/lib/        axios API client, signed-in account, data-loading hooks, localStorage cache, formatting
```

## Decisions worth knowing

- **Double booking is prevented by the database.** Booking locks the slot's row, so when two people book at once, one succeeds and the other is told the slot was just taken. Behind that, a partial unique index (declared in `schema.prisma`) allows only one confirmed booking per slot. Cancelled bookings stay as history without holding the slot.
- **Slots can't overlap.** An exclusion constraint on venue and time range enforces this. Prisma's schema can't express it, so it is written by hand in the first migration. Adding slots over existing ones skips the clashes.
- **Booking needs an account; browsing doesn't.** Customers sign in with email and password, inside the booking window if needed, so the chosen slot isn't lost. Their details fill in the booking form and their bookings are there on any device.
- **Passwords are hashed with bcrypt**, which is slow on purpose and salts each one. Signing in returns a token that lasts 30 days (12 hours for admins). Tokens carry a role, so a customer's token can't open the admin area. The token is kept in localStorage, which is simple but readable by any script on the page; a strict content security policy limits that risk.
- **Venue data is cached in the browser** (localStorage, 10 minutes). Pages show the saved copy at once and always fetch the latest behind it. Slots are never cached, so availability is current, and neither are bookings, which hold personal details.
- **Prices are per hour** and pro-rated to the slot's length. A booking keeps the price it was made at, even if the venue's price changes later.
- **Times are Indian Standard Time**, whatever timezone the visitor's device uses.
- **Slots with bookings are protected.** An admin has to cancel the booking before blocking the slot. Slots with past bookings can be blocked but not deleted.
- **Prisma is pinned to 7.10.1**, the current stable version. npm's default is an 8.0 release candidate.
- **Photos are free stock images from [Unsplash](https://unsplash.com/license)**, chosen by sport and loaded from their servers. If one can't load, a drawing of that sport's court is shown.

### Left out

Password reset and email verification (both need an email service), online payment (customers pay at the venue), email/SMS confirmations, and individual admin accounts (there is one shared password).

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/venues?q=&sport=&city=&sort=` | Search venues |
| GET | `/api/venues/filters` | Sports and cities to filter by |
| GET | `/api/venues/:id` | Venue details |
| GET | `/api/venues/:id/slots?date=YYYY-MM-DD` | Upcoming slots on a date |
| POST | `/api/auth/signup` | Create an account, get a token |
| POST | `/api/auth/login` | Sign in, get a token |
| POST | `/api/bookings` | Book a slot (signed in) |
| GET | `/api/bookings` | Your bookings (signed in) |
| POST | `/api/bookings/:reference/cancel` | Cancel your upcoming booking (signed in) |
| POST | `/api/admin/login` | Get an admin token |
| GET, POST | `/api/admin/venues` | List or add venues |
| GET, PUT | `/api/admin/venues/:id` | View or edit a venue |
| GET, POST | `/api/admin/venues/:id/slots` | List or add slots |
| PATCH, DELETE | `/api/admin/slots/:id` | Block, unblock or delete a slot |
| GET | `/api/admin/bookings` | Search bookings |
| POST | `/api/admin/bookings/:id/cancel` | Cancel a booking |

Signed-in requests send `Authorization: Bearer <token>`. Errors look like `{ "error": { "code", "message", "fields"? } }`.

## Deploy

The Docker image serves both the API and the web app, so it runs anywhere that takes a Dockerfile and a PostgreSQL URL. `render.yaml` is a blueprint for Render: push the repo and choose **New > Blueprint**. Render generates the admin password, which is shown under the service's **Environment** tab.

The live demo runs the web app on Vercel, with `client` as the root directory. `client/vercel.json` sends `/api` requests to the API on Render, so to deploy your own copy, change the URL there.
