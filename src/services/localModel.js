/**
 * A small language model that runs on the student's own device (WebLLM +
 * WebGPU). It is free, needs no account or key, and nothing typed into it
 * leaves the browser. The weights are downloaded once from Hugging Face and
 * cached by the browser.
 */
// `f32` is the build for GPUs without 16-bit float shaders (many older
// laptops); Gemma 3 has no such build, so it is hidden there.
export const MODELS = [
  { id: 'gemma3-1b-it-q4f16_1-MLC', name: 'Gemma 3 1B', memoryMB: 710, f32: null },
  { id: 'Qwen3-0.6B-q4f16_1-MLC', name: 'Qwen 3 0.6B', memoryMB: 1400, f32: { id: 'Qwen3-0.6B-q4f32_1-MLC', memoryMB: 1925 } },
  { id: 'Qwen3-1.7B-q4f16_1-MLC', name: 'Qwen 3 1.7B', memoryMB: 2040, f32: { id: 'Qwen3-1.7B-q4f32_1-MLC', memoryMB: 2635 } },
];

let f16Promise = null;
/** Whether this GPU runs 16-bit float shaders; false when there is no GPU. */
export function supportsF16() {
  f16Promise ??= (async () => {
    try {
      const adapter = await navigator.gpu?.requestAdapter();
      return Boolean(adapter?.features.has('shader-f16'));
    } catch {
      return false;
    }
  })();
  return f16Promise;
}

/** The models this device can run, with the right build and memory figure. */
export function modelsFor(f16) {
  if (f16) return MODELS;
  // Smallest first: a GPU without f16 is usually an older one with little memory.
  return MODELS.filter((model) => model.f32)
    .map((model) => ({ ...model, memoryMB: model.f32.memoryMB }));
}

async function buildId(modelId) {
  const model = MODELS.find((item) => item.id === modelId);
  if (!model || (await supportsF16())) return modelId;
  if (!model.f32) throw new Error('model-needs-f16');
  return model.f32.id;
}

// Gemini works on every device; the on-device models are an opt-in.
export const DEFAULT_MODEL = 'gemini';
const CLOUD_CHOICES = ['gemini', 'custom'];
const MODEL_KEY = 'scribe.model';

export function readModelChoice() {
  try {
    const saved = localStorage.getItem(MODEL_KEY);
    return CLOUD_CHOICES.includes(saved) || MODELS.some((model) => model.id === saved) ? saved : DEFAULT_MODEL;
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

// A 2k window instead of the model's 4k halves the memory reserved for it, so
// the small models fit next to the browser on 2 GB graphics cards.
const CHAT_OPTIONS = { context_window_size: 2048 };

let enginePromise = null;
let loadedModel = null;
let worker = null;

/** Load (or switch to) a model. `onProgress` gets 0–1. */
export async function loadModel(choice, onProgress = () => {}) {
  const modelId = await buildId(choice);
  const { CreateWebWorkerMLCEngine } = await import('@mlc-ai/web-llm');
  const report = (info) => onProgress(info.progress ?? 0);
  if (!enginePromise) {
    worker = new Worker(new URL('./llmWorker.js', import.meta.url), { type: 'module' });
    enginePromise = CreateWebWorkerMLCEngine(worker, modelId, { initProgressCallback: report }, CHAT_OPTIONS);
    enginePromise.catch(resetEngine);
    loadedModel = modelId;
  }
  const engine = await enginePromise;
  if (loadedModel !== modelId) {
    engine.setInitProgressCallback(report);
    try {
      await engine.reload(modelId, CHAT_OPTIONS);
    } catch (error) {
      resetEngine();
      throw error;
    }
    loadedModel = modelId;
  }
  return engine;
}

/** Qwen 3 thinks out loud by default; the student only wants the answer. */
export function stripThinking(text) {
  return text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
}

// Notes are plain text: markdown bold would show as literal asterisks.
const clean = (text) => stripThinking(text).replace(/\*\*/g, '');

/** Forget a crashed engine (e.g. the GPU ran out of memory) so the next call starts fresh. */
function resetEngine() {
  // Ending the worker frees its GPU memory even when the engine itself is broken.
  worker?.terminate();
  worker = null;
  enginePromise = null;
  loadedModel = null;
}

/** Stream an answer. `onText` gets the whole answer so far. */
export async function complete(modelId, messages, options = {}) {
  try {
    return await stream(modelId, messages, options);
  } catch (error) {
    if (!options.signal?.aborted) resetEngine();
    throw error;
  }
}

async function stream(modelId, messages, { onText = () => {}, maxTokens = 500, signal } = {}) {
  const engine = await loadModel(modelId);
  const abort = () => {
    void engine.interruptGenerate().catch((error) => console.error('Prekinitev modela ni uspela:', error));
  };
  signal?.addEventListener('abort', abort, { once: true });
  try {
    if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
    const response = await engine.chat.completions.create({
      messages,
      stream: true,
      max_tokens: maxTokens,
      temperature: 0.4,
      // Small models fall into loops; this keeps them from repeating a phrase.
      repetition_penalty: 1.15,
      frequency_penalty: 0.4,
      ...(modelId.startsWith('Qwen3') ? { extra_body: { enable_thinking: false } } : {}),
    });
    let text = '';
    for await (const chunk of response) {
      if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
      text += chunk.choices[0]?.delta?.content || '';
      onText(clean(text));
    }
    if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
    return clean(text).trim();
  } finally {
    signal?.removeEventListener('abort', abort);
  }
}

/** Split long text on paragraph boundaries so each piece (plus the answer) fits the 2k context. */
export function chunkText(text, size = 2500) {
  if (!text || size < 1) return [];
  const chunks = [];
  for (let start = 0; start < text.length;) {
    const limit = Math.min(start + size, text.length);
    const boundary = limit < text.length ? text.lastIndexOf('\n\n', limit - 2) : -1;
    let end = boundary >= start ? boundary + 2 : limit;
    if (end < text.length
      && end > start
      && text.charCodeAt(end - 1) >= 0xD800
      && text.charCodeAt(end - 1) <= 0xDBFF
      && text.charCodeAt(end) >= 0xDC00
      && text.charCodeAt(end) <= 0xDFFF) {
      end += end - start === 1 ? 1 : -1;
    }
    chunks.push(text.slice(start, end));
    start = end;
  }
  return chunks;
}
