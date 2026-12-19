# SkillSwap API reference

Base path: `/api/v1`. All responses use the envelope:

```json
// success
{ "success": true, "data": {}, "meta": {} }
// error
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [] } }
```

Every mutating request must be JSON and include `X-Requested-With: XMLHttpRequest`. Authentication uses the `ss_access` access cookie (15 min) and/or the `ss_refresh` cookie (7 days) set by the auth endpoints. API clients (Postman, Supertest) use a cookie jar.

## Public endpoints

| Method | Path                    | Purpose                                                                                                          |
| ------ | ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`               | Liveness probe                                                                                                   |
| POST   | `/auth/register`        | Validate college email domain + password + profile basics; create unverified user; send 6-digit OTP (10 min TTL) |
| POST   | `/auth/verify-otp`      | Verify OTP (max 5 attempts), mark verified, set access + refresh cookies                                         |
| POST   | `/auth/resend-otp`      | New OTP for unverified account, resets attempts, rate-limited + cooldown                                         |
| POST   | `/auth/login`           | Verify credentials and verified/active status; set cookies                                                       |
| POST   | `/auth/refresh`         | Rotate refresh token, detect reuse, set new cookies                                                              |
| POST   | `/auth/logout`          | Revoke current refresh token, clear cookies                                                                      |
| POST   | `/auth/forgot-password` | Always generic 200; email expiring reset link if account exists                                                  |
| POST   | `/auth/reset-password`  | Consume hashed expiring token, update password, revoke all refresh tokens                                        |

Rate limiting: global API limiter + auth limiter + stricter login/OTP limiters; limits configurable by env and the OTP also has the 5-attempt DB rule. OTP/reset emails go through Nodemailer when SMTP is configured; in development without SMTP, the OTP or reset link is logged to the server console only.

## Users and profile (access cookie required)

| Method | Path                       | Purpose                                                                                                               |
| ------ | -------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| GET    | `/users/me`                | Own private profile incl. email, roll number, trust breakdown                                                         |
| PATCH  | `/users/me`                | Update name, branch, year, bio, avatarUrl, rollNumber                                                                 |
| PUT    | `/users/me/skills/offered` | Replace offered skills: `[{ skillId?, name?, level, proofLinks? }]`, max 10                                           |
| PUT    | `/users/me/skills/needed`  | Replace needed skills: `[{ skillId?, name? }]`, max 10                                                                |
| DELETE | `/users/me`                | Confirm password + `confirm: "DELETE"`; anonymize user, reviews/messages display as “Deleted member”, revoke sessions |
| GET    | `/users/:id`               | Public profile (never email, rollNumber, OTP/reset fields, tokens; skills, badges, trust score, rating label)         |
| GET    | `/users/:id/reviews`       | Paginated public reviews about a user                                                                                 |

## Skills and marketplace

| Method | Path                    | Purpose                                                                                                                 |
| ------ | ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| GET    | `/skills?q=&limit=20`   | Autocomplete: approved catalog + own pending customs                                                                    |
| POST   | `/skills`               | Resolve or create a custom skill (pending, unreviewed)                                                                  |
| GET    | `/marketplace`          | Text search + filters `skill`, `branch`, `year`, `level`, `verifiedOnly`; `page`, `limit`, `sort=trust\|rating\|newest` |
| GET    | `/marketplace/matches`  | Two-way overlap suggestions with `isPerfect` tag and match lists                                                        |
| GET    | `/marketplace/insights` | Popular and most-wanted skills                                                                                          |

## Swaps

| Method | Path                                                   | Purpose                                                                                                                            |
| ------ | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/swaps`                                               | Create request: `recipientId`, `requestedSkill` slug, `offeredSkill` slug, `message`, `expectedSessions`, `sessionDurationMinutes` |
| GET    | `/swaps?role=all\|sent\|received&status=&page=&limit=` | My swaps, newest activity first, participant summary only                                                                          |
| GET    | `/swaps/:id`                                           | Participant-only detail incl. completion state and my/their review if present                                                      |
| PATCH  | `/swaps/:id/accept`                                    | Recipient accepts pending request                                                                                                  |
| PATCH  | `/swaps/:id/reject`                                    | Recipient declines pending request (`cancelled` + `closureReason: 'rejected'`)                                                     |
| PATCH  | `/swaps/:id/cancel`                                    | Either participant cancels before completion confirmation                                                                          |
| PATCH  | `/swaps/:id/schedule`                                  | Either participant sets/reschedules `scheduledAt`                                                                                  |
| PATCH  | `/swaps/:id/confirm-completion`                        | Either participant confirms attendance/completion                                                                                  |
| PATCH  | `/swaps/:id/report-no-show`                            | Either participant reports the other after scheduled time; optional reason                                                         |

Rules: reject is stored as `status: 'cancelled'` + `closureReason: 'rejected'`; anti-spam (no self-request, max 5 outgoing pending, no duplicate active pair request, 7-day rejection cooldown); completion requires both participants to confirm, each once, from `scheduled`; one confirmation sets `autoResolveAt = now + 7 days`; no-show only when `scheduledAt <= now` and no completion confirmation exists.

## Chat, blocks, reports

| Method | Path                                   | Purpose                                                                                  |
| ------ | -------------------------------------- | ---------------------------------------------------------------------------------------- |
| GET    | `/swaps/:id/messages?cursor=&limit=30` | Paginated history for participant if swap was accepted                                   |
| POST   | `/swaps/:id/messages/read`             | REST fallback to mark messages read                                                      |
| GET    | `/chat/unread`                         | `{ total, bySwap: [{ swapId, unread }] }`                                                |
| GET    | `/blocks`                              | My blocked users                                                                         |
| POST   | `/blocks`                              | Block a user: `{ userId }` (blocks swaps both ways, chat, marketplace visibility)        |
| DELETE | `/blocks/:userId`                      | Unblock                                                                                  |
| POST   | `/reports`                             | Report user/message/swap: `{ reportedUser, swapId?, messageId?, category, description }` |

## Reviews

| Method | Path                 | Purpose                                                                                                                           |
| ------ | -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/swaps/:id/reviews` | `{ rating 1..5, text 5..1000 }`; participant only, swap `completed`, one per reviewer per swap, reviewee is the other participant |
| PATCH  | `/reviews/:id`       | Author-only edit within 24h of creation; recalculates aggregates/trust/badges                                                     |

## Admin (role `admin`)

| Method | Path                                  | Purpose                                                                       |
| ------ | ------------------------------------- | ----------------------------------------------------------------------------- |
| GET    | `/admin/reports?status=&page=&limit=` | List reports with reporter/reported summaries                                 |
| PATCH  | `/admin/reports/:id`                  | Update status `reviewed\|dismissed\|actioned` + optional `adminNote`          |
| GET    | `/admin/skills/pending?page=&limit=`  | Pending custom skills                                                         |
| PATCH  | `/admin/skills/:id/approve`           | Approve custom skill; clears `unreviewed` on user profiles                    |
| PATCH  | `/admin/skills/:id/reject`            | Reject custom skill; removes it from profiles and recalculates affected users |
| GET    | `/admin/users?q=&page=&limit=`        | Minimal user lookup for moderation                                            |
| PATCH  | `/admin/users/:id/disable`            | Disable user (reason required), revoke refresh sessions; cannot disable self  |
| PATCH  | `/admin/users/:id/enable`             | Re-enable user                                                                |

## Socket.io events

Namespace: default `/`. Room: `swap:<swapId>`. User room: `user:<userId>`.

Handshake auth: read `ss_access` from `handshake.headers.cookie`, verify JWT (`type: 'access'`), load active non-deleted user, attach `socket.user`. Reject connection with `connect_error` (`UNAUTHORIZED`) when invalid/expired. Re-check membership, swap status, and blocks on every join and send.

| Direction | Event             | Payload                                 | Server behaviour                                                                                                                                     |
| --------- | ----------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| C → S     | `chat:join`       | `{ swapId }` + ack                      | Allow only participant + swap status `accepted\|scheduled\|completed` + neither side blocked; join room, ack `{ ok, online, safetyNotice }`          |
| C → S     | `chat:leave`      | `{ swapId }`                            | Leave room; ignore if not joined                                                                                                                     |
| C → S     | `chat:send`       | `{ swapId, body, clientTempId? }` + ack | zod validate, re-check participant/status/block, mask profanity, persist Message in MongoDB first, then emit and ack `{ ok, message, clientTempId }` |
| C → S     | `chat:typing`     | `{ swapId, isTyping }`                  | Membership check; broadcast to room except sender                                                                                                    |
| C → S     | `chat:read`       | `{ swapId }` + ack                      | Mark other user's messages in swap read; emit read event                                                                                             |
| S → C     | `chat:message`    | `{ message }`                           | New persisted message DTO                                                                                                                            |
| S → C     | `chat:typing`     | `{ swapId, userId, isTyping }`          | Typing indicator                                                                                                                                     |
| S → C     | `chat:read`       | `{ swapId, userId, readAt }`            | Read receipt                                                                                                                                         |
| S → C     | `presence:update` | `{ userId, online }`                    | Sent to rooms when a participant connects/disconnects                                                                                                |

See `PLAN.md` §9 for the full rules (safety notice, profanity masking, history pagination, unread counts).
