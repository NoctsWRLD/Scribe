import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Select from './Select';
import { hasWebGPU, loadModel, modelsFor, readModelChoice, saveModelChoice, supportsF16 } from '../services/localModel';
import { partLimits, readKeyConfig } from '../services/aiProviders';
import { useI18n } from '../i18n';

const isCloud = (choice) => choice === 'gemini' || choice === 'custom';

/** Which AI to use (Gemini, the student's own key, or a model on the device), and whether it is ready. */
// eslint-disable-next-line react-refresh/only-export-components
export function useLocalModel() {
  const [choice, setChoice] = useState(readModelChoice);
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [f16, setF16] = useState(null);
  const [keyConfig] = useState(readKeyConfig);
  const gpu = hasWebGPU();

  useEffect(() => {
    if (!gpu) return;
    supportsF16().then(setF16);
  }, [gpu]);

  // Until the GPU check returns, offer no on-device model that might not run.
  const localModels = f16 === null ? [] : modelsFor(f16);
  const available = ['gemini', ...(keyConfig ? ['custom'] : []), ...localModels.map((model) => model.id)];
  // A saved choice that is not available here falls back to Gemini.
  const activeId = available.includes(choice) ? choice : 'gemini';

  function choose(id) {
    saveModelChoice(id);
    setChoice(id);
    setStatus('idle');
  }

  /** Make sure the chosen AI can answer: download an on-device model; the cloud is always ready. */
  async function ensure() {
    if (isCloud(activeId)) return;
    setStatus('loading');
    try {
      await loadModel(activeId, setProgress);
      setStatus('ready');
    } catch (error) {
      console.error('Model se ni naložil:', error);
      setStatus('error');
      throw error;
    }
  }

  // Where the answers come from, in a few words: shown under the assistant's name.
  const kind = activeId === 'gemini' ? 'gemini' : activeId === 'custom' ? 'custom' : 'device';
  const label = kind === 'gemini' ? 'Gemini'
    : kind === 'custom' ? keyConfig?.model
      : localModels.find((model) => model.id === activeId)?.name;

  return {
    modelId: activeId,
    kind,
    label,
    localModels,
    keyConfig,
    choose,
    status,
    progress,
    ensure,
    ready: true,
    ...partLimits(activeId),
  };
}

export default function ModelPicker({ model, id = 'model-picker' }) {
  const { t, localeTag } = useI18n();
  const local = model.localModels.find((item) => item.id === model.modelId);
  const gb = (mb) => (mb / 1000).toLocaleString(localeTag, { maximumFractionDigits: 1 });
  let host = '';
  try { host = model.keyConfig ? new URL(model.keyConfig.baseUrl).host : ''; } catch { /* shown without host */ }

  return (
    <div className="grid gap-2">
      <label className="field-label" htmlFor={id}>{t('Model AI')}</label>
      <Select
        id={id}
        value={model.modelId}
        onChange={(event) => model.choose(event.target.value)}
        disabled={model.status === 'loading'}
        className="field"
      >
        <option value="gemini">{t('Gemini (v oblaku, brezplačno)')}</option>
        {model.keyConfig && <option value="custom">{t('Moj API ključ · {model}', { model: model.keyConfig.model })}</option>}
        {model.localModels.map((item) => (
          <option key={item.id} value={item.id}>{t('Na napravi: {name} · {size} GB', { name: item.name, size: gb(item.memoryMB) })}</option>
        ))}
      </Select>
      {model.modelId === 'gemini' ? (
        <p className="text-small text-rp-muted">
          {t('Besedilo se pošlje Googlu (Gemini). Na brezplačni ravni ga Google lahko uporabi za izboljšavo svojih storitev, zato ne vpisuj osebnih podatkov.')}{' '}
          <Link to="/settings#ai" className="text-rp-accent hover:underline">{t('Uporabi svoj API ključ')}</Link>
        </p>
      ) : model.modelId === 'custom' ? (
        <p className="text-small text-rp-muted">
          {t('Besedilo se pošlje ponudniku tvojega ključa ({host}). Ključ je shranjen samo v tem brskalniku.', { host })}
        </p>
      ) : model.status === 'loading' ? (
        <div role="status" aria-live="polite">
          <progress className="h-1 w-full accent-rp-mark" value={model.progress} max={1} />
          <p className="mt-1 text-small text-rp-muted">
            {t('Nalagam model … {percent} %', { percent: Math.round(model.progress * 100) })}
          </p>
        </div>
      ) : model.status === 'error' ? (
        <p className="text-small text-rp-danger" role="alert">{t('Modela ni bilo mogoče naložiti, verjetno je zmanjkalo pomnilnika grafične kartice. Osveži stran in izberi manjši model.')}</p>
      ) : (
        <p className="text-small text-rp-muted">
          {model.status === 'ready'
            ? t('Model teče na tvoji napravi. Nič ne zapusti brskalnika.')
            : t('Brezplačno in zasebno: model teče na tvoji napravi. Ob prvi uporabi se prenese (potrebuje približno {size} MB pomnilnika).', { size: local?.memoryMB ?? '…' })}
        </p>
      )}
    </div>
  );
}
