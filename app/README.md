# Pixie · app

The Pixie web app. See the [root README](../README.md) for what Pixie is, feature
overview, and architecture.

## Stack

React 19 · TypeScript · Vite · Tailwind · React Router · Leaflet · Firebase
(Auth + Firestore + Storage).

## Scripts

```bash
npm install
npm run dev          # http://localhost:5173 (host 0.0.0.0 — works on LAN)
npm run build        # tsc -b && vite build
npm run preview      # serve the production build
npm run lint
npm test             # run the Vitest suite (one-shot)
npm run test:watch   # re-run on file save
```

> **Running tests** — from this directory, `npm test`. The suite is small
> today (analytics compute functions in [src/data/metrics.ts](src/data/metrics.ts)).
> See [../METRICS.md](../METRICS.md) for what those metrics mean.

## Firebase

Client config is hardcoded in [src/firebase.ts](src/firebase.ts) — safe to commit
(API key is a public client identifier; real access control lives in Firestore /
Storage security rules on the `trail-674d5` project).
