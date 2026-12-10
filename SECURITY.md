# Security — Scribe

Everything under `src/` is public. The `VITE_FIREBASE_*` values are in the
bundle by design, the browser is assumed hostile, and the only thing that
decides who may read or write a document is `firestore.rules` in the Firebase
project. This file records what that boundary is, what was checked in the
November 2026 pass, and what is knowingly left open.

## 1. The trust boundary

| Layer | Holds, or does not |
| --- | --- |
| `src/firebase.js` | Reads `VITE_FIREBASE_*`; those keys are public. No secret belongs here. |
| `firestore.rules` | **The only access control.** Default deny; every collection is opted in. |
| `src/hooks/`, `src/services/` | Convenience and validation — never a substitute for a rule. |
| React rendering | Escapes text; there is no `dangerouslySetInnerHTML` anywhere. |

A signed-in user can open devtools, call the SDK directly and send any document
shape the rules allow. Every rule therefore checks the field set, the types,
the value ranges **and** the owner on the server.

## 2. Collection map

| Path | Read | Write |
| --- | --- | --- |
| `users/{uid}` | owner | owner; fixed key set; `email`, `createdAt`, `photoURL` immutable after create |
| `userCodes/{code}` | any signed-in account | create only for a code the creator's profile names; never rewritten; owner may delete |
| `publicProfiles/{uid}` | any signed-in account | owner; `searchName` must equal the lower-cased `displayName` |
| `subjects`, `tasks`, `exams`, `flashcards`, `focusSessions`, `scheduleEvents` | owner | owner; event fields have fixed types and bounds |
| `friendRequests/{pairId}` | the two parties | create by the sender with server-derived names; status changed only by the recipient; deleted by either side |
| `chats/{chatId}/messages` | channel members | create by the sender with a server-derived name and matching 2-second sender gate; delete by the sender only |
| `chats/{chatId}/senders/{uid}` | that sender | internal rate-limit marker; only updated atomically with a new message |
| everything else | denied | denied |

`chats/general`, `chats/subject_*`, `chats/school_*` and `chats/<uidA>_<uidB>`
are the four id shapes the rules accept. A message may only carry an `https`
attachment URL, and its `senderName` has to equal the writer's own
`publicProfiles.displayName`, so a message cannot be sent under a name the
author does not own.

## 3. What this pass changed

1. **The language switch never saved.** `src/i18n/index.jsx` writes
   `locale` to `users/{uid}`, but the rules' allow-list did not name that key,
   so every change was refused and the choice only lived in `localStorage`.
   `locale` is now an allowed key with a fixed enum (`sl`, `en`, `de`, `it`,
   `hr`) — a client cannot store arbitrary text in the profile.
2. **A profile could display someone else's friend code.** The rules accepted
   any well-formed code, and `ensureFriendCode` trusted the profile, so an
   account could show a classmate's code and send everyone who typed it to the
   wrong person. The rules now refuse a code another account already owns, and
   `friendService` checks the owner of the code document instead of trusting
   the profile.
3. **Deleting an account left data behind.** The friend code survived, pointing
   at an account that no longer existed, and no one could reclaim it.
   Messages written in `subject_*` and `school_*` channels were never visited,
   and once the login was gone the rules could not delete them either — the
   sender no longer exists. Deletion now reads the code before the profile
   goes, removes the code document, reaches the channel ids through
   `src/utils/chatChannels.js` (the same derivation the chat screen uses), and
   stops **before** removing the login when a step can still be retried. It
   also refuses to run without the password.
4. **Response headers.** `vercel.json` now sends CSP,
   `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`,
   `Permissions-Policy` and HSTS. These headers apply only when hosted on Vercel.
5. **A repeatable check.** `npm run rules:check` runs the rules against the
   Firestore emulator with a hostile client and asserts the answers
   (`scripts/check-rules.mjs`, config in `firebase.emulator.json`). It cannot
   run in `npm test` — it needs Java and the emulator — but it is the only way
   to prove a rule still refuses what it refused last month.

6. **Chat flood protection.** The composer prevents duplicate submissions and
   enforces a two-second cooldown. Each message is written atomically with a
   per-chat sender marker; Firestore rules require that marker and reject a
   second message from the same account in the interval. This does not stop
   coordinated spam from multiple accounts; App Check and project monitoring
   remain necessary for broader abuse control.
7. **Calendar events.** `scheduleEvents` is owner-only, with bounded titles and
   notes and validated date/time formats. Schedule reads for tasks and exams
   keep their existing owner-only rules.

The added write paths are limited to a student's own event data and a two-second
chat sender marker paired with one message. `locale` remains a five-item enum.

## 4. Accepted risks

These are decisions, not oversights. Each one names the fix if it ever bites.

- **Channels are global by name.** `subject_matematika` is one channel for
  every school, and `school_<name>` is readable by any signed-in account that
  knows the name. There is no school membership document, so nothing on the
  server can prove who belongs where. Fix: add `schools/{id}` with a member
  list, store `schoolId` on the profile, and require membership in
  `canAccessChat`.
- **`publicProfiles` and `userCodes` are readable by every signed-in account.**
  Search needs the first; adding a friend by code needs the second. The code
  space is 32⁶ (~1.07 billion), so guessing one specific classmate's code is
  impractical, but a determined account could scrape them. Fix: App Check and
  rate limiting at the Firebase project level.
- **No App Check.** The Firebase project accepts requests from any client that
  has the public config. Turn on App Check (reCAPTCHA Enterprise) before the
  app has real users.
- **Renaming a subject strands its channel.** The channel id is derived from the
  name, so a rename opens a new channel and the old messages stay in the old
  one; deletion cannot find messages written under a name that no longer
  exists. Fix: store a channel document with an id that does not depend on the
  name.
- **CSP applies only on Vercel.** `vercel.json` pins the inline theme boot by
  SHA-256 (`sha256-QJIpPsnh2WgROuuMGn0NbjNXON5waebILYoKtwh7qzE=`) and allows
  the workers, Firebase, App Check and WebGPU flows the app uses. `connect-src`
  allows HTTPS and WSS because students can configure their own HTTPS AI
  provider; this is broader than a fixed provider allowlist. GitHub Pages does
  not apply `vercel.json` headers, so its deployment still lacks response
  security headers.
- **Background reminders need Firebase setup.** The scheduled function uses
  Cloud Messaging and requires the public Web Push VAPID key plus a Firebase
  billing plan that supports Cloud Functions. Until deployed, the app still
  shows reminders while open; only task and exam titles are sent in push
  notifications.
- **Importing the same export twice is refused.** `importAccountData` writes
  with `set()` and the ids from the file; against an existing document that is
  an update, and the rules keep `createdAt` immutable. Not a hole — a
  limitation of the import.
- **The rules are not deployed by the build.** `npm run build` never touches
  them. They are a manual step (below). A change to `firestore.rules` that is
  merged but not deployed is not in effect.

## 5. Operational checklist

```bash
firebase login
firebase deploy --only firestore:rules --project smartstudy-e0d05
npm run rules:check
```

- `.firebaserc` maps the project as `staging`; deploy to the project the app
  actually uses.
- Turn on App Check in the Firebase console (reCAPTCHA Enterprise) and enforce
  it for Firestore once the web app is registered.
- Confirm the headers on the live Vercel URL:
  `curl -sI https://<site>/ | findstr /i "content-security x-frame referrer permissions strict"`
- Set the real `SITE_URL` in `src/config.js`; it drives canonical tags,
  `robots.txt` and `sitemap.xml`.

## 6. Re-running the review

The two skills in `.opencode/skills/` are the rubric used here:

- `security-review` — a focused pass over pending changes.
- `insecure-defaults` — hardcoded secrets, fail-open config, permissive CORS.

The checks that matter most, in order:

1. Diff `firestore.rules` against every write in `src/hooks/` and
   `src/services/`. A client write with a field the rules do not name fails
   silently at runtime, which is exactly how the `locale` bug shipped.
2. Grep for `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`,
   `window.open`, `target="_blank"` without `rel`, and every URL that comes
   from another user (it must pass `safeHttpsUrl`).
3. Check `firebase.js`, `.env.example` and `.github/workflows/deploy.yml` for
   anything that looks like a secret.
4. Re-read section 4 — an accepted risk that no longer has its mitigation is a
   finding.

## Firebase console checklist

Some protections cannot be set from the code. Do these once per project:

1. **Password policy** — Authentication → Settings → Password policy: minimum
   8 characters, require lower case, upper case and a number (matches
   `src/utils/password.js`), enforcement *Require*.
2. **Google sign-in** — Authentication → Sign-in method → Google → Enable. Add
   the production domains under Authentication → Settings → Authorized domains.
3. **App Check** — App Check → register the web app with reCAPTCHA
   Enterprise, put the site key in `VITE_RECAPTCHA_SITE_KEY` (repository
   variable for the GitHub Pages build, project env for Vercel), deploy, watch
   the metrics for a few days, then *Enforce* for Authentication and Firestore.
4. **Sign-up rate limit** — Authentication → Settings → User actions: keep
   "Enable create (sign-up)" on, and in Google Cloud console → Identity Platform
   → Quotas lower "new account creations per IP per hour" (default 100).
5. **Deploy the rules** — `firebase deploy --only firestore:rules`. The new
   `notes` collection, profile pictures, timetable and consent are rejected
   by the old rules.

## The on-device model

Notes and the assistant use WebLLM. The model weights are fetched from
`huggingface.co` and the WebGPU library from `raw.githubusercontent.com`; a
Content-Security-Policy allows both in `connect-src` and the local model
worker through `worker-src`. No prompt, file or answer is sent anywhere — uploaded
files are parsed in the browser (pdf.js, mammoth) and only a note the student
saves is written to Firestore (max 60 000 characters, owner-only rules).
Profile pictures are re-encoded through a canvas into a ≤ 40 KB JPEG data URL,
which strips EXIF/GPS and rules out SVG; the rules accept only
`data:image/jpeg|webp;base64` or `https://`.
