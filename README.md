# Satsang Vihar Bengaluru — prayer booking

```
index.html, src/       the website (React + Vite)
functions/api/         the server: booking, gallery, location, auth
functions/_shared.js   shared server helpers
public/                logo and icons
```

Database tables are created automatically on first use.

## Cloudflare Pages settings
| Setting | Value |
|---|---|
| Production branch | satsang-vihar |
| Framework preset | Vite (or None) |
| Build command | npm run build |
| Output directory | dist |

Bindings (D1 database): `DB` and `PHOTOS_DB`.

Secrets: `ADMIN_PASSCODE` (8+ characters). Optional: `MAPS_API_KEY`, `BREVO_API_KEY`, `SENDER_EMAIL`, `ADMIN_EMAILS`.

## Run on your computer
`npm install`, put `ADMIN_PASSCODE=...` in a `.dev.vars` file (never commit it), then `npm run local`.
