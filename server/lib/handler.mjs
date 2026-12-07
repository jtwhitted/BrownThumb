// The request logic shared by every way of running the server: checks the request, runs the
// analysis, and turns problems into a status code and JSON body.
import { UpstreamError, cleanHistory, config, identify, suggestNames } from './analyze.mjs';

const APP_TOKEN = process.env.APP_TOKEN ?? '';
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** The plant the owner says this is, trimmed to safe lengths, or null. */
function cleanAssume(raw) {
  const commonName = typeof raw?.commonName === 'string' ? raw.commonName.trim().slice(0, 80) : '';
  const scientificName = typeof raw?.scientificName === 'string' ? raw.scientificName.trim().slice(0, 120) : '';
  return commonName && scientificName ? { commonName, scientificName } : null;
}

/**
 * @param {{ authorization?: string, body: unknown }} req  body is already-parsed JSON
 * @returns {Promise<{ status: number, json: object }>}
 */
export async function handleIdentify({ authorization, body }) {
  if (APP_TOKEN && authorization !== `Bearer ${APP_TOKEN}`) {
    return { status: 401, json: { error: 'unauthorized' } };
  }
  const { image, mediaType = 'image/jpeg', history, assumePlant } = (body && typeof body === 'object' ? body : {});
  if (typeof image !== 'string' || image.length < 100 || !ALLOWED_TYPES.has(mediaType)) {
    return { status: 400, json: { error: 'image (base64) and a supported mediaType are required' } };
  }
  try {
    const assume = cleanAssume(assumePlant);
    return { status: 200, json: await identify(image, mediaType, cleanHistory(history), assume) };
  } catch (err) {
    if (err instanceof UpstreamError) {
      console.error(`Gemini problem: ${err.message}`);
      if (err.kind === 'model') console.error(`Model "${config.model}" was not found. Set GEMINI_MODEL to a model ID your key can use.`);
      if (err.kind === 'key') console.error('Gemini rejected the API key, or none is set. Check GEMINI_API_KEY.');
      return { status: err.kind === 'quota' ? 429 : 502, json: { error: 'identification failed', code: err.kind, detail: err.detail } };
    }
    console.error(err);
    return { status: 502, json: { error: 'identification failed', code: 'failed', detail: String(err?.message ?? err).slice(0, 200) } };
  }
}

/** Fresh name ideas for a plant. body: { commonName, scientificName?, avoid?: string[] } */
export async function handleNames({ authorization, body }) {
  if (APP_TOKEN && authorization !== `Bearer ${APP_TOKEN}`) {
    return { status: 401, json: { error: 'unauthorized' } };
  }
  const b = body && typeof body === 'object' ? body : {};
  const commonName = typeof b.commonName === 'string' ? b.commonName.trim().slice(0, 80) : '';
  if (!commonName) return { status: 400, json: { error: 'commonName is required' } };
  const scientificName = typeof b.scientificName === 'string' ? b.scientificName.trim().slice(0, 120) : '';
  const avoid = (Array.isArray(b.avoid) ? b.avoid : []).filter((n) => typeof n === 'string').map((n) => n.trim().slice(0, 30)).filter(Boolean).slice(0, 60);
  try {
    return { status: 200, json: { names: await suggestNames({ commonName, scientificName, avoid }) } };
  } catch (err) {
    console.error(`Name ideas failed: ${err.message}`);
    const quota = err instanceof UpstreamError && err.kind === 'quota';
    return { status: quota ? 429 : 502, json: { error: 'name ideas failed', code: err.kind ?? 'failed', detail: String(err.detail ?? err.message).slice(0, 200) } };
  }
}
