# LBN League Manager

A full-stack web application for managing multiple Blood Bowl leagues: team
rosters, player progression, treasury, match reporting, standings, and admin
tooling. Built as a v1 (not MVP) per the project handoff spec — all 8
modules, all 8 pages, full role-based access control, an audit trail on
every mutation, and unit-tested critical game logic.

## Stack

- **Framework:** Next.js 16 (App Router, Turbopack, TypeScript strict mode)
- **Database:** PostgreSQL
- **ORM:** Prisma 7 (driver-adapter client via `@prisma/adapter-pg` + `pg`)
- **Auth:** Custom JWT (email/password, `jose` + `bcryptjs`), httpOnly cookie
  session, enforced in `src/proxy.ts` (Next 16's renamed `middleware`) and in
  every API route handler
- **Validation:** Zod on every API route
- **Testing:** Vitest, unit tests on all critical business logic
- **PDF/CSV export:** `pdf-lib` (standings/roster PDFs), hand-rolled CSV
  (audit log)

> Next.js 16 and Prisma 7 both shipped breaking changes after this model's
> training cutoff (renamed `middleware` → `proxy`, Prisma's new
> driver-adapter-only client with a generated TS output). This repo follows
> the current documented patterns for both — see `src/lib/prisma.ts` and
> `src/proxy.ts`.

## Getting started

### Prerequisites

- Node.js 20.9+
- A PostgreSQL 14+ database

### Setup

```bash
npm install
cp .env.example .env   # then edit DATABASE_URL / AUTH_SECRET
npm run db:migrate      # creates the schema (prisma migrate dev)
npm run db:seed         # seeds reference data (races, positions, skills,
                         # star players, inducements, injury table) from the
                         # LBN spreadsheet, plus a demo league/teams/users
npm run dev
```

Visit `http://localhost:3000`. Seeded accounts (see `prisma/seed.ts`,
password overridable via `SEED_ADMIN_PASSWORD` / `SEED_MANAGER_PASSWORD`):

| Email                    | Role            | Password       |
| ------------------------- | --------------- | -------------- |
| admin@lbn.local           | Admin            | ChangeMe123!    |
| manager1@lbn.local        | Manager          | ChangeMe123!    |
| manager2@lbn.local        | Manager          | ChangeMe123!    |
| spectator@lbn.local       | Spectator        | ChangeMe123!    |

**Change these before deploying anywhere real.**

### Scripts

| Command                | What it does                                             |
| ----------------------- | --------------------------------------------------------- |
| `npm run dev`            | Start the dev server                                      |
| `npm run build`          | Production build (Turbopack)                               |
| `npm run test`           | Run the Vitest unit test suite                             |
| `npm run typecheck`      | `tsc --noEmit`                                              |
| `npm run lint`           | ESLint                                                       |
| `npm run db:migrate`     | `prisma migrate dev`                                         |
| `npm run db:seed`        | `prisma db seed` (reference data + demo league)             |
| `npm run db:parse-xlsx`  | Re-parses `prisma/seed-source/*.xlsx` → `prisma/seed-data/*.json` (only needed if the source spreadsheet changes) |

## Data model & seed data

`prisma/schema.prisma` models the 5 core entities from the spec (League,
Team, Player, Match, MatchReport) as proper relational tables, plus
reference tables seeded from the source spreadsheet: `Race`, `Position`,
`Skill`, `StarPlayer`, `Inducement`, `InjuryType`, `SpecialRule`, and a
global `AuditLog`.

The original spreadsheet (`LBN_Comprehensive_Database.xlsx`) is committed
under `prisma/seed-source/` as the source of truth. `scripts/parse-xlsx.mts`
converts its 8 sheets into normalized JSON under `prisma/seed-data/`
(also committed, for a reviewable diff of exactly what gets seeded).
`prisma/seed.ts` reads that JSON and upserts it into Postgres, then creates
4 demo users and a demo league with 2 fully-rostered teams and one
scheduled fixture.

Two naming quirks in the source data are handled explicitly:

- `Position.race` (e.g. "Human") is the *miniature's* race, not the roster
  it belongs to — `raceTeamName` (e.g. "Amazon", "Humans") is what teams
  and the app actually key off.
- `Team.race` (roster names like "Humans", "Dwarfs") and `Race.name`
  (singular names like "Human", "Dwarf", from the reroll-cost sheet) don't
  always agree on pluralization. `src/lib/raceLookup.ts` does an exact
  match first, then falls back to a normalized comparison, when resolving
  a team's special rules (e.g. for Brutos Brutales SPP overrides).

## Business logic & tests

All the logic the spec calls out as "critical, needs unit tests" lives in
pure, DB-free functions under `src/lib/business/`, each with a matching
`__tests__/*.test.ts` file (85 tests total):

- `spp.ts` — SPP-per-action, with per-team special-rule overrides (e.g.
  Brutos Brutales: 2 SPP/TD, 3 SPP/cas instead of the standard 3/2)
- `progression.ts` — skill-category access (Primary/Secondary/None) and SPP
  cost validation (6 SPP skill / 8 SPP stat), natural stat-maximum
  enforcement (MA≤9, ST≤8, AG/PA≥2, AV≤11)
- `injury.ts` — the full D16 injury table, the Lasting Injury secondary D6
  stat-reduction roll, and niggling-injury roll persistence
- `treasury.ts` — signed-transaction application with overspend rejection
- `inducements.ts` — quantity-limit, team-restriction, and budget validation
- `standings.ts` — points computation and configurable tiebreaker sorting
  (most_wins / head_to_head / td_diff)
- `matchReport.ts` — orchestrates all of the above into the full
  match-report side-effect computation (results, SPP awards, treasury
  changes, W/D/L + points deltas)

API routes call these pure functions and then persist the result inside a
single `prisma.$transaction`, writing an `AuditLog` row alongside every
mutation (`src/lib/audit.ts`).

Run `npm run test` to execute the suite.

## Auth & roles

Login is email/password (`bcryptjs` hash, `jose`-signed JWT in an httpOnly
cookie). `src/proxy.ts` blocks unauthenticated requests to every route
except `/login`, and further blocks non-admins from `/admin/*`.
Route handlers additionally call `requireUser` / `requireRole` /
`canManageTeam` / `canActForTeam` (`src/lib/auth.ts`) for fine-grained,
per-entity authorization, matching the spec's role table:

| Role              | Can                                                                 |
| ------------------ | -------------------------------------------------------------------- |
| **Admin**          | Everything — leagues, all teams/players, submit/edit/rollback reports, users, audit log, exports |
| **Manager**        | Create a team in an open league; manage own team's roster/treasury/staff; submit reports for own team; view everything else read-only |
| **Assistant Coach** | Submit reports for teams they're assigned to (`TeamAssistantCoach`); read-only otherwise |
| **Spectator**      | Read-only everywhere                                                   |

## Known v1 scope decisions

- **Match report edit vs. rollback:** the spec asks for "edit/rollback."
  Implementing a true in-place edit that correctly re-derives every
  downstream SPP/treasury/injury effect from a diff is a lot of surface
  area for a v1. Instead, `PATCH /api/matches/:id/report` implements a full
  **rollback**: it reverses every SPP award, treasury transaction, W/D/L/
  points delta, and injury/stat effect the report caused, deletes the
  report, and reopens the match for a fresh submission — with the reason
  and timestamp logged to the audit trail either way. This gives admins a
  correct "undo and redo" path rather than a partial, easy-to-get-wrong
  edit.
- **Match winnings** use a flat per-outcome table (`treasury.ts`,
  `BASE_WINNINGS`) rather than a fan-attendance simulation, which the
  handoff doesn't specify.
- **Characteristic increases** are gated only by natural stat maximums
  (matching the handoff's flat "8 SPP for stat increase" rule), not by a
  position's primary/secondary access — real Blood Bowl gates *which* stat
  can improve by a random roll against primary/secondary access; the
  handoff simplifies advancement to direct purchase, so this app does too.
- `gamesPlayed` increments for any player who appears in a submitted
  match's player-action list (the app doesn't track a separate matchday
  starting-11 lineup).

## Deployment

- **App:** Vercel (or any Next.js 16 host) — set `DATABASE_URL` and
  `AUTH_SECRET` as environment variables.
- **Database:** Railway Postgres, or any managed Postgres. Run
  `npx prisma migrate deploy` against it once, then `npx prisma db seed` if
  you want the reference data + demo league.

## Project layout

```
prisma/schema.prisma       Data model
prisma/seed-source/        Original spreadsheet (source of truth)
prisma/seed-data/          Parsed JSON checked in for review
prisma/seed.ts             Seed script
scripts/parse-xlsx.mts     Spreadsheet → JSON converter
src/lib/business/          Pure, unit-tested game logic
src/lib/services/          Read-side aggregation shared by pages + API
src/lib/                   auth, session, audit, prisma client, export helpers
src/app/api/                Route handlers (REST-ish JSON API)
src/app/(auth)/login        Login page
src/app/(app)/              Authenticated app shell + the 8 spec pages
```
