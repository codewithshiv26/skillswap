# SkillSwap — Project Plan

> Peer-to-peer student skill exchange for ABES Engineering College (CSE-DS, Sem III).
> Status: **Draft for approval** — no feature code, git init, or GitHub repo creation has been done yet.

## 1. Goal and viva framing

SkillSwap lets verified college students **offer skills they can teach** and **ask for skills they want to learn**. The platform matches two-way overlaps, manages the full swap lifecycle, enables chat only inside accepted swaps, and turns completed swaps into trust signals (badges, ratings, trust score).

The project is intentionally a **modular monolith**: one React SPA, one Express REST API, one MongoDB database, and Socket.io attached to the same HTTP server. That keeps the Sem III scope realistic while still demonstrating production-minded choices: refresh-token rotation, server-side socket authorization, input validation, rate limiting, indexes, and automated tests.

**Target directory:** `/home/shulin/Documents/Default Project/skillswap` (sibling of the existing `campusvault` repo; the current working directory is an unrelated project and will not be modified).

---

## 2. Skills available and how they are used

Available in this environment: `better-ui`, `browser`, `find-skills`, `frontend-design`, `improve`, `improve-animations`, `improve-ui`, `opencode`, `report`.

Loaded for this project: `frontend-design` (visual direction and UI quality), `browser` (manual/browser verification of the running UI), `better-ui` (polish rules: radii, focus states, icon strokes, hover behavior, overlay scrolling), and `find-skills` (checked the catalog).

There is no installed skill specifically for Git/commits, Node/Express/MongoDB/API work, security review, or documentation. Those parts will follow the conventions in `AGENTS.md` and the checklists in this plan.

---

## 3. Fixed stack and engineering choices

| Layer | Choice | Why |
| --- | --- | --- |
| Client | React 18 + Vite, React Router DOM 6, Tailwind CSS 3.4, Axios, Socket.io client | Fast dev server, explicit routing, utility CSS with a small custom token layer |
| Server | Node.js 20+, Express 4, Mongoose 8 | Stable, well-understood, easy to defend in a viva |
| Database | MongoDB Atlas (runtime), `mongodb-memory-server` (tests) | Atlas for deployment; isolated in-memory DB for repeatable Jest runs |
| Auth | JWT access token (15 min) + opaque rotating refresh token (7 days), bcrypt cost 12 | Short-lived access, server-revocable refresh sessions |
| Realtime | Socket.io 4, same HTTP server | Authenticated rooms per accepted swap |
| Validation | zod on every body/query/params input | One validation boundary, consistent 400 errors |
| Security | helmet, cors whitelist, express-rate-limit, express-mongo-sanitize, cookie-parser | Defence in depth |
| Testing | Jest + Supertest + `socket.io-client` integration tests | Covers REST rules and socket authorization |
| Tooling | ESLint flat config, Prettier, GitHub Actions, Postman | Consistent quality gate |

**Module systems:** client is ESM (Vite default); server uses CommonJS so Jest mocking and Supertest stay simple and reliable without transpilation.

**Token delivery decision:** to honour “never return password hashes or tokens in bodies”, **both** tokens are set as `httpOnly` cookies: `ss_access` (15 min, path `/`) and `ss_refresh` (7 days, path `/api/v1/auth`). No endpoint returns a token. Browser requests use `withCredentials: true`; Socket.io reads `ss_access` from the handshake cookie. API clients (Postman, Supertest agents) use a cookie jar.

**CSRF mitigation:** access cookies are `SameSite=None; Secure` in production (needed for Vercel → Render) and `SameSite=Lax` in development. Because `SameSite=None` cookies travel cross-site, every mutating request must be JSON and include `X-Requested-With: XMLHttpRequest`; the origin is checked against the strict CORS whitelist. HTML forms cannot send either, so form-based CSRF is blocked. Socket.io handshakes use the same origin whitelist.

---

## 4. Architecture

```
React SPA (Vite)
  ├── Axios (cookies, refresh-on-401, X-Requested-With)
  ├── React Router (public auth routes + protected app shell)
  ├── ThemeContext (class-based dark mode)
  └── SocketContext (authenticated chat connection)
          │  HTTPS / WSS
          ▼
Express API  /api/v1
  ├── auth routes → OTP, login, refresh rotation, reset
  ├── users/profile → skills offered/needed, proofs, delete account
  ├── skills + marketplace → catalog, search, filters, matches, insights
  ├── swaps → request lifecycle, anti-spam, completion, no-show, auto-resolve
  ├── reviews → completed-swap reviews, 24h edit window
  ├── chat/reports/blocks → REST history + Socket.io rooms
  └── admin → reports, custom-skill approval, user disable/enable
          │
          ├── MongoDB Atlas (Mongoose models + indexes)
          └── Nodemailer (OTP / reset link; dev console fallback when SMTP absent)
```

---

## 5. Design direction (from the `frontend-design` and `better-ui` skills)

**Concept:** *Campus noticeboard meets risograph lab manual.* SkillSwap should feel like a student exchange board, not a generic SaaS dashboard. Index-card skill sheets, stamped verification badges, highlighter marks, and a single bold "swap board" hero make the product recognisable.

### Tokens

| Token | Light | Dark |
| --- | --- | --- |
| Paper / canvas | `#F3F6FA` (cool chalk) | `#0C1322` (ink navy) |
| Surface | `#FFFFFF` | `#141E33` |
| Ink / text | `#16213A` (navy ink) | `#E8EDF7` |
| Muted text | `#5B6780` | `#9AA8C2` |
| Cobalt (primary) | `#2D5BFF` | `#7C9BFF` |
| Riso pink (accent) | `#FF5C8A` | `#FF7FA3` |
| Highlighter | `#FFD166` | `#F2C14E` |
| Teal (success) | `#0E8F7E` | `#3FC7B3` |
| Danger | `#D64550` | `#FF7A84` |

- Avoids the generic cream + terracotta, near-black + acid-green, and identical rounded-card SaaS looks.
- Dark mode is a first-class palette, toggled via a `dark` class and stored in `localStorage`.

### Typography

- **Display:** Bricolage Grotesque (600/700, tight tracking) for the wordmark, page titles, and card skill names.
- **Body/UI:** IBM Plex Sans (400/500/600) for readable forms, chat, and metadata.
- No all-caps eyebrow labels; labels are sentence case. Eyebrows are avoided unless they carry real information.

### Layout and components

- Mobile-first single column with a bottom tab bar on small screens; desktop uses a 12-column grid capped at 1240px, left-aligned content.
- Primary memorable element: the **Swap Board** — asymmetric skill cards split into “Can teach” and “Wants to learn” halves with highlighter accents and stamped badges (`Self-declared`, `Proof added`, `Community Verified`).
- Swap detail is a vertical ticket timeline (requested → accepted → scheduled → completed) with chat docked beside it on desktop.
- Quiet surfaces: borders and layered shadows only where they add structure; focus rings are always visible; icon strokes match text weight.
- Motion is restrained: one entrance moment, purposeful drawer/modal transitions, typing dots, and `prefers-reduced-motion` support.
- Loading skeletons for lists/cards, toast notifications, plain-language empty states, inline form errors, and accessible labels/ARIA for dialogs, tabs, and icon buttons.

**Self-critique before build:** an earlier idea of warm cream + serif + clay was rejected as the current AI-design default. The cool-chalk/risograph direction is tied to campus stationery and exchange slips, and the split skill card is specific to SkillSwap’s “teach / learn” model.

---

## 6. Data model (MongoDB / Mongoose)

### 6.1 `User`

```
name, email (unique, lowercase), rollNumber (unique, uppercase, private),
passwordHash (select:false), role: 'user' | 'admin',
branch: 'CSE' | 'CSE-DS' | 'IT' | 'ECE' | 'EEE' | 'ME' | 'CE' | 'Other',
year: 1..4, bio (max 500), avatarUrl (nullable http/https),
isVerified, isDisabled, disabledReason, disabledAt,
isDeleted, deletedAt,

otpHash, otpExpiresAt, otpAttempts, otpLastSentAt       (all select:false)
passwordResetTokenHash, passwordResetExpiresAt          (all select:false)

skillsOffered: [{
  skill: ObjectId(Skill), slug, name,
  level: 'Beginner' | 'Intermediate' | 'Advanced',
  proofLinks: [{ label?, url }],                         // max 5, http/https only
  badge: 'Self-declared' | 'Proof added' | 'Community Verified',
  unreviewed: Boolean,                                   // true for pending custom skills
  stats: { completedSwaps, ratingCount, ratingSum, averageRating }
}],
skillsNeeded: [{ skill: ObjectId(Skill), slug, name, unreviewed }],

averageRating, reviewCount, completedSwaps, noShowCount,
trustScore (default 0), trustBreakdown: { email, profile, proofs, swaps, rating, reviewCount, noShowPenalty },
createdAt, updatedAt
```

**Indexes:** unique `email`; unique `rollNumber`; text index on `name`, `bio`, `skillsOffered.name`, `skillsOffered.slug`, `skillsNeeded.name`, `skillsNeeded.slug`; `{ branch: 1, year: 1, trustScore: -1 }`; `{ 'skillsOffered.slug': 1, 'skillsOffered.level': 1, 'skillsOffered.badge': 1 }`; `{ isDisabled: 1, isDeleted: 1, trustScore: -1 }`.

### 6.2 `Skill`

```
name, slug (unique), aliases: [String], category,
status: 'approved' | 'pending' | 'rejected',
isApproved, source: 'catalog' | 'custom',
createdBy (ObjectId User, nullable), approvedBy, approvedAt,
createdAt, updatedAt
```

**Indexes:** unique `slug`; text index on `name`, `aliases`, `category`; `{ status: 1, name: 1 }`.

### 6.3 `RefreshToken`

```
user, tokenHash (unique, SHA-256 of raw opaque token),
expiresAt (TTL index, expireAfterSeconds: 0),
revokedAt, replacedByTokenHash, createdAt
```

**Indexes:** unique `tokenHash`; TTL `expiresAt`; `{ user: 1, revokedAt: 1 }`.

### 6.4 `Swap`

```
requester, recipient,
requestedSkill: { skill, slug, name },    // recipient teaches
offeredSkill:   { skill, slug, name },    // requester teaches
message (10..500), expectedSessions (1..20), sessionDurationMinutes (15..240),
status: 'pending' | 'accepted' | 'scheduled' | 'completed' | 'cancelled' | 'no-show',
closureReason: null | 'rejected' | 'cancelled_by_requester' | 'cancelled_by_recipient',
scheduledAt, acceptedAt, rejectedAt, cancelledAt, cancelledBy, completedAt,
completion: {
  confirmations: [ObjectId User],          // max 2, unique
  firstConfirmedAt, secondConfirmedAt, autoResolveAt,
  autoResolved: Boolean
},
noShow: { reportedBy, reportedUser, reason } | null, reportedAt,
flaggedForAdmin, flagReason,
createdAt, updatedAt
```

**Indexes:** `{ requester: 1, status: 1, createdAt: -1 }`; `{ recipient: 1, status: 1, createdAt: -1 }`; `{ requester: 1, recipient: 1, requestedSkill.slug: 1, status: 1 }`; `{ status: 1, 'completion.autoResolveAt': 1 }`.

### 6.5 `Message`

```
swap, sender, body, readBy: [ObjectId User], createdAt, updatedAt
```

**Indexes:** `{ swap: 1, createdAt: -1, _id: -1 }`; `{ swap: 1, sender: 1, readBy: 1 }`.

### 6.6 `Review`

```
swap, reviewer, reviewee, rating (integer 1..5), text (5..1000),
skillSlug (skill the reviewee taught in this swap), editedAt, createdAt, updatedAt
```

**Indexes:** unique `{ swap: 1, reviewer: 1 }`; `{ reviewee: 1, createdAt: -1 }`.

### 6.7 `Report`

```
reporter, reportedUser, swap (nullable), message (nullable),
category: 'harassment' | 'spam' | 'inappropriate' | 'no_show' | 'other',
description (10..1000), status: 'open' | 'reviewed' | 'dismissed' | 'actioned',
adminNote, reviewedBy, reviewedAt, createdAt, updatedAt
```

**Indexes:** `{ status: 1, createdAt: -1 }`; `{ reportedUser: 1, createdAt: -1 }`.

### 6.8 `Block`

```
blocker, blocked, createdAt
```

**Indexes:** unique `{ blocker: 1, blocked: 1 }`; `{ blocked: 1 }`.

**Relationships:** Users ↔ Skills (embedded offered/needed with Skill refs); Swaps connect two Users and two Skills; Messages belong to a Swap; Reviews belong to a Swap and two Users; Reports/Blocks connect Users. No separate Conversation collection is needed because **one accepted swap = one chat room**.

---

## 7. Core rules and algorithms

### 7.1 Skill normalization and catalog

- Predefined catalog seed (~50 skills) with canonical names, slugs, aliases, and categories.
- `normalizeSkillSlug(raw)`: trim → lowercase → NFKD strip diacritics → apply alias map → `#`→`sharp`, `++`→`pp`, `&`→`and` → non-alphanumerics to `-` → collapse dashes. Examples: `React`, `ReactJS`, `react.js` → `react`; `Node.js` → `nodejs`; `C++` → `cpp`; `Machine Learning` → `machine-learning`.
- Resolution order: explicit `skillId` → catalog alias/slug lookup → existing skill → new `Skill` with `status: 'pending'`, `isApproved: false`, `source: 'custom'`.
- Custom/pending skills are allowed on profiles immediately but flagged **`unreviewed`** in the UI until an admin approves them. Approval clears `unreviewed` on all referencing user subdocuments.

### 7.2 Badges (per offered skill)

1. `Community Verified` when that skill has ≥ 3 completed swaps where the user taught it **and** the average review rating for those swaps is ≥ 4 (with at least one review).
2. Else `Proof added` when at least one valid proof link is attached.
3. Else `Self-declared`.

Badge/stats are recalculated by a single server service after profile skill changes, swap completion, review creation/edit, admin approval, and account changes.

### 7.3 Trust score (0–100)

```
emailPoints   = isVerified ? 5 : 0
profilePoints = (bio >= 20 ? 2 : 0) + (avatarUrl ? 1 : 0)
              + (offered.length >= 1 ? 1 : 0) + (needed.length >= 1 ? 1 : 0)
proofPoints   = min(totalProofLinks, 3) * 5                     // max 15
swapPoints    = min(completedSwaps, 10) * 2.5                   // max 25
bayesian      = (averageRating * reviewCount + 3.5 * 3) / (reviewCount + 3)
ratingPoints  = reviewCount > 0 ? 35 * (bayesian / 5) : 0        // max 35
countPoints   = min(reviewCount, 5) * 3                          // max 15
noShowPenalty = min(noShowCount, 5) * 5                          // max 25
trustScore    = round(clamp(sum, 0, 100), 2)
```

- Bayesian smoothing prevents a single 5-star review from looking as strong as many reviews.
- Review count is also rewarded separately, as required.
- Full breakdown is returned on the user’s own profile for transparency.
- Marketplace default ranking: `trustScore` desc, `averageRating` desc, `reviewCount` desc, `createdAt` desc.
- New users (`reviewCount === 0`) expose `averageRating: null` and `ratingLabel: "New member"`; the UI never shows a blank or fake 0-star rating.

### 7.4 Matching and insights

- `myNeeded ∩ theirOffered` → `theyTeachYou`; `myOffered ∩ theirNeeded` → `youTeachThem`.
- `isPerfect` when both sets are non-empty; score = `2×|theyTeachYou| + 2×|youTeachThem| + 5×(isPerfect)`.
- Return candidates with at least one overlap, sorted perfect-first then score, trust score, rating.
- Insights aggregate offered skills → **Popular**, needed skills → **Most wanted** (top 8 each).
- Marketplace list always excludes self, deleted, disabled, and blocked users.
- The client debounces search input (300 ms) before calling `/marketplace` or `/skills`; filter changes reset to page 1.

### 7.5 Swap lifecycle

```
pending ──accept──▶ accepted ──schedule──▶ scheduled ──both confirm──▶ completed
   │                   │                      │
   ├─reject────────────┴──────cancel──────────┤
   │  → cancelled                             ├─report no-show (after scheduledAt, before any confirmation) → no-show
   │  closureReason='rejected'                └─one confirms → auto-complete + flag after 7 days
```

- Status enum stays exactly as required: `pending → accepted → scheduled → completed | cancelled | no-show`.
- **Reject** is stored as `status: 'cancelled'` + `closureReason: 'rejected'`, `rejectedAt`; this keeps the requested status list without adding a seventh state.
- **Anti-spam:** no self-request; max 5 outgoing pending requests per user; no duplicate active request for the same requester → recipient → requested skill (pending/accepted/scheduled); 7-day cooldown after any rejected swap between the pair (429 with retry-after). Both skills must exist on the relevant profiles.
- **Accept/reject:** recipient only, from `pending`.
- **Schedule:** either participant, from `accepted` or `scheduled`; future time within 90 days; blocked once any completion confirmation exists.
- **Completion:** both participants must confirm, each once, from `scheduled`. First confirmation sets `autoResolveAt = now + 7 days`. Second confirmation completes immediately.
- **Auto-resolve:** a periodic server job (and an exported function for tests) completes swaps where exactly one side confirmed and 7 days passed, sets `autoResolved: true`, `flaggedForAdmin: true`, and recalculates trust/badges. This prevents ghosting from freezing a swap forever.
- **No-show:** either participant, only when `scheduledAt <= now` and no completion confirmation exists; the other participant is recorded as the no-show, `noShowCount` increments, trust is recalculated, and chat closes.
- **Cancel:** either participant from `pending`/`accepted`/`scheduled`, only before any completion confirmation.
- Notifications: none beyond in-app lists/unread counts (no email notifications for swaps in this scope).

---

## 8. API surface (`/api/v1`)

All responses use a consistent envelope:

```json
// success
{ "success": true, "data": { }, "meta": { } }
// error
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [] } }
```

Public: `GET /health`, `/auth/register`, `/auth/verify-otp`, `/auth/resend-otp`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`. Everything else requires a valid access cookie; `/admin/*` also requires `role === 'admin'`.

### Auth

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Validate college email domain + password + profile basics; create unverified user; send 6-digit OTP (10 min TTL) |
| POST | `/auth/verify-otp` | Verify OTP (max 5 attempts), mark verified, set access + refresh cookies |
| POST | `/auth/resend-otp` | New OTP for unverified account, resets attempts, rate-limited + cooldown |
| POST | `/auth/login` | Verify credentials and verified/active status; set cookies |
| POST | `/auth/refresh` | Rotate refresh token, detect reuse, set new cookies |
| POST | `/auth/logout` | Revoke current refresh token, clear cookies |
| POST | `/auth/forgot-password` | Always generic 200; email expiring reset link if account exists |
| POST | `/auth/reset-password` | Consume hashed expiring token, update password, revoke all refresh tokens |

Rate limiting: global API limiter + auth limiter + stricter login/OTP limiters; limits configurable by env and the OTP also has the 5-attempt DB rule. OTP/reset emails go through Nodemailer when SMTP is configured; in development without SMTP, the OTP or reset link is logged to the server console only (never returned in a response), while production requires SMTP.

### Users and profile

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/users/me` | Own private profile incl. email, roll number, trust breakdown |
| PATCH | `/users/me` | Update name, branch, year, bio, avatarUrl, rollNumber |
| PUT | `/users/me/skills/offered` | Replace offered skills: `[{ skillId?, name?, level, proofLinks? }]`, max 10 |
| PUT | `/users/me/skills/needed` | Replace needed skills: `[{ skillId?, name? }]`, max 10 |
| DELETE | `/users/me` | Confirm password + `confirm: "DELETE"`; anonymize user, reviews/messages display as “Deleted member”, revoke sessions |
| GET | `/users/:id` | Public profile (never email, rollNumber, OTP/reset fields, tokens; skills, badges, trust score, rating label) |
| GET | `/users/:id/reviews` | Paginated public reviews about a user |

### Skills and marketplace

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/skills?q=&limit=20` | Autocomplete: approved catalog + own pending customs |
| POST | `/skills` | Resolve or create a custom skill (pending, unreviewed) |
| GET | `/marketplace` | Text search + filters `skill`, `branch`, `year`, `level`, `verifiedOnly`; `page`, `limit`, `sort=trust\|rating\|newest` |
| GET | `/marketplace/matches` | Two-way overlap suggestions with `isPerfect` tag and match lists |
| GET | `/marketplace/insights` | Popular and most-wanted skills |

### Swaps

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/swaps` | Create request: `recipientId`, `requestedSkill` slug, `offeredSkill` slug, `message`, `expectedSessions`, `sessionDurationMinutes` |
| GET | `/swaps?role=all\|sent\|received&status=&page=&limit=` | My swaps, newest activity first, participant summary only |
| GET | `/swaps/:id` | Participant-only detail incl. completion state and my/their review if present |
| PATCH | `/swaps/:id/accept` | Recipient accepts pending request |
| PATCH | `/swaps/:id/reject` | Recipient declines pending request (`cancelled` + `closureReason: 'rejected'`) |
| PATCH | `/swaps/:id/cancel` | Either participant cancels before completion confirmation |
| PATCH | `/swaps/:id/schedule` | Either participant sets/reschedules `scheduledAt` |
| PATCH | `/swaps/:id/confirm-completion` | Either participant confirms attendance/completion |
| PATCH | `/swaps/:id/report-no-show` | Either participant reports the other after scheduled time; optional reason |

### Chat, blocks, reports

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/swaps/:id/messages?cursor=&limit=30` | Paginated history for participant if swap was accepted |
| POST | `/swaps/:id/messages/read` | REST fallback to mark messages read |
| GET | `/chat/unread` | `{ total, bySwap: [{ swapId, unread }] }` |
| GET | `/blocks` | My blocked users |
| POST | `/blocks` | Block a user: `{ userId }` (blocks swaps both ways, chat, marketplace visibility) |
| DELETE | `/blocks/:userId` | Unblock |
| POST | `/reports` | Report user/message/swap: `{ reportedUser, swapId?, messageId?, category, description }` |

### Reviews

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/swaps/:id/reviews` | `{ rating 1..5, text 5..1000 }`; participant only, swap `completed`, one per reviewer per swap, reviewee is the other participant |
| PATCH | `/reviews/:id` | Author-only edit within 24h of creation; recalculates aggregates/trust/badges |

### Admin (role `admin`)

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/reports?status=&page=&limit=` | List reports with reporter/reported summaries |
| PATCH | `/admin/reports/:id` | Update status `reviewed\|dismissed\|actioned` + optional `adminNote` |
| GET | `/admin/skills/pending?page=&limit=` | Pending custom skills |
| PATCH | `/admin/skills/:id/approve` | Approve custom skill; clears `unreviewed` on user profiles |
| PATCH | `/admin/skills/:id/reject` | Reject custom skill; removes it from profiles and recalculates affected users |
| GET | `/admin/users?q=&page=&limit=` | Minimal user lookup for moderation |
| PATCH | `/admin/users/:id/disable` | Disable user (reason required), revoke refresh sessions; cannot disable self |
| PATCH | `/admin/users/:id/enable` | Re-enable user |

---

## 9. Socket.io events

**Namespace:** default `/`. **Room:** `swap:<swapId>`. **User room:** `user:<userId>` for presence.

**Handshake auth:** read `ss_access` from `handshake.headers.cookie`, verify JWT (`type: 'access'`), load active non-deleted user, attach `socket.user`. Reject connection with `connect_error` (`UNAUTHORIZED`) when invalid/expired. Re-check membership, swap status, and blocks on every join and send — never trust the client’s room claim.

| Direction | Event | Payload | Server behaviour |
| --- | --- | --- | --- |
| C → S | `chat:join` | `{ swapId }` + ack | Allow only participant + swap status `accepted\|scheduled\|completed` + neither side blocked. Join room, return `{ ok, online, safetyNotice }` |
| C → S | `chat:leave` | `{ swapId }` | Leave room; ignore if not joined |
| C → S | `chat:send` | `{ swapId, body, clientTempId? }` + ack | zod validate, re-check participant/status/block, mask profanity, **persist Message in MongoDB first**, then emit and ack `{ ok, message, clientTempId }` |
| C → S | `chat:typing` | `{ swapId, isTyping }` | Membership check; broadcast to room except sender |
| C → S | `chat:read` | `{ swapId }` + ack | Mark other user’s messages in swap read; emit read event |
| S → C | `chat:message` | `{ message }` | New persisted message DTO |
| S → C | `chat:typing` | `{ swapId, userId, isTyping }` | Typing indicator |
| S → C | `chat:read` | `{ swapId, userId, readAt }` | Read receipt |
| S → C | `presence:update` | `{ userId, online }` | Sent to rooms when a participant connects/disconnects; online map also returned in join ack |

- History is paginated; unread counts are computed from `readBy`.
- Safety banner in the chat UI: never share OTPs, passwords, phone numbers, or financial details; meet in public campus spaces.
- Blocking is checked on send and join; reports capture the message/swap context for admin review.
- Basic profanity filter masks matched words before persistence.

---

## 10. Folder tree

```
skillswap/
├── .github/workflows/ci.yml
├── .gitignore
├── .prettierrc.json
├── .prettierignore
├── README.md
├── AGENTS.md
├── PLAN.md
├── VIVA_NOTES.md
├── postman/
│   └── skillswap.postman_collection.json
├── docs/
│   ├── architecture.md
│   └── api.md
├── client/
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vercel.json
│   ├── vite.config.js
│   └── src/
│       ├── api/            axios.js, auth.js, users.js, skills.js, marketplace.js,
│       │                   swaps.js, chat.js, reviews.js, admin.js
│       ├── components/     ui/, layout/, market/, swaps/, chat/, profile/, admin/
│       ├── context/        AuthContext.jsx, ThemeContext.jsx, SocketContext.jsx, ToastContext.jsx
│       ├── hooks/          useAuth.js, useTheme.js, useToast.js, useSocket.js, useDebounce.js
│       ├── pages/          LoginPage, RegisterPage, VerifyOtpPage, ForgotPasswordPage,
│       │                   ResetPasswordPage, DashboardPage, MarketplacePage,
│       │                   MatchesPage, UserProfilePage, MyProfilePage, SwapsPage,
│       │                   SwapDetailPage, AdminPage, NotFoundPage
│       ├── utils/          constants.js, formatters.js, validation.js
│       ├── App.jsx, main.jsx, index.css
├── server/
│   ├── .env.example
│   ├── eslint.config.js
│   ├── jest.config.js
│   ├── package.json
│   ├── src/
│   │   ├── app.js, server.js
│   │   ├── config/         env.js, db.js
│   │   ├── models/         User.js, Skill.js, RefreshToken.js, Swap.js, Message.js,
│   │   │                   Review.js, Report.js, Block.js
│   │   ├── controllers/    auth, user, skill, marketplace, swap, chat, review, admin
│   │   ├── routes/         index.js + one file per resource
│   │   ├── middleware/     auth.js, requireAdmin.js, validate.js, rateLimit.js,
│   │   │                   error.js, notFound.js, requireAjax.js
│   │   ├── sockets/        index.js, presence.js, chat.handler.js
│   │   ├── utils/          ApiError.js, asyncHandler.js, tokens.js, cookies.js,
│   │   │                   mailer.js, skillSlug.js, trust.js, swapPolicy.js,
│   │   │                   profanity.js, serializers.js, autoResolve.js
│   │   ├── validators/     auth, user, skill, swap, chat, review, admin, common
│   │   └── scripts/        seedCatalog.js, seed.js
│   └── tests/              setup.js, helpers/, auth.test.js, marketplace.test.js,
│                           swap.test.js, chat.test.js, review.test.js, admin.test.js
└── render.yaml
```

*(`uploads/` is ignored from day one even though avatars are initials/URL only, as required by the repo rules.)*

---

## 11. Phased delivery, branches, and tags

Every phase ends with: lint + format check + server tests + client build/manual UI verification where applicable → atomic commits → PR with summary/test checklist → merge commit to `main` → push → summary for approval.

| Phase | Branch | Scope | Milestone |
| --- | --- | --- | --- |
| 0 | `main` | PLAN.md + AGENTS.md; after approval: .gitignore, env templates, git init, `gh repo create`, first push | repo ready |
| 1 | `chore/scaffold` | Server/client scaffolds, config, env validation, DB connection, middleware skeleton, Tailwind tokens, ESLint/Prettier, Jest smoke test, GitHub Actions CI skeleton | main runnable |
| 2 | `feat/auth` | User/RefreshToken/Skill base, OTP registration, login, refresh rotation, logout, password reset, rate limits, profile CRUD, skills offered/needed + proofs, account deletion, auth UI, protected routes, tests | `v0.1.0` |
| 3 | `feat/marketplace` | Catalog seed + autocomplete, normalization, trust service, marketplace search/filters/pagination/ranking, matches, insights, 20-user seed, marketplace/matches/profile UI, tests | — |
| 4 | `feat/swaps` | Swap model/policy/endpoints, anti-spam, two-sided completion, no-show, auto-resolve job, swap UI/timeline, seed swaps, tests | `v0.2.0` |
| 5 | `feat/chat` | Message/Block/Report models, chat REST, Socket.io auth/rooms/presence/typing/unread, profanity filter, tests, chat UI + safety warning + report/block | — |
| 6 | `feat/reviews` | Review model/rules/24h edit, aggregate + badge + trust recalculation integration, seed reviews, review UI, tests | `v0.3.0` |
| 7 | `feat/admin` | Admin reports/skills/users endpoints + UI, security review pass, accessibility/polish, browser verification, full tests | — |
| 8 | `chore/deploy` | README, architecture/API docs with Mermaid diagrams, Postman collection, VIVA_NOTES, Render/Vercel configs, final checks | `v1.0.0` |

### Planned commit map (~55–65 commits)

- **Step 0:** `chore(repo): add gitignore and environment templates`; `docs(plan): add project plan and agent conventions`
- **Phase 1 (~8):** prettier config; server package/config/env/db; error + security middleware skeleton; health route + smoke test; client Vite/Tailwind scaffold + design tokens; client lint/format setup; CI workflow; docs touch-up
- **Phase 2 (~12):** User model; RefreshToken model; Skill base + slug util; token/cookie/mailer utils; auth validators + OTP flow; login/refresh/logout; password reset; auth middleware + rate limits; profile endpoints + serializers; account deletion; auth client context/API; auth pages; profile UI; auth tests (may split into 2–3 commits)
- **Phase 3 (~8):** catalog seed + normalization tests; trust service; marketplace query API; matches + insights; marketplace tests; seed script; client marketplace UI; client matches/profile UI
- **Phase 4 (~8):** Swap model; policy/service + anti-spam; lifecycle controllers/routes; auto-resolve job; swap tests; client request modal/list; swap detail/timeline; seed swaps
- **Phase 5 (~8):** Message/Block/Report models; profanity util; chat REST + unread; socket auth + presence; chat handler persist-before-emit; socket/chat tests; client SocketContext/chat panel; block/report UI
- **Phase 6 (~6):** Review model + validators; review controllers/routes + 24h edit; recalculation integration + tests; client review modal/form; profile reviews UI; seed reviews
- **Phase 7 (~6):** admin API + tests; admin UI; security review fixes; accessibility/polish; browser walkthrough fixes; final test pass
- **Phase 8 (~6):** architecture/API docs; Postman collection; README; VIVA_NOTES; deployment configs; release verification

Commits stay atomic even inside a phase (model → service/policy → controller/routes → tests → UI → docs). PR merges use merge commits so the granular history is preserved on `main`.

---

## 12. Testing and verification

### Server tests (Jest + Supertest + `mongodb-memory-server`)

- Test app uses an isolated in-memory MongoDB; indexes synced once; collections cleared between tests.
- Mailer is spied/mocked in tests to capture the OTP/reset token (never exposed by the API).
- Cookie agents persist `ss_access`/`ss_refresh`; helper factories create verified users, swaps, messages, reviews, and an admin.
- **Auth tests:** domain rejection, password rules, OTP expiry/attempt cap, verify, login, cookie presence, refresh rotation, refresh reuse revokes sessions, logout, reset password, disabled/unverified access denial, public profile hides email/rollNumber.
- **Marketplace tests:** normalization aliases, custom skill unreviewed, filters, text search, pagination, trust ranking, perfect-match tag, insights.
- **Swap tests:** self/duplicate/pending-limit/cooldown rules, role authorization, transition guards, both-confirm completion, 7-day auto-resolve, no-show restrictions + trust impact, non-participant access denied.
- **Chat tests:** REST history authorization; real Socket.io clients (`socket.io-client`): unauthenticated connection rejected, non-participant/pending/unaccepted room join rejected, accepted participant joins, message persisted before emit, blocked user denied, typing/read/presence events.
- **Review tests:** only completed swaps, only participants, one per swap per reviewer, rating bounds, edit within 24h, edit after 24h rejected, aggregates/badges/trust update.
- **Admin tests:** admin-only access, report update, skill approve/reject propagation, disable/enable with immediate access/session revocation.

### Client and UI verification

- ESLint + Prettier check, `vite build`.
- Manual/browser verification with the `browser` skill for key flows at mobile and desktop widths in both themes: auth + OTP, profile editing, marketplace search/filter/pagination, matches, swap request/accept/schedule/complete, realtime chat with two accounts (typing, online, unread, report/block), reviews, admin.
- Loading skeletons, toasts, empty states, inline validation, keyboard focus, reduced motion.
- Postman collection run as a secondary API smoke check.

### CI (`.github/workflows/ci.yml`)

On `push` and `pull_request`:
- **server job:** Node 20, `npm ci`, `npm run lint`, `npm run format:check`, `npm test`
- **client job:** Node 20, `npm ci`, `npm run lint`, `npm run format:check`, `npm run build`

No secrets are needed in CI; tests use the in-memory database and mocked mailer.

---

## 13. Security checklist (enforced every phase)

- [x] zod validation on every input (body/query/params), size limits, URL scheme validation.
- [x] bcrypt cost 12 for passwords; OTP/reset tokens stored hashed with expiry.
- [x] Access JWT 15 min + rotating opaque refresh token in `httpOnly` cookie; reuse detection; logout revocation; no tokens/hashes in response bodies.
- [x] `SameSite=None; Secure` in production, CORS exact-origin whitelist with credentials, JSON + `X-Requested-With` requirement on mutations.
- [x] helmet, express-mongo-sanitize, express-rate-limit on auth and API routes.
- [x] Authorization checks on every resource (own profile, swap participant, room membership, review author, admin role); non-participants get 404 on private resources.
- [x] Public serializers omit email, rollNumber, passwordHash, OTP/reset fields, refresh tokens, disabled internals.
- [x] React escapes output; no `dangerouslySetInnerHTML`; profanity masking; plain-text messages only.
- [x] Indexes: text search, swap/chat compound indexes, unique review/block/token indexes.
- [x] Secrets only in `.env`; `.env.example` contains placeholders; no `.env`, `node_modules`, build output, logs, or uploads in Git.
- [x] Pre-push check: `git status` + `git diff --cached --stat` + staged-secret scan. If a secret is ever committed, stop and report immediately.

---

## 14. Environment variables

**`server/.env.example` (placeholders only)**

```
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster.mongodb.net/skillswap
CLIENT_URLS=http://localhost:5173
COLLEGE_EMAIL_DOMAINS=abes.ac.in
JWT_ACCESS_SECRET=replace-with-at-least-32-random-characters
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL_DAYS=7
BCRYPT_ROUNDS=12
OTP_TTL_MINUTES=10
OTP_MAX_ATTEMPTS=5
OTP_RESEND_COOLDOWN_SECONDS=60
PASSWORD_RESET_TTL_MINUTES=15
REJECTION_COOLDOWN_DAYS=7
SWAP_AUTO_RESOLVE_DAYS=7
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=SkillSwap <no-reply@abes.ac.in>
AUTH_RATE_LIMIT_MAX=60
LOGIN_RATE_LIMIT_MAX=20
OTP_RATE_LIMIT_MAX=10
API_RATE_LIMIT_MAX=300
TRUST_PROXY=1
```

**`client/.env.example`**

```
VITE_API_URL=http://localhost:5000/api/v1
VITE_SOCKET_URL=http://localhost:5000
```

Production secrets (`MONGODB_URI`, `JWT_ACCESS_SECRET`, SMTP creds) are set in Render only. Client env values are build-time public URLs set in Vercel.

---

## 15. Deployment plan (Phase 8)

- **Render (API):** `render.yaml` web service, root `server`, build `npm ci`, start `npm start`, health check `/api/v1/health`; env vars for Atlas, JWT secret, `CLIENT_URLS=<vercel-url>`, `NODE_ENV=production`, SMTP; `trust proxy` enabled.
- **Vercel (client):** root `client`, build `npm run build`, output `dist`, SPA rewrite to `index.html`, env `VITE_API_URL=<render-url>/api/v1`, `VITE_SOCKET_URL=<render-url>`.
- **Atlas:** allow Render egress (or `0.0.0.0/0` for the demo with a strong password), create DB user with least privilege, seed via a one-off local run using the Atlas URI.
- **Docs:** step-by-step deploy instructions and smoke checklist in README.

---

## 16. Final deliverables checklist

- [ ] Working public/private GitHub repo (visibility chosen by you) with clean conventional history on `main`
- [ ] Phase 1–8 features complete with seeded demo data (~20 users + admin) and tests passing
- [ ] README with setup, commands, screenshots placeholders, deploy instructions, demo credentials
- [ ] `docs/architecture.md` (Mermaid architecture + ER diagram, auth/socket/swap flows) and `docs/api.md`
- [ ] `postman/skillswap.postman_collection.json`
- [ ] `VIVA_NOTES.md` (decisions + examiner Q&A)
- [ ] Render + Vercel deployment configs
- [ ] Tags `v0.1.0`, `v0.2.0`, `v0.3.0`, `v1.0.0`

---

## 17. Decisions to confirm with your approval

Default choices I recommend (tell me if you want any changed):

1. **Repo visibility:** need your answer — **public or private**?
2. **Location:** build in the sibling folder `/home/shulin/Documents/Default Project/skillswap` (not inside the unrelated `campusvault` repo).
3. **Both tokens as `httpOnly` cookies** (access + refresh) so no token is ever returned in a JSON body; Socket.io reads the access cookie.
4. **Reject maps to `cancelled` + `closureReason: 'rejected'`** so the status flow remains exactly the six requested states.
5. **Swap requests are two-way exchanges:** both `requestedSkill` (target teaches) and `offeredSkill` (requester teaches) are required.
6. **7-day auto-resolve = auto-complete + admin flag** after exactly one side confirmed (rather than auto-cancel).
7. **Cooldown after rejection = 7 days** between the pair; max 5 outgoing pending requests per requester.

**Waiting for your approval before continuing.** Reply with “approved” plus repo visibility (and any decision changes), and I will proceed to Step 0.3 (git init, GitHub repo, first commit/push) and Phase 1.
