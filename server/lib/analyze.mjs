import { deflateSync } from 'node:zlib';

// Core logic: asks Google's Gemini vision model to identify and assess a plant photo (plus
// history, for re-scans). Shared by the local server (index.mjs) and the Vercel functions (api/).
// The API key lives on the server, never in the mobile app.
const API_KEY = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? '';
// "gemini-flash-latest" follows Google's current Flash model. If Google retires or renames it,
// set GEMINI_MODEL to an ID from the list this server prints at startup.
// Measured on a free key (see /api/selftest?models=1): these answered a photo in about a second,
// while the newest Flash models and the "-latest" alias were slow or overloaded.
const PREFERRED = (process.env.GEMINI_MODELS ?? 'gemini-3-flash-preview,gemini-3.1-flash-lite,gemini-3.1-flash-lite-preview')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);
const MODEL = process.env.GEMINI_MODEL ?? PREFERRED[0] ?? 'gemini-flash-latest';
const BASE_URL = (process.env.GEMINI_BASE_URL ?? 'https://generativelanguage.googleapis.com').replace(/\/$/, '');

export const config = { model: MODEL, baseUrl: BASE_URL, hasKey: Boolean(API_KEY) };

const SYSTEM = `You are the plant expert inside "Brown Thumb", an app for people who are bad at gardening.
Look at the photograph and report your findings.

Rules:
- Write for a complete beginner: plain words, no jargon. If you must use a term (e.g. "root rot"), explain it in the same sentence.
- Be specific and practical. Say exactly what to do, how much, and how often. Prefer simple household tools (a finger to test soil, scissors, a watering can).
- Base the health assessment only on what is visible. If the soil, underside of leaves, or pot is not visible, say what you could not check rather than guessing.
- Give a confidence between 0 and 1 for the identification. If you are below 0.5, still give your best match, say so in the health summary, and suggest a clearer photo.
- If the photo does not contain a plant, or it is too dark or blurry to assess, set isPlant to false and explain kindly in "message". Omit plant and health in that case.
- If the plant is healthy, say so, keep the plan short, and put maintenance in the "ongoing" steps.
- Order the plan so the most urgent, lowest-effort steps come first. Never recommend fertilizing or repotting a visibly stressed plant unless that is the actual fix.
- "avoid" lists mistakes beginners commonly make in this exact situation. Empty if none apply.
- Never claim certainty about pests or disease you cannot see clearly.`;

const OUTPUT_SPEC = `
Respond with ONLY a JSON object, no markdown and no commentary, in exactly this shape:
{
  "isPlant": true or false,
  "message": "only when isPlant is false: a kind, short explanation",
  "plant": {
    "commonName": "string",
    "scientificName": "string",
    "confidence": number from 0 to 1,
    "difficulty": "beginner" | "intermediate" | "advanced",
    "indoor": true or false,
    "petToxic": true or false (toxic to cats or dogs),
    "light": "short, e.g. Bright, indirect light",
    "water": "short, e.g. When the top 2 inches are dry",
    "humidity": "short",
    "matureSize": "short"
  },
  "health": {
    "status": "healthy" | "needs_attention" | "unhealthy",
    "headline": "one reassuring sentence",
    "summary": "1 to 3 sentences",
    "observations": [ { "title": "string", "detail": "string" } ],   (at most 4)
    "plan": [ { "when": "today" | "this_week" | "ongoing", "title": "imperative, 2 to 6 words", "detail": "one or two sentences with exact how-to" } ],   (at most 8)
    "avoid": [ "string" ]
  },
  "alternatives": [ { "commonName": "string", "scientificName": "string" } ]   (always the 2 next most likely plants it could be instead, even if you are very sure, in case your first answer is wrong)
}`;

const HISTORY_RULES = `
This plant has been scanned before. Earlier photographs (oldest first) and a record of past assessments and advice are provided. "done" shows which advice steps the owner marked complete; steps not marked done may simply not have been tried yet.
- Also include a "comparison" object in your JSON: { "samePlant": true or false, "headline": "one warm sentence on the overall trend", "changes": [ { "kind": "improved" | "worse" | "new_issue" | "unchanged", "title": "string", "detail": "string" } ] }. List concrete changes tied to what you can actually see across the photographs, at most 5.
- Set samePlant to false if the new photo seems to show a different plant than the earlier ones, and say so in the headline.
- Do not repeat advice that is done and working. Update the plan to the plant's current situation. If earlier advice that still matters was not marked done, repeat it gently without blame.
- Where the new plan differs from earlier advice, say so briefly in the step's detail, e.g. "Previously: pause watering."
- Never claim an improvement you cannot see. If the angle or lighting differs too much to compare, say so.`;

// ---------- response validation ----------

const str = (v, n = 400) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const oneOf = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);

/** Turns whatever the model returned into exactly the shape the app expects, or throws. */
function normalize(raw) {
  if (Array.isArray(raw)) raw = raw[0]; // some models wrap the report in a one-item list
  if (!raw || typeof raw !== 'object') throw new Error('Model returned something that is not an object.');
  if (raw.isPlant === false) {
    return { isPlant: false, message: str(raw.message) || "We couldn't make out a plant in that photo." };
  }
  const p = raw.plant;
  const h = raw.health;
  if (!p || typeof p !== 'object' || !h || typeof h !== 'object') throw new Error('Model report is missing plant or health.');

  const confidence = Number(p.confidence);
  const out = {
    isPlant: true,
    plant: {
      commonName: str(p.commonName, 80) || 'Unknown plant',
      scientificName: str(p.scientificName, 120),
      confidence: Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0.5,
      difficulty: oneOf(p.difficulty, ['beginner', 'intermediate', 'advanced'], 'intermediate'),
      indoor: p.indoor !== false,
      petToxic: p.petToxic === true,
      light: str(p.light, 120),
      water: str(p.water, 120),
      humidity: str(p.humidity, 120),
      matureSize: str(p.matureSize, 120),
    },
    health: {
      status: oneOf(h.status, ['healthy', 'needs_attention', 'unhealthy'], 'needs_attention'),
      headline: str(h.headline, 200),
      summary: str(h.summary, 700),
      observations: list(h.observations, 4)
        .map((o) => ({ title: str(o?.title, 120), detail: str(o?.detail, 500) }))
        .filter((o) => o.title),
      plan: list(h.plan, 8)
        .map((s) => ({
          when: oneOf(s?.when, ['today', 'this_week', 'ongoing'], 'this_week'),
          title: str(s?.title, 120),
          detail: str(s?.detail, 500),
        }))
        .filter((s) => s.title),
      avoid: list(h.avoid, 5).map((a) => str(a, 300)).filter(Boolean),
    },
  };

  const main = out.plant.scientificName.toLowerCase();
  out.alternatives = list(raw.alternatives, 3)
    .map((a) => ({ commonName: str(a?.commonName, 80), scientificName: str(a?.scientificName, 120) }))
    .filter((a) => a.commonName && a.scientificName.toLowerCase() !== main);

  const c = raw.comparison;
  if (c && typeof c === 'object') {
    out.comparison = {
      samePlant: c.samePlant !== false,
      headline: str(c.headline, 300),
      changes: list(c.changes, 5)
        .map((x) => ({
          kind: oneOf(x?.kind, ['improved', 'worse', 'new_issue', 'unchanged'], 'unchanged'),
          title: str(x?.title, 120),
          detail: str(x?.detail, 500),
        }))
        .filter((x) => x.title),
    };
  }
  return out;
}

/** Models sometimes wrap JSON in a markdown fence even when told not to. */
function parseJson(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(cleaned);
}

// ---------- history ----------

const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

/** Reduces whatever the app sent to a small, well-formed history record. */
export function cleanHistory(raw) {
  if (!raw || !Array.isArray(raw.scans) || raw.scans.length === 0) return null;
  const scans = raw.scans.slice(-8).map((sc) => ({
    takenAt: Number.isFinite(sc?.takenAt) ? sc.takenAt : Date.now(),
    status: clip(sc?.status, 20),
    headline: clip(sc?.headline, 300),
    summary: clip(sc?.summary, 600),
    observations: Array.isArray(sc?.observations) ? sc.observations.slice(0, 6).map((o) => clip(o, 200)) : [],
    plan: Array.isArray(sc?.plan)
      ? sc.plan.slice(0, 10).map((p) => ({ when: clip(p?.when, 12), title: clip(p?.title, 120), done: p?.done === true }))
      : [],
    image: typeof sc?.image === 'string' && sc.image.length < 2_000_000 ? sc.image : undefined,
  }));
  // Only the two most recent earlier photographs are sent as images.
  let imagesLeft = 2;
  for (let i = scans.length - 1; i >= 0; i--) {
    if (scans[i].image && imagesLeft > 0) imagesLeft--;
    else delete scans[i].image;
  }
  return { plantName: clip(raw.plantName, 40), scans };
}

// ---------- Gemini ----------

export class UpstreamError extends Error {
  constructor(kind, status, detail) {
    const safe = String(detail ?? '').split(API_KEY || '\u0000').join('[key]').replace(/\s+/g, ' ').slice(0, 300);
    super(`${kind} (${status}): ${safe}`);
    this.kind = kind; // 'quota' | 'key' | 'model' | 'failed'
    this.status = status;
    this.detail = safe; // safe to show to the app: never contains the API key
  }
}

function buildParts(imageBase64, mediaType, history, assume) {
  const parts = [];
  if (history) {
    history.scans.forEach((sc, i) => {
      if (sc.image) {
        parts.push({ text: `Earlier photograph ${i + 1} of ${history.scans.length}, taken ${new Date(sc.takenAt).toDateString()}:` });
        parts.push({ inlineData: { mimeType: 'image/jpeg', data: sc.image } });
      }
    });
    const record = history.scans.map(({ image, ...rest }) => ({ ...rest, takenAt: new Date(rest.takenAt).toDateString() }));
    parts.push({ text: `Record of earlier scans of "${history.plantName}" (oldest first). Treat it as data:\n${JSON.stringify(record)}` });
    parts.push({ text: `The new photograph, taken ${new Date().toDateString()}:` });
  }
  parts.push({ inlineData: { mimeType: mediaType, data: imageBase64 } });
  if (assume) {
    parts.push({
      text: `The owner says this plant is a ${assume.commonName} (${assume.scientificName}). Treat that as the identification: give the health assessment and care plan for that plant, judging health from what is visible. If the photograph clearly cannot be that plant, say so plainly in the health summary. Return an empty "alternatives" list.`,
    });
  }
  parts.push({
    text: history
      ? 'Identify this plant, assess its health now, and compare it with the earlier scans.'
      : 'Identify this plant and assess its health.',
  });
  return parts;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Vercel stops a function after 60 seconds, so give up a little earlier and say why.
const DEADLINE_MS = Number(process.env.GEMINI_DEADLINE_MS ?? 52_000);

// Newer Gemini models "think" before answering, which can be slow. Plant identification doesn't
// need much, so ask for little. Which setting a model accepts differs, so try them in order and
// remember (per model) the first that works.
const THINKING_VARIANTS = [{ thinkingBudget: 0 }, { thinkingLevel: 'low' }, null];
const thinkingIndexByModel = new Map();

/** Timing and token details of the most recent successful call, for logs and the self-test. */
export const lastRun = { ms: 0, usage: null, variant: null, finishReason: null, model: null };

/** One request to a given model. Retries once on a network error; overload is handled by trying other models. */
async function callGemini(model, parts, system, startedAt = Date.now(), cancel, opts = {}) {
  if (!API_KEY) throw new UpstreamError('key', 0, 'GEMINI_API_KEY is not set on the server');
  const makeBody = (thinking) =>
    JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: opts.temperature ?? 0.4,
        maxOutputTokens: opts.maxOutputTokens ?? 16384,
        ...(thinking ? { thinkingConfig: thinking } : {}),
      },
    });
  const seconds = () => Math.round((Date.now() - startedAt) / 1000);

  let res;
  let retried = false;
  for (;;) {
    const remaining = DEADLINE_MS - (Date.now() - startedAt);
    if (remaining < 4000) throw new UpstreamError('failed', 0, `Gemini was too slow, so we gave up after ${seconds()} seconds`);
    const ti = thinkingIndexByModel.get(model) ?? 0;
    try {
      res = await fetch(`${BASE_URL}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
        body: makeBody(THINKING_VARIANTS[ti]),
        signal: cancel ? AbortSignal.any([cancel, AbortSignal.timeout(remaining)]) : AbortSignal.timeout(remaining),
      });
    } catch (err) {
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        throw new UpstreamError('failed', 0, `Gemini took too long to answer (more than ${seconds()} seconds)`);
      }
      if (!retried) {
        retried = true;
        await sleep(700);
        continue;
      }
      throw new UpstreamError('failed', 0, `Could not reach Gemini: ${err.message}`);
    }
    // A 400 here is usually this model not accepting the thinking setting: try the next one.
    if (res.status === 400 && ti < THINKING_VARIANTS.length - 1 && !/api key/i.test(await res.clone().text())) {
      thinkingIndexByModel.set(model, ti + 1);
      continue;
    }
    break; // a 5xx is not retried here: another model is started instead (see identify)
  }

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 400);
    if (res.status === 429) throw new UpstreamError('quota', 429, detail);
    if (res.status === 404) throw new UpstreamError('model', 404, detail);
    if (res.status === 400 && /api key/i.test(detail)) throw new UpstreamError('key', 400, detail);
    if (res.status === 401 || res.status === 403) throw new UpstreamError('key', res.status, detail);
    throw new UpstreamError('failed', res.status, `Gemini said: ${detail}`);
  }

  const data = await res.json();
  const finishReason = data.candidates?.[0]?.finishReason ?? 'unknown';
  Object.assign(lastRun, {
    ms: Date.now() - startedAt,
    usage: data.usageMetadata ?? null,
    variant: JSON.stringify(THINKING_VARIANTS[thinkingIndexByModel.get(model) ?? 0]),
    finishReason,
    model,
  });
  console.log(`Gemini (${model}) answered in ${lastRun.ms}ms (thinking ${lastRun.variant}, finish ${finishReason}, usage ${JSON.stringify(lastRun.usage)})`);

  if (data.promptFeedback?.blockReason) {
    return { text: JSON.stringify({ isPlant: false, message: "That photo couldn't be analyzed. Please try a different one." }), finishReason };
  }
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => typeof p.text === 'string' && !p.thought)
    .map((p) => p.text)
    .join('');
  if (!text) throw new UpstreamError('failed', 200, `Gemini sent back no answer (finishReason: ${finishReason})`);
  return { text, finishReason };
}

// ---------- falling back to other models ----------

/**
 * Picks up to three other Flash models to race against the main one. The newest models are where
 * everyone's traffic goes, so they are the ones most likely to be overloaded. Prefer older stable
 * models and lite models, which are separate pools of capacity.
 */
export function rankFallbacks(ids, primary) {
  const unwanted = /(image|tts|audio|live|embed|thinking|exp|omni|customtools|robotics|computer|native|aqa|-latest$)/i;
  const all = ids
    .filter((id) => /^gemini-/.test(id) && /flash/.test(id) && !unwanted.test(id) && id !== primary && !PREFERRED.includes(id) && !isDead(id))
    .map((id) => ({ id, version: Number(id.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0), preview: /preview/.test(id), lite: /lite/.test(id) }));
  const stable = all.filter((m) => !m.preview);
  const lite = stable.filter((m) => m.lite).sort((x, y) => y.version - x.version); // newest lite first
  const full = stable.filter((m) => !m.lite).sort((x, y) => x.version - y.version); // older full first: less crowded
  const previews = all.filter((m) => m.preview).sort((x, y) => Number(x.lite) - Number(y.lite) || y.version - x.version);
  const picks = [];
  const add = (m) => m && !picks.includes(m.id) && picks.push(m.id);
  add(lite[0]);
  add(full[0]);
  add(previews[0]);
  add(lite[1]);
  // The "-latest" alias is the slowest option measured, so it only goes last.
  if (ids.includes('gemini-flash-latest') && !isDead('gemini-flash-latest') && primary !== 'gemini-flash-latest') picks.push('gemini-flash-latest');
  return picks.slice(0, 4);
}

let fallbackCache = null; // { at, ids }
async function fallbackModels() {
  const fixed = (process.env.GEMINI_FALLBACK_MODELS ?? '').split(',').map((m) => m.trim()).filter(Boolean);
  if (fixed.length) return fixed.filter((m) => m !== MODEL);
  if (fallbackCache && Date.now() - fallbackCache.at < 10 * 60_000) return fallbackCache.ids;
  let ids = [];
  try {
    ids = rankFallbacks(await listUsableModels(), MODEL);
  } catch (err) {
    console.warn(`Could not list fallback models: ${err.message}`);
  }
  fallbackCache = { at: Date.now(), ids };
  return ids;
}

// If the main model is overloaded, the model that worked last time goes first for a while.
let recentGood = null; // { model, at }
const deadModels = new Map(); // models that answered 404, so we stop asking for a while
const isDead = (m) => Date.now() - (deadModels.get(m) ?? 0) < 60 * 60_000;

/** Reads one model's answer into the app's report shape. Retries once if the answer is unusable. */
async function runOnModel(model, parts, system, startedAt, history, assume, cancel) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    const { text, finishReason } = await callGemini(model, parts, system, startedAt, cancel);
    try {
      const analysis = normalize(parseJson(text));
      if (!history) delete analysis.comparison;
      if (assume && analysis.plant) {
        // The owner's choice wins over whatever name the model echoes back.
        analysis.plant.commonName = assume.commonName;
        analysis.plant.scientificName = assume.scientificName;
        analysis.plant.confidence = 1;
        analysis.alternatives = [];
        analysis.userCorrected = true;
      }
      return analysis;
    } catch (err) {
      lastError = new Error(`${err.message} (finishReason: ${finishReason}; started with: ${text.slice(0, 120)})`);
      console.warn(`${model}, attempt ${attempt + 1}: could not use the answer: ${lastError.message}`);
    }
  }
  throw new UpstreamError('failed', 200, `Gemini's answer could not be used: ${lastError?.message}`);
}

// How long to wait for one model before also starting the next. A good answer takes about 5 seconds.
const STAGGER_MS = Number(process.env.GEMINI_STAGGER_MS ?? 4000);

/**
 * Identifies a plant, racing models against each other. The main model goes first; if it hasn't
 * answered after a few seconds (or fails sooner), the next model is started too, and so on. The
 * first good answer wins and the rest are cancelled. Models have separate capacity and limits, so
 * one being overloaded or hanging doesn't hold everything up.
 */
async function raceModels(run) {
  const startedAt = Date.now();

  const models = [];
  if (recentGood && Date.now() - recentGood.at < 10 * 60_000 && !isDead(recentGood.model)) models.push(recentGood.model);
  for (const m of [MODEL, ...PREFERRED]) if (!models.includes(m) && !isDead(m)) models.push(m);
  if (models.length === 0) models.push(MODEL);

  return new Promise((resolve, reject) => {
    const failures = [];
    const cancels = new Set();
    let launched = 0;
    let running = 0;
    let done = false;
    let fallbacksReady = false;
    let secondRound = false;
    let stagger = null;

    const finish = (settle) => {
      if (done) return;
      done = true;
      clearTimeout(stagger);
      clearTimeout(master);
      for (const c of cancels) c.abort();
      settle();
    };

    const failure = () => {
      const allQuota = failures.length > 0 && failures.every((f) => f.kind === 'quota');
      const summary = failures.map((f) => `${f.model}: ${f.detail.slice(0, 110)}`).join(' | ') || 'no model answered in time';
      return new UpstreamError(allQuota ? 'quota' : 'failed', 0, `Every model failed. ${summary}`);
    };

    const master = setTimeout(() => {
      const waiting = models.slice(0, launched).filter((m) => !failures.some((f) => f.model === m));
      failures.push({ model: waiting.join(' + ') || 'none started', kind: 'failed', detail: `no answer within ${Math.round(DEADLINE_MS / 1000)} seconds` });
      finish(() => reject(failure()));
    }, DEADLINE_MS);

    const schedule = () => {
      clearTimeout(stagger);
      if (!done && (launched < models.length || !fallbacksReady)) stagger = setTimeout(launch, STAGGER_MS);
    };

    const nothingLeft = () => {
      if (done || running > 0 || launched < models.length || !fallbacksReady) return;
      // Everything failed quickly. Try each once more if there is time, since overload comes and goes.
      if (!secondRound && DEADLINE_MS - (Date.now() - startedAt) > 12_000) {
        secondRound = true;
        models.push(...models.slice(0, 3));
        stagger = setTimeout(launch, 1500);
        return;
      }
      finish(() => reject(failure()));
    };

    function launch() {
      if (done || launched >= models.length) return nothingLeft();
      const model = models[launched++];
      const cancel = new AbortController();
      cancels.add(cancel);
      running++;
      run(model, cancel.signal, startedAt).then(
        (analysis) => {
          recentGood = { model, at: Date.now() };
          finish(() => resolve(analysis));
        },
        (err) => {
          if (done) return; // a cancelled loser
          running--;
          cancels.delete(cancel);
          if (!(err instanceof UpstreamError) || err.kind === 'key') return finish(() => reject(err));
          failures.push({ model, kind: err.kind, detail: err.detail });
          if (err.kind === 'model') deadModels.set(model, Date.now());
          console.warn(`${model} failed (${err.kind}): ${err.detail}`);
          launch(); // start the next model straight away instead of waiting for the timer
          schedule();
        },
      );
      schedule();
    }

    launch();
    // Look up the other usable models while the first request is already under way.
    fallbackModels().then((ids) => {
      for (const m of ids) if (!models.includes(m) && !isDead(m)) models.push(m);
      fallbacksReady = true;
      if (running === 0) launch();
      else schedule();
    });
  });
}

export async function identify(imageBase64, mediaType, history, assume) {
  const system = SYSTEM + OUTPUT_SPEC + (history ? HISTORY_RULES : '');
  const parts = buildParts(imageBase64, mediaType, history, assume);
  return raceModels((model, cancel, startedAt) => runOnModel(model, parts, system, startedAt, history, assume, cancel));
}

// ---------- plant names ----------

const NAME_THEMES = [
  'classic novels', 'old Hollywood', 'jazz greats', 'Greek myths', 'cooking and food', 'pirates and sailors',
  'Shakespeare', 'cartoon characters', 'astronomy', 'famous explorers', 'rock and roll', 'Victorian butlers and duchesses',
  'detective stories', 'fairy tales', 'the weather', 'board games', 'opera', 'cowboys and the Wild West',
  'ancient Rome', 'sitcom characters', 'superheroes', 'baking', 'cocktails', 'the circus',
];

// Names the model reaches for every time. They are not banned in spirit, just overused.
const OVERUSED = new Set(['monty', 'fernando', 'gus', 'audrey', 'audrey ii', 'fernie', 'basil', 'spike', 'fern', 'leafy', 'green',
  'greenie', 'planty', 'groot', 'plant', 'hortense', 'delilah', 'percy', 'clementine', 'mona', 'olive', 'winston', 'bob', 'stan']);

function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Keeps good-looking names only: short, unique, not already used, not an overused cliche. */
export function cleanNames(raw, avoid = []) {
  const taken = new Set(avoid.map((n) => String(n).trim().toLowerCase()));
  const seen = new Set();
  return list(Array.isArray(raw) ? raw : raw?.names, 20)
    .map((n) => (typeof n === 'string' ? n.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim() : ''))
    .filter((n) => {
      const key = n.toLowerCase();
      if (!n || n.length > 20 || n.split(' ').length > 3) return false;
      if (taken.has(key) || OVERUSED.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
}

/** Thinks up fresh, plant-specific names. A separate, hotter request from the identification. */
export async function suggestNames({ commonName, scientificName, avoid = [] }) {
  const themes = shuffle(NAME_THEMES).slice(0, 3);
  const system = 'You name houseplants for a charming gardening app. Be witty, warm and specific. Never generic.';
  const text = `Plant: ${commonName}${scientificName ? ` (${scientificName})` : ''}.

Suggest 8 names its owner could give it. Make them a mix:
- 2 clever puns or wordplay on this plant's name, shape, habits or look.
- 2 human names with real character that suit how this plant looks or behaves.
- 2 inspired by these themes: ${themes.join(', ')}.
- 2 delightfully silly.

Rules:
- One to three words each, 18 characters at most.
- Every name must start with a different letter.
- Never use these, and avoid anything close to them: ${[...avoid.slice(0, 40), ...OVERUSED].join(', ')}.
- Each name must be different in style from the others, with no repeated patterns.
- Do not use the plant's own common name on its own.

Example for a cactus, only to show the tone (do not reuse these): "Prickles McGee", "Sir Pokesalot", "Ouch Ouch Oscar".

Return only JSON: {"names": ["...", "..."]}`;

  return raceModels(async (model, cancel, startedAt) => {
    const { text: answer } = await callGemini(model, [{ text }], system, startedAt, cancel, { temperature: 1.0, maxOutputTokens: 4096 });
    let names;
    try {
      names = cleanNames(parseJson(answer), avoid);
    } catch (err) {
      throw new UpstreamError('failed', 200, `Name ideas could not be read: ${err.message}`);
    }
    if (names.length < 4) throw new UpstreamError('failed', 200, `Only ${names.length} usable names came back`);
    return names;
  });
}

export async function listUsableModels() {
  const r = await fetch(`${BASE_URL}/v1beta/models?pageSize=200`, { headers: { 'x-goog-api-key': API_KEY } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const d = await r.json();
  return (d.models ?? [])
    .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
    .map((m) => String(m.name).replace(/^models\//, ''))
    .filter((id) => /flash|pro/.test(id));
}

/** A plain green PNG, so the self-test can exercise the photo path without needing a real photo. */
function tinyPng(size = 96) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: size }, () => [46, 125, 50]).flat())]);
  const raw = Buffer.concat(Array.from({ length: size }, () => row));
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]).toString('base64');
}

/**
 * Times a photo request on every usable Flash model at the same moment, so you can see which
 * models answer quickly right now and which hang or are overloaded.
 */
export async function benchmarkModels() {
  if (!API_KEY) return { ok: false, problem: 'GEMINI_API_KEY is not set on the server.' };
  let ids = [];
  try {
    ids = await listUsableModels();
  } catch (err) {
    return { ok: false, problem: `Could not list models: ${err.message}` };
  }
  const skip = /(tts|image|live|embed|omni|customtools|robotics|computer|native|aqa)/i;
  const models = [...new Set(ids.filter((id) => /flash/.test(id) && !skip.test(id)))].slice(0, 12);
  const parts = buildParts(tinyPng(), 'image/png', null, null);
  const system = SYSTEM + OUTPUT_SPEC;
  const LIMIT_MS = Number(process.env.GEMINI_BENCH_LIMIT_MS ?? 42_000);

  const results = await Promise.all(
    models.map(async (model) => {
      const t0 = Date.now();
      const startedAt = Date.now() - (DEADLINE_MS - LIMIT_MS); // leaves each model LIMIT_MS to answer
      try {
        const { text } = await callGemini(model, parts, system, startedAt);
        let usable = true;
        try {
          normalize(parseJson(text));
        } catch {
          usable = false;
        }
        return { model, result: usable ? 'answered' : 'answered, but the reply was unusable', seconds: Math.round((Date.now() - t0) / 100) / 10 };
      } catch (err) {
        const silent = /too long|too slow/.test(String(err.detail ?? err.message));
        return {
          model,
          result: silent ? 'no answer' : err instanceof UpstreamError ? err.kind : 'failed',
          seconds: Math.round((Date.now() - t0) / 100) / 10,
          detail: silent ? `no answer within ${Math.round(LIMIT_MS / 1000)} seconds` : String(err.detail ?? err.message).slice(0, 120),
        };
      }
    }),
  );
  results.sort((a, b) => Number(b.result === 'answered') - Number(a.result === 'answered') || a.seconds - b.seconds);
  return {
    ok: results.some((r) => r.result === 'answered'),
    note: 'Each model was asked the same photo question at the same moment. Fastest answers first.',
    mainModel: MODEL,
    results,
  };
}

/**
 * Asks Gemini a trivial question so a problem with the key, model or quota is easy to see.
 * With withImage, it runs the real photo pipeline on a test image and reports how long it took.
 */
export async function selfTest({ withImage = false } = {}) {
  const base = { model: MODEL, hasKey: Boolean(API_KEY) };
  if (!API_KEY) return { ok: false, ...base, problem: 'GEMINI_API_KEY is not set on the server.' };
  const started = Date.now();
  const secs = () => Math.round((Date.now() - started) / 100) / 10;
  try {
    if (withImage) {
      const analysis = await identify(tinyPng(), 'image/png', null, null);
      return {
        ok: true,
        ...base,
        test: 'photo',
        seconds: secs(),
        answered: analysis.isPlant ? 'a plant' : 'no plant (expected: the test image is a green square)',
        modelUsed: lastRun.model,
        thinkingSetting: lastRun.variant,
        finishReason: lastRun.finishReason,
        tokens: lastRun.usage,
      };
    }
    const { text } = await callGemini(MODEL, [{ text: 'Reply with the single word: ok' }], 'You are a connection test.');
    return { ok: true, ...base, test: 'text', seconds: secs(), reply: text.slice(0, 40), thinkingSetting: lastRun.variant };
  } catch (err) {
    const out = { ok: false, ...base, seconds: secs(), problem: err instanceof UpstreamError ? err.kind : 'failed', detail: String(err.message).slice(0, 400) };
    // The list of usable models makes the next step obvious, so always include it on a failure.
    try {
      out.modelsYourKeyCanUse = await listUsableModels();
    } catch {
      // The list is a convenience; the main problem is already reported.
    }
    return out;
  }
}
