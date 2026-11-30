# Kids' site — Stage 1: working local site — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A kids' site Zhenya can open with `npm start` and click through as admin, teacher and student: classes with codes, the invention wizard with open/closed parts, the gallery with lineage and complaints, the certificate and its public check — in Hebrew (RTL) and English.

**Architecture:** New repository `C:\Users\evgen\Codes\Living Things\kids-living-things`, same style as the portal: static ES modules, no build, no npm dependencies. Pure domain modules (`shared/`) are shared by browser and server and tested with `node --test`. A local Node server (`server/`) with built-in `node:sqlite` implements the API and every access rule; the browser talks to it only through `web/backend.js`, so Stage 3 can swap in a Supabase backend with the same interface.

**Tech Stack:** Node 24 (`node:http`, `node:sqlite`, `node:crypto`, `node:test`), vanilla JS ES modules, HTML/CSS with logical properties for RTL, WebCrypto SHA-256.

**Spec:** `git-living-things/docs/superpowers/specs/2026-11-29-kids-site-design.md` (copied into the new repo in Task 1).

**Stages (separate plans, written when the previous stage is accepted):**
- Stage 1 (this plan): local site — accounts, classes, works, gallery, lineage, complaints, reviews, certificate, verify, admin, export.
- Stage 2: group projects; scientists' area (agreement, "interesting" marks, closed-part requests, "use agreed" state).
- Stage 3: Supabase backend + RLS + Edge Functions, GitHub Pages deploy with version stamps, daily external timestamp, keep-alive ping, encrypted nightly backup, subdomain.

## Global Constraints

- The main portal `git-living-things` is not modified (only this plan/spec live there until Task 1 copies them).
- No build step, no npm dependencies. `npm start` serves the site on `http://localhost:4300`; `npm test` runs `node --test "tests/*.test.js"`.
- Hebrew is the default language, English by button; `<html lang dir>` switches `he`/`rtl` ↔ `en`/`ltr`. CSS uses only logical properties (`margin-inline-start`, `inset-inline-end`, `text-align: start`…), never left/right.
- Every UI string exists in both languages (`shared/i18n.js`, `{ key: [he, en] }`).
- Students have no email and no real name: class login name + nickname + password. Nickname 2–24 chars, unique per class, letters/digits/space/`-_` in any script.
- Roles: `admin`, `teacher` (`pending` → `approved` by admin), `student`. Unapproved teachers cannot create classes or see the gallery.
- The teacher never edits, grades, hides or rejects a work; sees only published works of own class, plus the open part of a draft whose author pressed "ask for help".
- No private messages anywhere. Reviews are public on a published work.
- Gallery, works, reviews: logged-in only. Public without login: home, rules, verify page (title, date, fingerprint only).
- Publishing requires the student's parental-consent mark (set by teacher; only admin can clear it once works are published).
- Lineage is never deleted: a deleted or unpublished parent shows as "hidden work" / "deleted work" to its children.
- Images: client compresses to max 1280 px side and ≤ 400 KB, `image/jpeg` or `image/webp`; server rejects anything else or larger.
- Rate limits: login/join 10 failures per 15 min per address; reviews 10 per 10 min per account; reports 20 per hour per account.
- Copy on the certificate (both languages): "Not a patent and not a legal document. Records what was created and when."
- The user commits himself in PyCharm. Do not run `git commit`/`git push`; each task ends with a commit message for the user.

## File Structure

```
kids-living-things/
  package.json            scripts: start, test; engines node>=24
  CLAUDE.md               goal, stages, open tasks, rules (like the portal's)
  README.md
  .gitignore              var/, node_modules/, .idea/
  index.html              shell: #header #main #footer, loads web/app.js
  styles.css
  docs/superpowers/{specs,plans}/   copies of spec and this plan
  shared/                 pure, no DOM, no Node APIs except globalThis.crypto
    i18n.js               strings {key:[he,en]}, t(key, lang), dir(lang)
    model.js              areas, properties, emptyWork(), validateWork(), openPart()
    fingerprint.js        canonical(), fingerprint(), certificateNumber()
    codes.js              joinCode(), loginName(), validNickname()
    help.js               nature analogues per property, wizard step texts, two sample works
  server/
    app.mjs               createServer({ db, admins }) → http.Server; static files + /api router
    db.mjs                openDb(location) → schema; helpers get/all/run
    accounts.mjs          teachers, students, sessions, classes, consent, password reset
    works.mjs             save/publish/unpublish/delete, versions, images, help requests
    gallery.mjs           list, lineage, reviews, reports, hide/unhide, notifications
    verify.mjs            certificate lookup
    limits.mjs            attempt counters
  scripts/dev.mjs         starts server/app.mjs on 4300 with var/kids.sqlite
  web/
    app.js                router + layout + language switch
    backend.js            the only module that calls fetch('/api/…')
    image.js              compressImage(file) → Blob
    screens/
      home.js  auth.js  teacher.js  wizard.js  work.js  gallery.js  certificate.js  verify.js  admin.js
  tests/
    i18n.test.js model.test.js fingerprint.test.js codes.test.js image.test.js
    api-accounts.test.js api-works.test.js api-gallery.test.js api-verify.test.js
    helpers.mjs           start(): server on port 0 with ':memory:' db, returns { url, call, as(role) }
```

## Review Focus

1. A student who pasted a phone number or surname into the open part — the work can be reported and the admin hides it at once; the hidden work disappears from gallery, verify keeps answering. (Task 6 test `admin hides reported work`.)
2. Two students in one class pick the same nickname differing only in case or surrounding spaces ("Dana" / " dana ") → the second is refused. (Task 3 test `nickname unique ignoring case and spaces`.)
3. A teacher or another student calling the API for a draft or the closed part of someone else's work directly → 404, never the data. (Task 5 test `closed part never leaves the server for non-authors`.)
4. Editing a work whose version changed in another tab → refused as `stale`, nothing overwritten. (Task 5 test `stale version refused`.)
5. Switching to Hebrew mid-wizard keeps typed text and mirrors layout; mixed Hebrew/English text in a field displays in the right order (`dir="auto"` on inputs and user text). (Task 8 manual check, Task 11 walkthrough.)

---

### Task 1: Repository skeleton, languages and page shell

**Files:**
- Create: `package.json`, `.gitignore`, `README.md`, `CLAUDE.md`, `index.html`, `styles.css`, `shared/i18n.js`, `web/app.js` (stub router showing home), `scripts/dev.mjs` (temporary static server until Task 3), `docs/superpowers/specs/2026-11-29-kids-site-design.md`, `docs/superpowers/plans/2026-11-29-kids-site-stage1-local.md`
- Test: `tests/i18n.test.js`

**Interfaces:**
- Produces: `strings` object; `t(key: string, lang: 'he'|'en') → string` (throws on unknown key); `dir(lang) → 'rtl'|'ltr'`; `languages = ['he','en']`.

- [ ] **Step 1:** `git init` the folder (no commit). Copy spec and this plan into `docs/superpowers/`.
- [ ] **Step 2: Write the failing test** `tests/i18n.test.js`:
  - `every string has non-empty he and en`: for each key, `value.length === 2` and both trimmed non-empty.
  - `t returns the language variant`: `t('siteName','he') === strings.siteName[0]`, `t('siteName','en') === strings.siteName[1]`.
  - `t throws on unknown key`: `assert.throws(() => t('nope','he'))`.
  - `dir`: `dir('he') === 'rtl'`, `dir('en') === 'ltr'`.
- [ ] **Step 3:** Run `npm test` → FAIL (module missing).
- [ ] **Step 4:** Implement `shared/i18n.js` with keys needed by the shell: `siteName` (he: "ממציאי העתיד", en: "Future Inventors"), `tagline`, `switchLanguage`, `signIn`, `signOut`, `rules`, `verify`, `home`. Shell: `index.html` with header (site name, language button), `web/app.js` sets `document.documentElement.lang/dir` from `localStorage['kids-lang']` (default `he`) and re-renders on switch. Home screen: what the site is, two buttons "I'm a student" / "I'm a teacher", link to verify.
- [ ] **Step 5:** `npm test` → PASS. `npm start`, open `http://localhost:4300`: Hebrew RTL by default, button switches to English LTR and back.
- [ ] **Step 6:** Commit message for the user: `Start the kids' site: shell, Hebrew/English, spec and plan`.

### Task 2: Domain model, fingerprint, codes

**Files:**
- Create: `shared/model.js`, `shared/fingerprint.js`, `shared/codes.js`
- Test: `tests/model.test.js`, `tests/fingerprint.test.js`, `tests/codes.test.js`

**Interfaces:**
- Produces:
  - `areas = ['house','vehicle','aircraft','ship','city','robot','other']`
  - `properties = ['keeps','heals','senses','adapts','learns','grows']`, i18n keys `prop_<id>`. Mapping to the portal's properties for later export: keeps → preservation + regulation, heals → recovery, senses → diagnosis, adapts → adaptation, learns → inheritance, grows → none (growth/morphogenesis, kids-only). Exported as `portalProperty` map in `model.js`.
  - `emptyWork() → { title:'', idea:'', area:'', properties:[], parents:[], picture:null, closed:{ how:{}, details:'' } }` — `closed.how` maps property id → `{ senses, does, result }` strings.
  - `validateWork(work, { publish: boolean }) → string[]` error keys. Save needs `title` (1–120 chars). Publish additionally needs `idea` (1–300), `area` in `areas`, ≥1 property, `picture` non-null. Always: properties ⊆ `properties`, no duplicates, `parents.length ≤ 5`, `closed.details` ≤ 20000 chars, every `how` text ≤ 2000.
  - `openPart(work) → { title, idea, area, properties, parents, picture }` (never `closed`).
  - `canonical(value) → string` JSON with object keys sorted recursively.
  - `fingerprint(value) → Promise<string>` 64 hex chars, SHA-256 of `canonical(value)` via `globalThis.crypto.subtle`.
  - `certificateNumber(n: integer) → string` like `FI-000042` (`'FI-' + String(n).padStart(6,'0')`).
  - `joinCode() → string` 6 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`; `loginName() → string` 5 chars same alphabet, lowercase; `validNickname(s) → string|null` trimmed, collapsed spaces, 2–24 chars of `\p{L}\p{N} _-`, else null; `nicknameKey(s) → lowercased validNickname`.

- [ ] **Step 1: Write failing tests:**
  - model: `save needs only a title` (`validateWork({...emptyWork(), title:'Ship'}, {publish:false})` → `[]`); `publish needs idea, area, property, picture` (empty work with title, publish → contains `ideaRequired`,`areaRequired`,`propertyRequired`,`pictureRequired`); `unknown property refused` → `invalid`; `openPart has no closed key` (`'closed' in openPart(w) === false`).
  - fingerprint: `same content, different key order → same fingerprint`; `one changed letter → different`; `known vector`: `fingerprint({a:1})` equals sha256 hex of `{"a":1}` computed with `node:crypto` in the test; `certificateNumber(42) === 'FI-000042'`.
  - codes: `joinCode alphabet and length` (100 samples match `/^[A-HJ-NP-Z2-9]{6}$/`); `nickname trims and collapses` (`validNickname('  דנה   כהן ') === 'דנה כהן'`); `nickname rejects 1 char, 25 chars, '<b>'` → null.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement the three modules (use `crypto.getRandomValues` for codes).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit message: `Add the invention model, fingerprints and class codes`.

### Task 3: Server, accounts, classes

**Files:**
- Create: `server/app.mjs`, `server/db.mjs`, `server/accounts.mjs`, `server/limits.mjs`, `tests/helpers.mjs`
- Modify: `scripts/dev.mjs` (start `createServer({ db:'var/kids.sqlite', admins: (process.env.KIDS_ADMIN_EMAIL||'').split(',') })` on 4300)
- Test: `tests/api-accounts.test.js`

**Interfaces:**
- Produces: `createServer({ db: string, admins: string[] }) → http.Server`. Sessions: HttpOnly cookie `kids_session`, 7 days. JSON errors `{ error: key }` with status 400/401/403/404/409/429.
- API:
  - `POST /api/teacher/register {name, email, password, school, city}` → teacher `pending` (email in `admins` → role `admin`, approved). Password ≥ 8. Local mode: no email confirmation.
  - `POST /api/teacher/login {email, password}`; `POST /api/logout`; `GET /api/session → { user: {id, role, status, name|nickname, lang?} | null }`.
  - `GET /api/admin/teachers?status=pending`, `POST /api/admin/teachers/:id/approve` (admin only).
  - `POST /api/classes {name, school, age:'teen'|'young'}` (approved teacher) → `{ id, loginName, joinCode, joinOpen:true }`; `GET /api/classes` (own); `POST /api/classes/:id/code` new joinCode; `POST /api/classes/:id/join {open:boolean}`; `POST /api/classes/:id/close` (joining closed for good, class leaves the teacher's active list; students keep logging in and keep their works).
  - `GET /api/classes/:id/students → [{ id, nickname, consent, helpRequests }]`; `POST /api/classes/:id/students/:sid/consent {consent:boolean}` (teacher may set true; set false only if student has no published work, else 409 `consentLocked`; admin always); `POST /api/classes/:id/students/:sid/password {password}` (teacher of that class; ≥ 6).
  - `POST /api/student/join {joinCode, nickname, password}` (code must exist and `joinOpen`; password ≥ 6) → logged in; `POST /api/student/login {loginName, nickname, password}`.
  - `DELETE /api/account` (student: runs Task 5 deletion for all own works, then removes nickname → `deleted`; teacher: only if no classes).
- Passwords: scrypt as in portal `dev-server.mjs`.

- [ ] **Step 1: Write failing tests** (each starts a fresh server via `tests/helpers.mjs`):
  - `pending teacher cannot create a class` → 403 `teacherPending`; after admin approve → 201 with `loginName` 5 chars, `joinCode` 6 chars.
  - `student joins with code, logs in with login name` (join → session role `student`; logout; login with `loginName`+nickname+password → ok).
  - `nickname unique ignoring case and spaces` → second join `" dana "` after `"Dana"` → 409 `nicknameTaken`.
  - `reissued code keeps existing students` (reissue, old code join → 404 `codeUnknown`, existing student login still ok).
  - `closed joining refuses new students` → 403 `joinClosed`.
  - `teacher of another class cannot reset password or see students` → 404.
  - `consent locked after publish` (set via direct DB helper that marks a published work) → teacher false → 409; admin false → 200.
  - `login rate limit` 11th failure in 15 min → 429 `rate`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Schema in `db.mjs`: `accounts(id, role, status, email UNIQUE, name, school, city, password, created)`, `classes(id, teacher, name, school, age, login_name UNIQUE, join_code UNIQUE, join_open, created)`, `students(id PK→accounts, class, nickname, nickname_key, consent, deleted, UNIQUE(class,nickname_key))`, `sessions(token, account, expires)`, `attempts` in memory (`limits.mjs`: `hit(key, max, windowMs) → boolean`).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit message: `Add the local server: teachers, admin approval, classes, student join and login`.

### Task 4: Help content

**Files:**
- Create: `shared/help.js`; Modify: `shared/i18n.js`
- Test: extend `tests/i18n.test.js`

**Interfaces:**
- Produces: `analogues: { [property]: [{ he, en }] }` ≥ 3 nature examples per property (skin heals a cut, a tree turns to light, termites keep the mound cool, a lizard regrows its tail, birds learn songs from parents, coral grows a reef…); `steps: ['what','property','nature','how','draw']` with i18n keys `step_<id>_title` / `step_<id>_hint`; `samples: [work, work]` — two complete sample works (a self-healing bicycle tyre; a house that cools itself like a termite mound), each with `sample: true`, both languages.

- [ ] **Step 1: Failing test** `help content complete`: every property has ≥ 3 analogues with non-empty `he` and `en`; every step has title and hint keys in `strings`; every sample passes `validateWork(sample, {publish:true})` except `pictureRequired` (samples use a bundled SVG path instead of an upload).
- [ ] **Step 2:** FAIL → **Step 3:** write the content (Hebrew written by Claude, marked in `CLAUDE.md` open tasks "Hebrew to be checked by a native speaker") → **Step 4:** PASS.
- [ ] **Step 5:** Commit message: `Add help: nature analogues, wizard steps, two sample inventions`.

### Task 5: Works API

**Files:**
- Create: `server/works.mjs`; Modify: `server/app.mjs`, `server/db.mjs`
- Test: `tests/api-works.test.js`

**Interfaces:**
- Consumes: `validateWork`, `openPart`, `fingerprint`, `certificateNumber` (Task 2).
- Produces API:
  - `POST /api/works {work, version?, id?}` (student) → `{ id, version, fingerprint, certificate, savedAt }`. Server validates, strips unknown keys, stores version row with server time, computes `fingerprint({ work, version, savedAt, pictureSha256 })`, assigns a new sequential certificate number per version. `version` mismatch → 409 `stale`. Parents must be ids of works the student may see (own, or published) → else 400 `invalidParent`.
  - `POST /api/works/:id/picture` raw body, `Content-Type` `image/jpeg|image/webp`, ≤ 400 KB → stores bytes + sha256; `GET /api/works/:id/picture` (anyone who may see the open part).
  - `POST /api/works/:id/publish`, `POST /api/works/:id/unpublish` (author; publish needs consent → 403 `consentMissing`, and `validateWork(...,{publish:true})` → 400 with first error).
  - `POST /api/works/:id/help {on:boolean}` (author).
  - `GET /api/works/mine`; `GET /api/works/:id` → author: full work + versions list; teacher of class: open part if published or help requested; other logged-in: open part if published and not hidden; otherwise 404.
  - `DELETE /api/works/:id` (author) → content, picture and reviews removed; row kept as `deleted` with title cleared; versions keep only `fingerprint`, `savedAt`, `certificate`.
- Schema: `works(id, author, class, status 'draft'|'published'|'deleted', hidden, help, version, data JSON, picture BLOB, picture_type, picture_sha, created, updated)`, `versions(work, version, saved_at, data JSON NULL, fingerprint, certificate UNIQUE)`, `lineage(child, parent, PRIMARY KEY(child,parent))`, `counters(name, value)`.

- [ ] **Step 1: Failing tests:**
  - `save draft returns fingerprint and FI- number` (`/^[0-9a-f]{64}$/`, `/^FI-\d{6}$/`).
  - `stale version refused` (save v1, save with version 0 → 409 `stale`; content unchanged).
  - `publish without consent` → 403 `consentMissing`; after consent → 200.
  - `publish without picture` → 400 `pictureRequired`.
  - `closed part never leaves the server for non-authors`: published work; other student, teacher, admin GET → body has no `closed` key anywhere (`JSON.stringify(body).includes('closed') === false`); draft → 404 for other student and teacher.
  - `teacher sees open part of help-requested draft, not the closed part`.
  - `picture refused if png, or 400 KB + 1` → 400 `pictureInvalid`.
  - `parent must be visible` (other student's draft id as parent → 400 `invalidParent`).
  - `deleted work keeps fingerprints, loses content` (after DELETE: version rows have fingerprint, `data` null; picture GET 404).
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS.
- [ ] **Step 5:** Commit message: `Add works: drafts, versions with fingerprints, publish with consent, pictures, deletion`.

### Task 6: Gallery, lineage, reviews, complaints, admin, export

**Files:**
- Create: `server/gallery.mjs`; Modify: `server/app.mjs`, `server/db.mjs`
- Test: `tests/api-gallery.test.js`

**Interfaces:**
- Produces API (logged-in, approved teachers/admin/students only):
  - `GET /api/gallery?q=&area=&property=&page=` → 24 per page, newest first: `[{ id, title, idea, area, properties, nickname, school, hasPicture, children: n }]`; excludes drafts, hidden, deleted.
  - `GET /api/works/:id/lineage → { parents: Node[], children: Node[] }`, `Node = { id, title, nickname } | { id, state:'hidden'|'deleted' }` (state for unpublished/hidden/deleted, no title).
  - `POST /api/works/:id/reviews {text}` (1–1000 chars; published works only; 10/10 min → 429 `rate`); `GET /api/works/:id/reviews → [{ id, text, author: nickname|teacherName, role, created }]`; `DELETE /api/reviews/:id` (author of review, or admin).
  - `GET /api/notifications` → reviews on my works and "help answered" since last read; `POST /api/notifications/read`.
  - `POST /api/reports {work?|review?, reason:'rude'|'personal'|'copied'|'other', note}` (20/hour) ; `GET /api/admin/reports`; `POST /api/admin/works/:id/hide {hidden:boolean}`; `POST /api/admin/reviews/:id/hide`.
  - `GET /api/admin/export → { works:[{id, status, area, properties, created, versions:[{savedAt, fingerprint}], parents:[id]}], exportedAt }` — no nicknames, schools, text or pictures (spec: export without names by default).

- [ ] **Step 1: Failing tests:**
  - `gallery lists only published, not hidden`.
  - `pending teacher cannot see gallery` → 403.
  - `lineage shows hidden parent without title` (parent unpublished → child's lineage `{ id, state:'hidden' }`).
  - `admin hides reported work` (report → appears in admin list; hide → gone from gallery and GET → 404 for others; verify still answers — checked in Task 7).
  - `review rate limit` 11th in 10 min → 429.
  - `export has no names or text` (`JSON.stringify(export)` contains neither the nickname nor the title).
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS.
- [ ] **Step 5:** Commit message: `Add gallery, lineage, reviews, complaints, admin moderation and research export`.

### Task 7: Certificate lookup

**Files:**
- Create: `server/verify.mjs`; Modify: `server/app.mjs`
- Test: `tests/api-verify.test.js`

**Interfaces:**
- Produces: `GET /api/verify/:number` (no login) → `{ number, title, savedAt, fingerprint, state:'ok'|'removed' }`; when logged in also `nickname`, `school`. `removed` for deleted works: `title` null. Unknown number → 404. Hidden works still answer (`state:'ok'`, title shown) — hiding concerns the gallery only. Draft versions answer too (certificate exists from the first save).

- [ ] **Step 1: Failing tests:** `anonymous verify shows no nickname or school`; `logged-in verify shows nickname and school`; `deleted work answers removed with fingerprint`; `unknown number 404`.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS.
- [ ] **Step 5:** Commit message: `Add the public certificate check`.

### Task 8: Web app — backend client, layout, sign-in screens, teacher room

**Files:**
- Create: `web/backend.js`, `web/screens/home.js`, `web/screens/auth.js`, `web/screens/teacher.js`; Modify: `web/app.js`, `shared/i18n.js`, `styles.css`

**Interfaces:**
- Consumes: the API of Tasks 3–7.
- Produces: `backend` object with one async method per API route, named after it (`teacherRegister`, `teacherLogin`, `studentJoin`, `studentLogin`, `logout`, `session`, `classes`, `createClass`, `newCode`, `setJoin`, `students`, `setConsent`, `resetPassword`, `saveWork`, `uploadPicture`, `publish`, `unpublish`, `setHelp`, `myWorks`, `work`, `deleteWork`, `gallery`, `lineage`, `reviews`, `addReview`, `deleteReview`, `notifications`, `readNotifications`, `report`, `verify`, `adminTeachers`, `approveTeacher`, `adminReports`, `hideWork`, `hideReview`, `exportData`, `deleteAccount`); each throws `Error(key)` with the server's error key. Router: hash routes `#/`, `#/student`, `#/teacher`, `#/teacher/class/:id`, `#/mine`, `#/new`, `#/edit/:id`, `#/work/:id`, `#/gallery`, `#/certificate/:number`, `#/verify`, `#/admin`, `#/rules`.

- [ ] **Step 1:** Implement `backend.js`, layout (header: name, language, notifications badge, sign out), student join/login and teacher register/login screens with show-password toggles and every error key translated.
- [ ] **Step 2:** Teacher room: pending notice; class list; create class; per class: login name and join code shown large (printable "how to join" card), reissue code, open/close joining, students with consent switch and reset-password, help requests with link to the work.
- [ ] **Step 3: Manual check** (`npm start`, `KIDS_ADMIN_EMAIL=admin@test.local`): register admin and a teacher; teacher sees pending notice; admin approves (temporary: `#/admin` minimal list, finished in Task 10); teacher creates class; join as two students in another browser profile; duplicate nickname shows the translated error; switch language on each screen; `dir="auto"` on every input.
- [ ] **Step 4:** Commit message: `Add sign-in screens and the teacher room`.

### Task 9: Web app — wizard, my works, work page, gallery

**Files:**
- Create: `web/image.js`, `web/screens/wizard.js`, `web/screens/work.js`, `web/screens/gallery.js`; Modify: `shared/i18n.js`, `styles.css`
- Test: `tests/image.test.js`

**Interfaces:**
- Produces: `fitSize(w, h, max=1280) → {w, h}` (pure, tested); `compressImage(file) → Promise<Blob>` (canvas, webp then jpeg quality steps 0.85→0.5 until ≤ 400 KB, else throws `pictureTooLarge`).

- [ ] **Step 1: Failing test** `fitSize`: `(4000,3000) → (1280,960)`, `(800,600) → (800,600)`, `(1000,3000) → (427,1280)`. Run → FAIL → implement → PASS.
- [ ] **Step 2:** Wizard, 5 steps from `help.js` (`what`, `property`, `nature`, `how`, `draw`), with analogues and "see a sample" on each step; open/closed parts visibly separated ("everyone sees" / "only you see"); autosave draft on step change; "grow from this idea" prefills `parents`; publish button explains missing consent in kind words.
- [ ] **Step 3:** My works (drafts and published, certificate links, help toggle, delete with confirmation); work page (open part, author's closed part, lineage tree up and down, reviews, report button, "grow from this idea"); gallery (search, area and property filters, cards with picture).
- [ ] **Step 4: Manual check:** full student path in Hebrew and English: new invention → each step → picture from phone-size photo (5 MB JPEG becomes ≤ 400 KB) → save → publish refused without consent → teacher sets consent → publish → second student grows from it → lineage shows both ways → review → notification badge → report.
- [ ] **Step 5:** Commit message: `Add the invention wizard, my works, work page and gallery`.

### Task 10: Web app — certificate, verify, admin, rules

**Files:**
- Create: `web/screens/certificate.js`, `web/screens/verify.js`, `web/screens/admin.js`; Modify: `shared/i18n.js`, `styles.css` (print styles)

- [ ] **Step 1:** Certificate page: title, nickname, school, class, date/time, number, fingerprint, verify link, the "Not a patent…" line, in the current language; print stylesheet makes one A4 landscape page ("Save as PDF" through the browser).
- [ ] **Step 2:** Verify page: number field; result per Task 7; "check a fingerprint": paste text → compare.
- [ ] **Step 3:** Admin: pending teachers (approve), reports (open work, hide/unhide work or review), export download (`kids-export-YYYY-MM-DD.json`).
- [ ] **Step 4:** Rules page (both languages): author is the child; lineage always shown; no personal data in works; how complaints work; site is not a patent office.
- [ ] **Step 5: Manual check:** print preview of certificate in both languages; verify anonymously in a private window (no nickname/school), then logged in; hide a reported work and confirm gallery and verify behaviour.
- [ ] **Step 6:** Commit message: `Add certificate, public check, admin room and rules`.

### Task 11: Walk every path before handover

- [ ] **Step 1:** Fresh `var/kids.sqlite`. Walk, in Hebrew and in English, in a desktop window and at 390 px width: visitor (home, rules, verify), teacher (register → pending → approved → class → codes → consent → reset password → help request), student (join → wizard → publish → grow → review → report → certificate → delete work → delete account), admin (approve, hide, export). After each button note what opens; try old join code, wrong password ×11, duplicate nickname, back button mid-wizard, two tabs editing one work.
- [ ] **Step 2:** `npm test` → all PASS. Fix anything found (each fix with its test).
- [ ] **Step 3:** Update `CLAUDE.md` (stages, open tasks: Hebrew check by native speaker; Stage 2 and 3 plans) and give the user the final commit message: `Finish stage 1 of the kids' site: local walkthrough fixes`.
