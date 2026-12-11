# GrantForge — Microsoft Store Metadata (EN)

> All user-visible store copy is English. Product name: **GrantForge**. Publisher: **LxStudio**.

## Identity

| Field | Value |
|---|---|
| Product name | GrantForge — Grant application writing with a self-checklist |
| Publisher | LxStudio |
| Category | Productivity |
| Age rating | Everyone (E) — no adult content, no data collection beyond local processing |
| Primary language | English (United States) |
| Price tier | Free with optional one-time Pro upgrade ($24 one-time) via Paddle (out-of-band) |

## PWABuilder inputs

| Field | Value |
|---|---|
| App URL | https://lm203688.github.io/grantforge-lx/ |
| Web manifest URL | https://lm203688.github.io/grantforge-lx/manifest.webmanifest |
| Package name | com.lxstudio.grantforge |
| Publisher display name | LxStudio |
| Support URL | https://lm203688.github.io/grantforge-lx/ |

## Short description (47 chars, limit 100)

> Grant application writing with a self-checklist

## Long description

Paste a funding call, build a grant application framework with your own key, draft each section locally, then export a complete package with a self-checklist that maps back to the funding requirements. No servers, no accounts, no telemetry.

**Everything is stored on your device.** No servers, no accounts, no telemetry. AI features use your own key (Google Gemini); requests go directly from your app to that provider — we are not in the middle.

**Free** — no account, no sign-up:
- 1 grant framework per month
- up to 20 AI generations per month

**Pro (one-time, via Paddle)**: Everything in Free, no monthly limits ($24 once).

**FAQ**

- **Does it submit my application for me?** No. v1 produces a complete draft and self-checklist that you review and submit yourself. It does not connect to any grant portal.
- **Where is my application stored?** On your device in IndexedDB. Nothing is uploaded to us; AI sends only the current draft context from your browser to your provider.
- **Does it use AI?** Optionally — the framework generator uses your own Gemini key. Requests go directly from your browser to Google; we are not in the middle.
- **What does Pro cost?** $24 one-time, no subscription.

## Keywords (8)

grant, grant writing, grant application, funding call, nonprofit, npo, proposal, grant checklist

## Screenshots (1920×1080, English captions — CAPTURE ON A REAL DEVICE BEFORE SUBMITTING)

| File | Caption |
|---|---|
| `screenshots/01-shot1.png` | Paste a funding call and keep the requirements next to your draft |
| `screenshots/02-shot2.png` | AI application framework from your own key (sections + short answer stubs) |
| `screenshots/03-shot3.png` | Edit each section locally (budget, timeline, impact, narrative) |
| `screenshots/04-shot4.png` | Export a complete package: Markdown with a self-checklist that maps to the funding requirements |
| `screenshots/05-shot5.png` | ICS deadline reminder so you finish before the submission date |

## Icons

- 44×44 (store), 50×50, 120×120, 192×192, 512×512 (repo `icons/`, all generated at assembly).
- Design: product icon glyph, no text.

## Legal / privacy URLs (live)

- Privacy policy: https://lm203688.github.io/grantforge-lx/pages/privacy.html
- Terms of service: https://lm203688.github.io/grantforge-lx/pages/terms.html
- Refund policy: https://lm203688.github.io/grantforge-lx/pages/refund.html

## Release notes

v1.0.0 initial release.

## Open item — out-of-band Paddle (O3)

The Pro upgrade is purchased through **Paddle** (out-of-band checkout), not Microsoft IAP. This path is validated live on PicPress Pro and TextLoom (both MSIX + out-of-band Paddle). If certification flags in-app payments, submit the free-tier store build and keep the PWA (with Paddle Pro) as the full version.
