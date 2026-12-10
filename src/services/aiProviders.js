/**
 * Where an AI answer comes from. A choice is one string:
 *   'gemini'  Gemini through Firebase AI Logic (free tier, runs in Google's cloud)
 *   'custom'  the student's own OpenAI-compatible API key, stored only in this browser
 *   any MODELS id  a small model on the device (see localModel.js)
 */
import { complete as completeLocal } from './localModel';

// Lite Flash: the free tier this project is actually allowed to use (3.8 Flash returns 429/500).
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const KEY_STORAGE = 'scribe.aiKey';

/** Services that speak the OpenAI chat API; the student picks one or types a URL. */
export const KEY_PRESETS = [
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
  { id: 'gemini', name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  { id: 'openrouter', name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'groq', name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1' },
  { id: 'mistral', name: 'Mistral', baseUrl: 'https://api.mistral.ai/v1' },
];

/** A key may only be sent over https (or to a model on this computer). */
export function validBaseUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname));
  } catch {
    return false;
  }
}

export function readKeyConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY_STORAGE) || 'null');
    if (saved && validBaseUrl(saved.baseUrl) && saved.model && saved.apiKey) return saved;
  } catch {
    // A blocked or broken storage simply means no key.
  }
  return null;
}

export function saveKeyConfig(config) {
  if (config) localStorage.setItem(KEY_STORAGE, JSON.stringify(config));
  else localStorage.removeItem(KEY_STORAGE);
}

async function completeGemini(messages, maxTokens, signal) {
  const [{ app, ensureAppCheck }, { getAI, getGenerativeModel, GoogleAIBackend, ThinkingLevel }] = await Promise.all([
    import('../firebase'),
    import('firebase/ai'),
  ]);
  await ensureAppCheck();
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [
        { text: m.content },
        ...(m.image ? [{ inlineData: { mimeType: m.image.slice(5, m.image.indexOf(';')), data: m.image.slice(m.image.indexOf(',') + 1) } }] : []),
      ],
    }));
  const model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
    model: GEMINI_MODEL,
    ...(system ? { systemInstruction: system } : {}),
    generationConfig: { maxOutputTokens: maxTokens, temperature: 0.4, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
  });
  const result = await model.generateContent({ contents }, { signal });
  return result.response.text();
}

async function completeWithKey(messages, signal) {
  const config = readKeyConfig();
  if (!config) throw new Error('no-key');
  const response = await fetch(`${config.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
    signal,
    // No max_tokens/temperature: newer models reject them, and every service has sane defaults.
    body: JSON.stringify({
      model: config.model,
      messages: messages.map(({ role, content, image }) => ({
        role,
        content: image ? [{ type: 'text', text: content }, { type: 'image_url', image_url: { url: image } }] : content,
      })),
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${response.status}: ${data?.error?.message || response.statusText}`);
  return data?.choices?.[0]?.message?.content || '';
}

/** Photos need a cloud model; the small on-device models read text only. */
export function visionChoice(choice) {
  return choice === 'custom' ? 'custom' : 'gemini';
}

/** One answer from whichever source is chosen. A message may carry `image`, a data URL. `onText` gets the text so far. */
export async function ask(choice, messages, { onText = () => {}, maxTokens, signal } = {}) {
  if (choice === 'gemini' || choice === 'custom') {
    const text = (choice === 'gemini'
      ? await completeGemini(messages, maxTokens ?? 4096, signal)
      : await completeWithKey(messages, signal))
      .replace(/\*\*|`/g, '')
      .trim();
    onText(text);
    return text;
  }
  return completeLocal(choice, messages.map(({ role, content }) => ({ role, content })), {
    onText,
    ...(maxTokens ? { maxTokens } : {}),
    signal,
  });
}

/** How much text one request may carry: the cloud reads whole chapters, the device small pieces. */
export function partLimits(choice) {
  return choice === 'gemini' || choice === 'custom'
    ? { partSize: 30000, maxParts: 4, noteContext: 30000 }
    : { partSize: 2500, maxParts: 24, noteContext: 2500 };
}

/** What went wrong, as a translatable sentence plus its parameters. */
export function aiError(choice, error) {
  if (choice === 'gemini') return ['Gemini trenutno ne odgovarja (dnevna omejitev ali napaka). Poskusi čez nekaj minut ali uporabi svoj API ključ.', {}];
  if (choice === 'custom') return ['Ponudnik tvojega ključa je zavrnil zahtevo: {detail}', { detail: String(error?.message || error).slice(0, 160) }];
  return ['Model na napravi ni mogel odgovoriti, verjetno je zmanjkalo pomnilnika grafične kartice. Izberi Gemini ali osveži stran.', {}];
}
