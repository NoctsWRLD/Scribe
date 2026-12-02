/**
 * A small language model that runs on the student's own device (WebLLM +
 * WebGPU). It is free, needs no account or key, and nothing typed into it
 * leaves the browser. The weights are downloaded once from Hugging Face and
 * cached by the browser.
 */
export const MODELS = [
  { id: 'gemma3-1b-it-q4f16_1-MLC', name: 'Gemma 3 1B', memoryMB: 710 },
  { id: 'Qwen3-0.6B-q4f16_1-MLC', name: 'Qwen 3 0.6B', memoryMB: 1400 },
  { id: 'Qwen3-1.7B-q4f16_1-MLC', name: 'Qwen 3 1.7B', memoryMB: 2040 },
];

export const DEFAULT_MODEL = MODELS[0].id;
const MODEL_KEY = 'scribe.model';

export function readModelChoice() {
  try {
    const saved = localStorage.getItem(MODEL_KEY);
    return MODELS.some((model) => model.id === saved) ? saved : DEFAULT_MODEL;
  } catch {
    return DEFAULT_MODEL;
  }
}

export function saveModelChoice(id) {
  try {
    localStorage.setItem(MODEL_KEY, id);
  } catch {
    // The choice still applies for this session.
  }
}

export function hasWebGPU() {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

let enginePromise = null;
let loadedModel = null;

/** Load (or switch to) a model. `onProgress` gets 0–1. */
export async function loadModel(modelId, onProgress = () => {}) {
  const { CreateWebWorkerMLCEngine } = await import('@mlc-ai/web-llm');
  const report = (info) => onProgress(info.progress ?? 0);
  if (!enginePromise) {
    const worker = new Worker(new URL('./llmWorker.js', import.meta.url), { type: 'module' });
    enginePromise = CreateWebWorkerMLCEngine(worker, modelId, { initProgressCallback: report });
    enginePromise.catch(() => { enginePromise = null; });
    loadedModel = modelId;
  }
  const engine = await enginePromise;
  if (loadedModel !== modelId) {
    engine.setInitProgressCallback(report);
    await engine.reload(modelId);
    loadedModel = modelId;
  }
  return engine;
}

/** Qwen 3 thinks out loud by default; the student only wants the answer. */
export function stripThinking(text) {
  return text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
}

/** Stream an answer. `onText` gets the whole answer so far. */
export async function complete(modelId, messages, { onText = () => {}, maxTokens = 700 } = {}) {
  const engine = await loadModel(modelId);
  const stream = await engine.chat.completions.create({
    messages,
    stream: true,
    max_tokens: maxTokens,
    temperature: 0.4,
    ...(modelId.startsWith('Qwen3') ? { extra_body: { enable_thinking: false } } : {}),
  });
  let text = '';
  for await (const chunk of stream) {
    text += chunk.choices[0]?.delta?.content || '';
    onText(stripThinking(text));
  }
  return stripThinking(text).trim();
}

/** Split long text on paragraph boundaries so each piece fits the model's 4k context. */
export function chunkText(text, size = 4000) {
  const chunks = [];
  let current = '';
  for (const paragraph of text.split(/\n{2,}/)) {
    if (current && current.length + paragraph.length > size) {
      chunks.push(current);
      current = '';
    }
    // A single huge paragraph is cut hard.
    for (let start = 0; start < paragraph.length; start += size) {
      const piece = paragraph.slice(start, start + size);
      if (current.length + piece.length > size) {
        chunks.push(current);
        current = '';
      }
      current += (current ? '\n\n' : '') + piece;
    }
  }
  if (current.trim()) chunks.push(current);
  return chunks;
}
