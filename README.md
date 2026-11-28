# Brown Thumb

A mobile app for people who are bad at gardening. Photograph a plant and an AI vision model (Google Gemini) identifies it, assesses its health, and gives plain-English, step-by-step care advice. You can name each plant, and everything is saved on your device.

## Status: phase 2

Included: scan, identify, health assessment, name your plant, on-device garden, scan history, and re-scans that compare against past photos and advice.
Not yet: reminders, accounts and sync.

## How history works

Every scan is stored on the device with its photograph, the full report, and which advice steps you ticked off. When you re-scan a plant, the app sends the new photo plus the two most recent earlier photos (shrunk to 768px) and a text record of up to eight earlier scans. The model then reports what changed, flags a new problem or a different plant, and updates the plan instead of repeating advice you've already followed.

## Layout

- `app/` React Native (Expo, TypeScript). Camera, on-device SQLite storage, screens.
- `server/` Small Node backend, run as Vercel functions (`api/`) or locally (`index.mjs`). Receives a photo, asks Google Gemini (vision) for a structured report, returns JSON. Holds the API key so it never ships in the app.

## Deploy the server on Vercel

1. Import this repository in Vercel and set the project's **Root Directory** to `server`. Framework preset: Other. No build command.
2. Add an environment variable **`GEMINI_API_KEY`** (a free key from https://aistudio.google.com/apikey) for Production and Preview, then redeploy.
3. Visit `https://<your-project>.vercel.app/api/health`. It should show `"hasKey":true`.
4. Optional: also add `GEMINI_MODEL` (if Google renames the default model) and `APP_TOKEN` (then set the same value as `EXPO_PUBLIC_API_TOKEN` in the app).

## Run the app

Needs Node 22.9+ and the Expo Go app on your phone.

```bash
cd app
npm install
cp .env.example .env   # set EXPO_PUBLIC_API_URL to your Vercel URL
npx expo start
```

## Run the server on your own computer instead

```bash
cd server
cp .env.example .env   # paste your key after GEMINI_API_KEY=
npm start
```

Then set `EXPO_PUBLIC_API_URL` in `app/.env` to `http://<your computer's LAN address>:8787`.

## Notes

- Photos are resized to 1280px wide before upload. Only the photo being analyzed leaves the device.
- `EXPO_PUBLIC_*` values are bundled into the app, so `APP_TOKEN` is only a speed bump. Add real auth and rate limiting before any public release.
- The model defaults to `gemini-flash-latest`. If Google renames or retires it, the server prints the model IDs your key can use at startup; put one in `GEMINI_MODEL` in `server/.env`.
- Gemini's free tier has daily request limits, and Google's terms for the free tier may allow it to use your data to improve its products. The app shows a friendly message when the daily limit is hit.
