# Aperture Index — Global Photography Competitions Dashboard

An interactive web app, installable **iPhone & Android PWA**, and **Capacitor native iOS app** for tracking major international photography competitions around the world—with **free-to-participate contests pinned on top** and automatic **3-day-before closing reminders**.

**Live App:** [https://aperture-index-nine.vercel.app](https://aperture-index-nine.vercel.app)

---

## Features

- **Free-to-Participate Pinned on Top:** Competitions are grouped and sorted with 100% free global calls first, followed by free-first-image (freemium) and paid awards.
- **Interactive Period & Region Filtering:**
  - **Requested Period:** Selectable window (`1 month`, `3 months` default, `6 months`, or `1 year`) dynamically calculated from the current run date.
  - **Competition Region:** Choose `Globally` (default) or `Regional` with a free-text input matching continents, countries, and cities (e.g., `Europe`, `Middle East`, `UK`, `Italy`, `USA`, `Asia`, `Australia`, `Africa`).
- **Complete Competition Details:** Every entry includes its title, organizer, location, official URL, entry cost & fee waiver notes, full categories list, and structured photo submission specs (format & color space, pixel/MB limits, entry limits, and RAW/AI verification rules).
- **3-Day-Before Closing Reminders:**
  - Mark any competition with **Remind 3d before** to calculate its exact alert date (`closingDate - 3 days`) and track it in the **Reminders** and **Timeline** views.
  - Export single or bulk `.ics` calendar files (pre-configured with both a 3-day-prior alert event and a `-3 days` alarm for Apple Calendar, Google Calendar, and Outlook), open pre-filled Google Calendar links, or receive **native iOS lock-screen notifications** when built with Capacitor.
- **Submission Prep Checklists & Custom Contests:** Track per-competition preparation progress locally, add custom contests, and switch between **Gallery Daylight** and **Darkroom Mode**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **PWA:** `vite-plugin-pwa` (Workbox offline precaching, Web App Manifest, custom PNG icons generated via pure Node in `scripts/generate-icons.mjs`)
- **Native iOS:** Capacitor + `@capacitor/local-notifications` (Swift Package Manager)

---

## Run Locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` in your browser.

### Build Production Bundle

```bash
npm run build
```

This automatically generates all PWA PNG icons (`public/icons/`), runs TypeScript type-checking (`tsc -b`), and builds the offline-capable bundle into `dist/`.

---

## Install on iPhone

### Option A — Installable PWA (No Xcode Required)
1. Open the live HTTPS URL in **Safari** on your iPhone.
2. Tap **Share -> Add to Home Screen -> Add**.
3. Use **Export all (.ics)** in the **Reminders** tab to sync 3-day-before lock-screen alerts straight to **Apple Calendar**.

### Option B — Native iOS App (Xcode + Capacitor)
See [IOS_INSTALL.md](./IOS_INSTALL.md) for full Xcode setup and native local notification instructions:

```bash
npm run ios:sync
npm run ios:open
```

---

## Contributing New Competitions

Want to add or update a photography competition?
1. Edit `src/data/competitions.ts` with verified closing dates, categories, entry fees, official URL, and submission specs.
2. Run `npm run build` to verify TypeScript types.
3. Open a Pull Request!

---

## License

[MIT](./LICENSE)
