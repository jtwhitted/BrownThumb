# Brown Thumb

A mobile app for people who are bad at gardening. Photograph a plant and Claude identifies it, assesses its health, and gives plain-English, step-by-step care advice. You can name each plant, and everything is saved on your device.

## Status: phase 2

Included: scan, identify, health assessment, name your plant, on-device garden, scan history, and re-scans that compare against past photos and advice.
Not yet: reminders, accounts and sync.

## How history works

Every scan is stored on the device with its photograph, Claude's full report, and which advice steps you ticked off. When you re-scan a plant, the app sends the new photo plus the two most recent earlier photos (shrunk to 768px) and a text record of up to eight earlier scans. Claude then reports what changed, flags a new problem or a different plant, and updates the plan instead of repeating advice you've already followed.

## Layout

- `app/` React Native (Expo, TypeScript). Camera, on-device SQLite storage, screens.
- `server/` Small Node backend. Receives a photo, asks Claude (vision) for a structured report, returns JSON. Holds the API key so it never ships in the app.

## Run it

Backend:

```bash
cd server
npm install
ANTHROPIC_API_KEY=sk-ant-... npm start
```

App (use a development build or Expo Go on a phone on the same network):

```bash
cd app
npm install
cp .env.example .env   # set EXPO_PUBLIC_API_URL to your computer's LAN address
npx expo start
```

## Notes

- Photos are resized to 1280px wide before upload. Only the photo being analyzed leaves the device.
- `EXPO_PUBLIC_*` values are bundled into the app, so `APP_TOKEN` is only a speed bump. Add real auth and rate limiting before any public release.
- Model defaults to `claude-sonnet-5-5`; override with `CLAUDE_MODEL`.
