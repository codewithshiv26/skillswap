# AGENTS.md — SkillSwap

Instructions for anyone (human or AI agent) working in this repository. Read `PLAN.md` before changing behavior.

## Project

SkillSwap is a peer-to-peer student skill exchange for ABES Engineering College (CSE-DS, Sem III). Students register with a verified college email, list skills they can teach and want to learn, get matched, manage swaps, chat only inside accepted swaps, and build trust through proofs, completed swaps, badges, and reviews.

## Stack

- **Client:** React 18, Vite, Tailwind CSS 3.4, Axios, React Router DOM 6, Socket.io client
- **Server:** Node.js 20+, Express 4 (CommonJS), Mongoose 8, Socket.io 4, zod, JWT, bcryptjs
- **Database:** MongoDB Atlas (runtime), `mongodb-memory-server` (tests)
- **Security:** helmet, cors whitelist, express-rate-limit, express-mongo-sanitize, cookie-parser
- **Testing/tooling:** Jest, Supertest, `socket.io-client`, ESLint flat config, Prettier, GitHub Actions, Postman

## Repository layout

```
client/   React SPA (src/{pages,components,context,hooks,api,utils})
server/   Express API (src/{config,models,controllers,routes,middleware,sockets,utils,validators,scripts}, tests/)
docs/     architecture.md, api.md
postman/  skillswap.postman_collection.json
```

Runtime data flow: React SPA → `/api/v1` REST (cookie auth) → MongoDB; Socket.io on the same HTTP server for chat rooms `swap:<swapId>`.

## Commands

### Server

```bash
cd server
npm install
npm run dev          # nodemon, http://localhost:5000
npm start            # production start
npm test             # Jest + Supertest (--runInBand)
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run seed         # seed catalog + ~20 demo users + demo data
```

### Client

```bash
cd client
npm install
npm run dev          # Vite, http://localhost:5173
npm run build
npm run preview
npm run lint
npm run lint:fix
npm run format
npm run format:check
```

### Environment

- Copy `server/.env.example` → `server/.env` and `client/.env.example` → `client/.env`.
- Never commit `.env` or real secrets. Only `.env.example` placeholders belong in Git.
- Tests run against an in-memory MongoDB and mock the mailer; no Atlas or SMTP is needed for `npm test`.
- CI (`.github/workflows/ci.yml`) runs on push/PR: install, lint, format check, server tests, client build.

## Conventions

### API

- Base path `/api/v1`. RESTful plural resources (`/users`, `/swaps`, `/skills`, `/reviews`, `/blocks`, `/reports`).
- Every response uses the envelope:
  - success: `{ "success": true, "data": ..., "meta"?: ... }`
  - error: `{ "success": false, "error": { "code": "...", "message": "...", "details"?: [...] } }`
- Throw `ApiError(status, code, message, details)`; use `asyncHandler`; never send ad-hoc error shapes from controllers. The central error handler maps zod, Mongoose, JWT, and unknown errors.
- Validate every body, query, and params with zod at the route boundary. Keep limits explicit (strings, arrays, URLs, numbers).
- Use serializers/DTOs. Never return `passwordHash`, OTP/reset fields, refresh tokens, or raw Mongoose documents. Public user DTOs never include `email` or `rollNumber`.
- Ownership/role checks belong in the service/controller before any mutation: own profile, swap participant, review author, admin-only routes. Non-participants get 404 on private resources.
- Auth: both `ss_access` (15 min JWT, path `/`) and `ss_refresh` (7 days opaque token, path `/api/v1/auth`) are `httpOnly` cookies. Production: `secure: true`, `sameSite: 'none'`; development: `secure: false`, `sameSite: 'lax'`. Never put tokens in response bodies.
- Mutating requests require JSON and `X-Requested-With: XMLHttpRequest`; CORS uses the exact `CLIENT_URLS` whitelist with credentials.
- Socket.io: verify the access cookie at handshake, re-check participant membership, swap status, and blocks on every `chat:join`/`chat:send`; persist messages before emitting.
- Add/keep indexes in the Mongoose schemas (text search, swap/chat compound indexes, unique review/block/token indexes).
- No dead code, commented-out blocks, or unused imports. Comments explain *why*, not *what*.

### Server code style

- CommonJS (`require` / `module.exports`). Files: `*.model` style not needed; models are `PascalCase.js` (`User.js`), other files `camelCase.js` (`auth.controller.js`, `swapPolicy.js`).
- Config comes from `src/config/env.js` (zod-validated env). Do not read `process.env` directly elsewhere.
- Keep business rules in reusable utilities/services (`trust.js`, `swapPolicy.js`, `skillSlug.js`, `autoResolve.js`) so controllers stay thin and tests can call rules directly.
- Trust/badge/aggregate updates go through the single recalculation service; do not hand-edit aggregate fields in controllers.

### Client code style

- ESM, function components, hooks. API calls live in `src/api/*`; components never call Axios directly.
- Axios instance: `baseURL: import.meta.env.VITE_API_URL`, `withCredentials: true`, `X-Requested-With: XMLHttpRequest`, single-flight refresh-on-401 then retry once, redirect to login on refresh failure.
- State: `AuthContext`, `ThemeContext` (class-based dark mode + `localStorage`), `ToastContext`, `SocketContext`. Use React Router protected routes; admin routes also require `role === 'admin'`.
- Tailwind tokens follow `PLAN.md` §5 (cool chalk/ink navy, cobalt, riso pink, highlighter, teal). No generic cream/clay or acid-green SaaS defaults, no identical rounded-card walls.
- Every data view has loading skeletons, empty states, and error states. Forms show inline validation messages and submit toasts. Dialogs/drawers are keyboard accessible with visible focus and `overscroll-behavior: contain`.
- Mobile-first; dark mode tested in both themes; respect `prefers-reduced-motion`.
- Use `frontend-design` + `better-ui` guidance for visual work and `browser` tooling for manual verification.

## Git and commit rules

### Branches

- `main` is always runnable. Never force-push to `main`.
- Work on short-lived branches: `feat/auth`, `feat/marketplace`, `feat/swaps`, `feat/chat`, `feat/reviews`, `feat/admin`, `chore/scaffold`, `chore/deploy`, or `fix/...` for small fixes.
- Open a PR with `gh pr create` (summary + test checklist). After checks pass, merge with a merge commit (`gh pr merge --merge --delete-branch`) so atomic commits stay on `main`.
- Tag milestones after merge: `v0.1.0` (auth), `v0.2.0` (marketplace + swaps), `v0.3.0` (chat + reviews), `v1.0.0` (final). Push tags.

### Commits

- Conventional Commits: `type(scope): short imperative summary`, max 72 characters. Types: `feat`, `fix`, `chore`, `docs`, `test`, `refactor`, `style`.
- Add a body when the *why* is not obvious.
- Commit atomically: one logical change per commit (model, then policy/service, then controller/routes, then tests, then UI, then docs). Target ~40–70 meaningful commits across the project.
- Examples:
  - `chore(repo): init monorepo with client and server scaffolds`
  - `feat(auth): add college-email OTP registration`
  - `feat(swap): enforce pending-request limit and duplicate checks`
  - `test(chat): cover unauthorized room join attempts`
- Run relevant tests, lint, and format checks before committing. At minimum, run server tests before each phase commit; run client build for client changes.

### Before every push

1. `git status` — only intended files.
2. `git diff --cached --stat` — review scope.
3. Check nothing sensitive is staged: no `.env`, `.env.*` (except `.env.example`), `node_modules`, `dist`, `build`, `coverage`, logs, uploads, keys, tokens, or credentials. Also scan the staged diff for secrets.
4. If a secret was ever committed, **stop and tell the user immediately**; do not push, rewrite, or hide it.

## Testing rules

- Server tests: Jest + Supertest + `mongodb-memory-server`; sync indexes once; clear collections between tests; use cookie agents.
- Mock/spy the mailer to capture OTP/reset tokens; never expose them in API responses.
- Required coverage: auth (OTP, refresh rotation/reuse, reset), marketplace (normalization, filters, matches), swaps (anti-spam, transitions, two-sided completion, auto-resolve, no-show), chat (socket auth, room authorization, persist-before-emit, block), reviews (eligibility, one per swap/reviewer, 24h edit window), admin (role checks, disable, approval).
- Add or update tests for every behavior change; do not weaken tests to make them pass.
- UI is verified manually in the browser (desktop + mobile, both themes) and via `npm run build`.

## Phase workflow

For each phase: plan the small commits → implement → run lint/format/tests/build → browser-verify UI where relevant → commit atomically → PR → merge → push (and tag when due) → summarize what was built, how to test it, and what the user should be able to explain in a viva. Stop and wait for the user’s “continue” after each phase.
