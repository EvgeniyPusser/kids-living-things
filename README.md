# ממציאי העתיד · Future Inventors

Children's site of the Living Things project: Israeli high-school students and club members invent objects of the
future that behave like living things. Hebrew (right to left) and English.

## Run on your computer

Node 24 or newer, no packages to install.

```
$env:KIDS_ADMIN_EMAIL='you@example.com'   # PowerShell; whoever signs up as a teacher with this email is the admin
npm start                                  # http://localhost:4300, data in var/kids.sqlite
npm test
```

1. Open `#/teacher`, sign up with the admin email → you are the admin (`#/admin`).
2. In another browser (or a private window) sign up as a teacher → the admin approves them.
3. The teacher creates a class and gets a join code and a class sign-in name.
4. Students open "I'm a student", join with the code, a nickname and a password, and invent.

## How it is built

- `shared/` — logic used by both browser and server: the invention model, fingerprints, class codes, help texts, all UI strings.
- `server/` — the local server (`node:sqlite`): accounts and classes, works and versions, gallery and moderation, certificate check.
- `web/` — screens. `web/backend.js` is the only file that talks to the server; Stage 3 swaps it for Supabase.
- Design and plan: `docs/superpowers/`.
