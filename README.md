# SkillSwap

Peer-to-peer student skill exchange for ABES Engineering College (CSE-DS, Sem III).

SkillSwap lets verified college students **offer skills they can teach** and **ask for skills they want to learn**. The platform matches two-way overlaps, manages the full swap lifecycle (request → accept → schedule → complete, with reject, cancel, no-show, and auto-resolve), enables chat only inside accepted swaps, and turns completed swaps into trust signals (badges, ratings, trust score).

## Stack

| Layer    | Choice                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------ |
| Client   | React 18 + Vite, React Router DOM 6, Tailwind CSS 3.4, Axios, Socket.io client                                           |
| Server   | Node.js 20+, Express 4 (CommonJS), Mongoose 8, Socket.io 4, zod, JWT, bcryptjs                                           |
| Database | MongoDB Atlas (runtime), `mongodb-memory-server` (tests)                                                                 |
| Auth     | JWT access token (15 min) + opaque rotating refresh token (7 days), bcrypt cost 12; both delivered as `httpOnly` cookies |
| Realtime | Socket.io on the same HTTP server; rooms `swap:<swapId>` and `user:<userId>`                                             |

## Repository layout

```
skillswap/
├── .github/workflows/ci.yml
├── client/          React SPA (Vite + Tailwind)
├── server/         Express API (CommonJS)
├── docs/           architecture.md, api.md
├── postman/        skillswap.postman_collection.json
├── render.yaml     Render (API) deployment config
└── client/vercel.json.
```

## Getting started

### Server

```bash
cd server
cp .env.example .env   # then fill in MONGODB_URI and JWT_ACCESS_SECRET
npm install
npm run dev            # http://localhost:5000
npm test              # Jest + Supertest (in-memory MongoDB, mocked mailer)
npm run lint
npm run format:check
```

### Client

```bash
cd client
cp .env.example .env   # VITE_API_URL=http://localhost:5000/api/v1
npm install
npm run dev            # http://localhost:5173
npm run build
npm run lint
npm run format:check
```

The client talks to the API with `withCredentials: true` and sends `X-Requested-With: XMLHttpRequest` on mutating requests; the access token is read from the `ss_access` cookie by Socket.io.

## Environment

- `server/.env.example` lists every variable with placeholders. Never commit `.env` or real secrets.
- Copy templates before running: `server/.env`, `client/.env`.
- Without SMTP configured, OTP and reset links are printed to the server console only; production requires SMTP.

## Commands

### Server

```bash
cd server
npm run dev
npm start
npm test
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run seed        # seed catalog + ~20 demo users + demo data
```

### Client

```bash
cd client
npm run dev
npm run build
npm run preview
npm run lint
npm run lint:fix
npm run format
npm run format:check
```

## Testing

- Server tests: Jest + Supertest + `socket.io-client`, in-memory MongoDB, mailer mocked. Covers auth, marketplace, swaps (anti-spam, lifecycle, completion, auto-resolve, no-show), chat (REST + socket authorization), reviews, admin, and health.
- Client: ESLint, Prettier check, and `vite build`. Manual/browser verification of key flows (auth + OTP, profile, marketplace, swaps, chat, reviews, admin) in desktop and mobile widths in both themes.
- CI (`.github/workflows/ci.yml`) runs on push and pull request: server job (install, lint, format check, test) and client job (install, lint, format check, build).

## Demo credentials

After `npm run seed` in `server`:

- Admin login: `admin@abes.ac.in` / `Admin@123`
- Demo users: e.g. `demo01@abes.ac.in` … (password `Password@123`)

## Deployment

- API on Render: `render.yaml` at the repo root (root `server`, build `npm ci`, start `npm start`, health check `/api/v1/health`). Set `MONGODB_URI`, `JWT_ACCESS_SECRET`, `CLIENT_URLS`, `NODE_ENV=production`, and SMTP vars in the Render dashboard.
- Client on Vercel: root `client` (build `npm run build`, output `dist`, SPA rewrite to `index.html`). Set `VITE_API_URL=<render-url>/api/v1` and `VITE_SOCKET_URL=<render-url>` in the Vercel dashboard.
- Database: create a MongoDB Atlas cluster, create a DB user with least privilege, and allow Render egress (or `0.0.0.0/0` for the demo, with a strong password). Seed demo data from a one-off local run using the Atlas URI.
- SMTP: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` in the Render dashboard; without SMTP the OTP/reset link is logged to the server console.

See `docs/architecture.md` and `docs/api.md` for details.

## Screenshots

<!-- Screenshots: add desktop/mobile captures of auth, marketplace, swaps, chat, reviews, and admin in both themes. -->

## Documentation

- `docs/architecture.md` — architecture, ER diagram, auth/socket/swap flows (Mermaid).
- `docs/api.md` — full REST API surface.
- `postman/skillswap.postman_collection.json` — API smoke collection.
- `VIVA_NOTES.md` — decisions and examiner Q&A.

## Security notes

- zod validation on every body/query/params; helmet, cors whitelist, express-rate-limit, express-mongo-sanitize, cookie-parser.
- Access JWT 15 min + rotating refresh token in `httpOnly` cookies; reuse detection; logout revocation; no tokens or password hashes in response bodies.
- Public serializers never expose email, rollNumber, OTP/reset fields, or tokens.
