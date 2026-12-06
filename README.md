# Brown Thumb

A mobile app for people who are bad at gardening. Photograph a plant and an AI vision model (Google Gemini) identifies it, assesses its health, and gives plain-English, step-by-step care advice. You can name each plant, and everything is saved on your device.

## Status: phase 2

Included: scan, identify, health assessment, name your plant, on-device garden, scan history, and re-scans that compare against past photos and advice.
Not yet: reminders, accounts and sync.

## How history works

Every scan is stored on the device with its photograph, the full report, and which advice steps you ticked off. When you re-scan a plant, the app sends the new photo plus the two most recent earlier photos (shrunk to 768px) and a text record of up to eight earlier scans. The model then reports what changed, flags a new problem or a different plant, and updates the plan instead of repeating advice you've already followed.

## Layout

- `app/` React Native (Expo, TypeScript). One codebase for the phone app and the web version. Native builds store data in SQLite; the web build uses IndexedDB (`db.web.ts`).
- `server/lib/` The server logic: sends a photo to Google Gemini (vision) and returns a structured report. `server/index.mjs` runs it locally.
- `api/` Vercel functions (`/api/identify`, `/api/health`) that wrap `server/lib/`. The API key lives here, never in the app.
- `vercel.json` Builds the web app from `app/` and serves it with the functions, as a single Vercel project.

## Deploy on Vercel (one project: the web app and the server together)

1. Import this repository in Vercel. Leave **Root Directory** blank (the repo root). The build settings come from `vercel.json`, so leave Framework Preset as **Other** and don't override the commands.
2. Add an environment variable **`GEMINI_API_KEY`** (a free key from https://aistudio.google.com/apikey) for Production and Preview, then redeploy.
3. Visit `https://<your-project>.vercel.app/api/health`. It should show `"hasKey":true`.
4. Open `https://<your-project>.vercel.app` on your phone. On iPhone, open it in Safari, tap Share, then **Add to Home Screen**, so Safari keeps your plants.
5. Optional: add `GEMINI_MODELS` (to choose which models are tried first) and `APP_TOKEN` (then set the same value as `EXPO_PUBLIC_API_TOKEN` when building the app).

## Run it on your own computer instead

Needs Node 22.9 or newer.

```bash
cd server
cp .env.example .env   # paste your key after GEMINI_API_KEY=
npm start
```

```bash
cd app
npm install
cp .env.example .env   # set EXPO_PUBLIC_API_URL to http://<your computer's LAN address>:8787
npx expo start         # press w for the web version, or scan the QR code with Expo Go
```

## Notes

- Photos are resized to 1280px wide before upload. Only the photo being analyzed leaves the device.
- `EXPO_PUBLIC_*` values are bundled into the app, so `APP_TOKEN` is only a speed bump. Add real auth and rate limiting before any public release.
- Models are raced against each other. By default the server tries `gemini-3-flash-preview`, `gemini-3.1-flash-lite` and `gemini-3.1-flash-lite-preview` (measured fastest on a free key), then other models your key can use. Set `GEMINI_MODELS` (comma-separated, in order) to change that. Visit `/api/selftest?models=1` to time every model your key can use; availability on free keys changes often.
- The web version keeps your plants in the browser's storage on that device. Safari may clear it for sites you haven't opened in about a week unless the site is added to the Home Screen.
- `app/assets/icon.png` is still Expo's placeholder icon; replace it before sharing the app.
- Gemini's free tier has daily request limits, and Google's terms for the free tier may allow it to use your data to improve its products. The app shows a friendly message when the daily limit is hit.
