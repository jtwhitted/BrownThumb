// Brown Thumb backend: receives one plant photo and asks Claude to identify and assess it.
// The Anthropic API key lives here, never in the mobile app.
import http from 'node:http';
import Anthropic from '@anthropic-ai/sdk';

const PORT = Number(process.env.PORT ?? 8787);
const MODEL = process.env.CLAUDE_MODEL ?? 'claude-sonnet-5-5';
const APP_TOKEN = process.env.APP_TOKEN ?? '';
const MAX_BODY_BYTES = 8 * 1024 * 1024;

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

const SYSTEM = `You are the plant expert inside "Brown Thumb", an app for people who are bad at gardening.
Look at the photograph and report with the report_plant tool.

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

const REPORT_TOOL = {
  name: 'report_plant',
  description: 'Report the identification and health assessment for the photographed plant.',
  input_schema: {
    type: 'object',
    properties: {
      isPlant: { type: 'boolean' },
      message: { type: 'string', description: 'Only when isPlant is false: a kind, short explanation.' },
      plant: {
        type: 'object',
        properties: {
          commonName: { type: 'string' },
          scientificName: { type: 'string' },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
          difficulty: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
          indoor: { type: 'boolean' },
          petToxic: { type: 'boolean', description: 'Toxic to cats or dogs.' },
          light: { type: 'string', description: 'Short, e.g. "Bright, indirect light".' },
          water: { type: 'string', description: 'Short, e.g. "When the top 2 inches are dry".' },
          humidity: { type: 'string' },
          matureSize: { type: 'string' },
        },
        required: ['commonName', 'scientificName', 'confidence', 'difficulty', 'indoor', 'petToxic', 'light', 'water', 'humidity', 'matureSize'],
      },
      health: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['healthy', 'needs_attention', 'unhealthy'] },
          headline: { type: 'string', description: 'One reassuring sentence, e.g. "Your plant is a little stressed, but it is easily mended."' },
          summary: { type: 'string', description: '1-3 sentences.' },
          observations: {
            type: 'array',
            description: 'What is visibly wrong (or notably right). Max 4.',
            items: {
              type: 'object',
              properties: { title: { type: 'string' }, detail: { type: 'string' } },
              required: ['title', 'detail'],
            },
          },
          plan: {
            type: 'array',
            description: 'Ordered care steps. Max 8.',
            items: {
              type: 'object',
              properties: {
                when: { type: 'string', enum: ['today', 'this_week', 'ongoing'] },
                title: { type: 'string', description: 'Imperative, 2-6 words.' },
                detail: { type: 'string', description: 'One or two sentences with exact how-to.' },
              },
              required: ['when', 'title', 'detail'],
            },
          },
          avoid: { type: 'array', items: { type: 'string' } },
        },
        required: ['status', 'headline', 'summary', 'observations', 'plan', 'avoid'],
      },
    },
    required: ['isPlant'],
  },
};

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function identify(imageBase64, mediaType) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 3000,
    system: SYSTEM,
    tools: [REPORT_TOOL],
    tool_choice: { type: 'tool', name: 'report_plant' },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: imageBase64 } },
          { type: 'text', text: 'Identify this plant and assess its health.' },
        ],
      },
    ],
  });
  const block = response.content.find((b) => b.type === 'tool_use');
  if (!block) throw new Error('Model returned no report.');
  return block.input;
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true });
    if (req.method !== 'POST' || req.url !== '/identify') return send(res, 404, { error: 'not found' });

    if (APP_TOKEN && req.headers.authorization !== `Bearer ${APP_TOKEN}`) {
      return send(res, 401, { error: 'unauthorized' });
    }

    const raw = await readBody(req);
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return send(res, 400, { error: 'invalid json' });
    }
    const { image, mediaType = 'image/jpeg' } = parsed ?? {};
    if (typeof image !== 'string' || image.length < 100 || !ALLOWED_TYPES.has(mediaType)) {
      return send(res, 400, { error: 'image (base64) and a supported mediaType are required' });
    }

    const analysis = await identify(image, mediaType);
    return send(res, 200, analysis);
  } catch (err) {
    console.error(err);
    const status = err?.status === 413 ? 413 : 502;
    return send(res, status, { error: 'identification failed' });
  }
});

server.listen(PORT, () => console.log(`Brown Thumb server listening on :${PORT} (model ${MODEL})`));
