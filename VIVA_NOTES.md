# SkillSwap — VIVA notes

## Project decisions

1. **Both tokens as `httpOnly` cookies** (`ss_access`, 15 min, path `/`; `ss_refresh`, 7 days, path `/api/v1/auth`). No endpoint returns a token, so password hashes and tokens can never leak through a response body.
2. **Reject maps to `cancelled` + `closureReason: 'rejected'`** so the status flow keeps exactly the six requested states: `pending → accepted → scheduled → completed | cancelled | no-show`.
3. **Swap requests are two-way exchanges**: `requestedSkill` (the target teaches) and `offeredSkill` (the requester teaches) are both required.
4. **7-day auto-resolve = auto-complete + admin flag** after exactly one side confirmed (rather than auto-cancel): a swap where only one participant confirmed past 7 days is completed, `autoResolved: true`, `flaggedForAdmin: true`, and trust/badges are recalculated.
5. **Cooldown after rejection = 7 days** between the pair; max 5 outgoing pending requests per requester; no duplicate active request for the same requester → recipient → requested skill.
6. **Design direction** follows the cool-chalk / ink-navy / riso-pink / highlighter token set from `PLAN.md` §5: index-card skill sheets, stamped verification badges, a single bold swap board, mobile-first with a bottom tab bar on small screens.
7. **Server is CommonJS** so Jest mocking and Supertest stay simple; the client is ESM (Vite default).
8. **Every response uses an envelope** (`success`/`data`/`meta` or `success: false` + `error`), and `ApiError` + `asyncHandler` + a central error handler produce consistent 400/401/403/404/429/500 shapes.

## Examiner Q&A

**Q: Why store OTP and reset tokens hashed?**  
A: Only the SHA-256 hash is stored, with expiry. The raw OTP/reset token is shown once (console in dev) and can never be recovered from the database.

**Q: How is refresh-token reuse detected?**  
A: Each refresh token row has a unique `tokenHash`, `revokedAt`, and `replacedByTokenHash`. Rotating a token stores `revokedAt` on the old row; presenting an already-revoked (used) token revokes the entire session family.

**Q: How is CSRF mitigated?**  
A: Access cookies are `SameSite=None; Secure` in production and `SameSite=Lax` in development. Mutating requests must be JSON with `X-Requested-With: XMLHttpRequest`; the origin is checked against the strict CORS whitelist. HTML forms cannot send either cookie pair, so form-based CSRF is blocked.

**Q: Why do both swap participants have to confirm completion?**  
A: Peer-to-peer swaps need agreement from both sides; the first confirmation arms a 7-day auto-resolve window, the second completes immediately.

**Q: How are trust scores and badges recalculated?**  
A: A single recalculation service recomputes trust (email, profile, proofs, swaps, Bayesian-smoothed ratings, review count, no-show penalty) and per-skill badges (`Community Verified` ≥ 3 completed swaps with average rating ≥ 4 and at least one review; else `Proof added` if a proof link exists; else `Self-declared`) after profile skill changes, swap completion, review create/edit, admin approval, and account changes.

**Q: How does matching work?**  
A: Two-way overlaps: `myNeeded ∩ theirOffered` gives `theyTeachYou`, `myOffered ∩ theirNeeded` gives `youTeachThem`. Perfect matches (both non-empty) score highest; ranking is trust score, average rating, review count, then newest.

**Q: How are custom skills handled?**  
A: Unrecognized skills are created as `pending`, `isApproved: false`, `source: 'custom'`; they appear on profiles immediately but flagged `unreviewed` until an admin approves or rejects them.
