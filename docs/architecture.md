# SkillSwap architecture

SkillSwap is a modular monolith: one React SPA, one Express REST API with Socket.io attached to the same HTTP server, and one MongoDB database. The client and server are separate npm projects (`client/`, `server/`).

## Layers

```
React SPA (Vite, ESM)
  ├── Axios (cookies, refresh-on-401, X-Requested-With)
  ├── React Router (public auth routes + protected app shell)
  └── Socket.io client (reads the ss_access cookie from the handshake)

Express API (CommonJS, /api/v1)
  ├── auth routes        → OTP, login, refresh rotation, logout, password reset
  ├── users/profile      → own profile, skills offered/needed, proofs, account deletion
  ├── skills + marketplace → catalog, autocomplete, search/filters/pagination/ranking, matches, insights
  ├── swaps             → request lifecycle, anti-spam, completion, no-show, auto-resolve
  ├── chat, blocks, reports → REST history + Socket.io rooms
  ├── reviews           → completed-swap reviews, 24h edit window
  └── admin             → reports, custom-skill approval, user disable/enable (role admin)

MongoDB (Mongoose models + indexes)
  └── Nodemailer (OTP / reset link; console fallback when SMTP is absent)
```

Every request/response uses the envelope:

```json
// success
{ "success": true, "data": {}, "meta": {} }
// error
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [] } }
```

## Design decisions

- **Token delivery:** both tokens are `httpOnly` cookies (`ss_access` for 15 minutes on path `/`, `ss_refresh` for 7 days on path `/api/v1/auth`). No endpoint returns a token.
- **CSRF:** access cookies are `SameSite=None; Secure` in production and `SameSite=Lax` in development. Mutating requests must be JSON and include `X-Requested-With: XMLHttpRequest`; the origin is checked against the strict CORS whitelist.
- **Validation:** zod on every body/query/params input at the route boundary.
- **Defence in depth:** helmet, cors whitelist, express-rate-limit (global, auth, login, OTP limiters), express-mongo-sanitize, cookie-parser.
- **Authorization:** ownership checks in service/controller before any mutation; non-participants get 404 on private resources.
- **Serializers:** never return password hashes, OTP/reset fields, tokens, or (for public profiles) email and roll number.
- **CommonJS on the server** so Jest mocking and Supertest stay simple; the client is ESM (Vite default).

## Data model (Mermaid ER)

```mermaid
erDiagram
    USER ||--o{ SWAP : "as participant"
    USER ||--o{ MESSAGE : "sends"
    USER ||--o{ REVIEW : "writes"
    USER ||--o{ REPORT : "files"
    USER ||--o{ BLOCK : "blocks"
    SWAP ||--o{ MESSAGE : "contains"
    SWAP ||--o{ REVIEW : "has"
    SWAP ||--o{ REPORT : "has"

    USER {
        string _id
        string email
        string rollNumber
        string role
        string branch
        int year
        bool isVerified
        bool isDisabled
        bool isDeleted
    }
    SKILL {
        string _id
        string name
        string slug
        string status
    }
    REFRESH_TOKEN {
        string _id
        string tokenHash
        date expiresAt
    }
    SWAP {
        string _id
        string status
    }
    MESSAGE {
        string _id
    }
    REVIEW {
        string _id
    }
    REPORT {
        string _id
    }
    BLOCK {
        string _id
    }
```

Relationships in words:

- Users reference Skills through embedded `skillsOffered` / `skillsNeeded` entries (each entry carries a Skill ref plus slug, level, proof links, and badge info).
- Swaps connect two Users and two Skills; Messages belong to a Swap; Reviews belong to a Swap and two Users (reviewer → reviewee).
- RefreshToken rows are opaque tokens stored as SHA-256 hashes with a TTL index.
- Reports and Blocks connect Users (Block is a unique pair).

## Auth flow (summary)

1. `POST /api/v1/auth/register` validates a college email (`abes.ac.in` by default), password rules, and profile basics; an unverified user is created and a 6-digit OTP (10 min TTL) is sent.
2. `POST /api/v1/auth/verify-otp` verifies the OTP (max 5 attempts), marks the user verified, and sets the `ss_access` (15 min) and `ss_refresh` (7 days) cookies.
3. `POST /api/v1/auth/login` verifies credentials plus verified/active status and sets the same cookies.
4. `POST /api/v1/auth/refresh` rotates the refresh token, detects reuse (revoking the whole session family), and sets new cookies.
5. `POST /api/v1/auth/logout` revokes the current refresh token and clears cookies.
6. `POST /api/v1/auth/forgot-password` / `reset-password` handle the reset link (token stored hashed with expiry).

Socket.io handshakes read the `ss_access` cookie and verify the JWT (`type: 'access'`) plus an active, non-deleted user; invalid handshakes are rejected with `connect_error` (`UNAUTHORIZED`).

## Swap flow (summary)

```
pending --accept--> accepted --schedule--> scheduled
  |                    |                     |
  | reject (cancelled + closureReason 'rejected')  |  no-show report (after scheduledAt, before any completion confirmation)
  |                    |                     |  -> other participant recorded as no-show, noShowCount++, trust recalculated
  +----cancel (pending/accepted/scheduled, before any completion confirmation)----> cancelled
  scheduled --both confirm-completion--> completed (first confirmation sets autoResolveAt = now + 7 days)
```

- Anti-spam: no self-requests; max 5 outgoing pending requests per user; no duplicate active request for the same requester → recipient → requested skill; 7-day cooldown after any rejected swap between the pair (429 with retry-after).
- Completion: both participants must confirm, each once, from `scheduled`. The second confirmation completes the swap immediately.
- Auto-resolve: a periodic job (and an exported function for tests) completes swaps where exactly one side confirmed and 7 days passed; the swap is flagged for admin and trust/badges are recalculated.

## Chat flow (summary)

- One accepted swap = one chat room `swap:<swapId>`; user presence room `user:<userId>`.
- `chat:join` / `chat:send` re-check socket user, swap status, and blocks on every event; messages are persisted in MongoDB before they are emitted.
- Profanity is masked before persistence; history is paginated and unread counts come from `readBy`.

## Marketplace and trust (summary)

- Skill slugs are normalized (`React`/`ReactJS`/`react.js` → `react`, `Node.js` → `nodejs`, `C++` → `cpp`, `Machine Learning` → `machine-learning`).
- Custom skills are created as `pending` / `unreviewed` and can be approved (or rejected) by an admin; approval clears `unreviewed` on all referencing user subdocuments.
- Trust score (0–100) is computed in a single recalculation service from email verification, profile completeness, proof links, completed swaps, Bayesian-smoothed ratings, and no-show penalties; badges (`Community Verified`, `Proof added`, `Self-declared`) are recalculated after profile changes, swap completion, review changes, admin approval, and account changes.
