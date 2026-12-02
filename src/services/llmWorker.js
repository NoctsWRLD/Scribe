import { WebWorkerMLCEngineHandler } from '@mlc-ai/web-llm';

// The model runs in this worker so a long answer never freezes the page.
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (message) => handler.onmessage(message);
