import { useEffect, useState } from 'react';
import Select from './Select';
import { hasWebGPU, loadModel, modelsFor, readModelChoice, saveModelChoice, supportsF16 } from '../services/localModel';
import { useI18n } from '../i18n';

/** Which local model to use, and whether it is downloaded yet. */
// eslint-disable-next-line react-refresh/only-export-components
export function useLocalModel() {
  const [modelId, setModelId] = useState(readModelChoice);
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [f16, setF16] = useState(null);
  const supported = hasWebGPU();

  useEffect(() => {
    if (!supported) return;
    supportsF16().then(setF16);
  }, [supported]);

  // Until the GPU check returns, offer nothing that might not run.
  const models = f16 === null ? [] : modelsFor(f16);
  // A saved choice this device cannot run falls back to the first one it can.
  const activeId = models.some((model) => model.id === modelId) ? modelId : models[0]?.id;

  function choose(id) {
    saveModelChoice(id);
    setModelId(id);
    setStatus('idle');
  }

  /** Download and start the model; resolves once it can answer. */
  async function ensure() {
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

  return { modelId: activeId, models, choose, status, progress, ensure, supported, ready: Boolean(activeId) };
}

export default function ModelPicker({ model, id = 'model-picker' }) {
  const { t, localeTag } = useI18n();
  const current = model.models.find((item) => item.id === model.modelId);

  if (!model.supported) {
    return (
      <p className="note text-small" data-tone="warn">
        {t('Ta brskalnik ne podpira WebGPU, zato AI ne more teči na tej napravi. Uporabi novejši Chrome ali Edge.')}
      </p>
    );
  }

  return (
    <div className="grid gap-2">
      <label className="field-label" htmlFor={id}>{t('Model AI')}</label>
      <Select
        id={id}
        value={model.modelId}
        onChange={(event) => model.choose(event.target.value)}
        disabled={model.status === 'loading' || !model.ready}
        className="field"
      >
        {model.models.map((item) => (
          <option key={item.id} value={item.id}>{`${item.name} · ${(item.memoryMB / 1000).toLocaleString(localeTag, { maximumFractionDigits: 1 })} GB`}</option>
        ))}
      </Select>
      {model.status === 'loading' ? (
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
            : t('Brezplačno in zasebno: model teče na tvoji napravi. Ob prvi uporabi se prenese (potrebuje približno {size} MB pomnilnika).', { size: current?.memoryMB ?? '…' })}
        </p>
      )}
    </div>
  );
}
