import { useState } from 'react';
import Select from './Select';
import { MODELS, hasWebGPU, loadModel, readModelChoice, saveModelChoice } from '../services/localModel';
import { useI18n } from '../i18n';

/** Which local model to use, and whether it is downloaded yet. */
// eslint-disable-next-line react-refresh/only-export-components
export function useLocalModel() {
  const [modelId, setModelId] = useState(readModelChoice);
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState(0);

  function choose(id) {
    saveModelChoice(id);
    setModelId(id);
    setStatus('idle');
  }

  /** Download and start the model; resolves once it can answer. */
  async function ensure() {
    setStatus('loading');
    try {
      await loadModel(modelId, setProgress);
      setStatus('ready');
    } catch (error) {
      console.error('Model se ni naložil:', error);
      setStatus('error');
      throw error;
    }
  }

  return { modelId, choose, status, progress, ensure, supported: hasWebGPU() };
}

export default function ModelPicker({ model, id = 'model-picker' }) {
  const { t } = useI18n();
  const current = MODELS.find((item) => item.id === model.modelId) || MODELS[0];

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
        disabled={model.status === 'loading'}
        className="field"
      >
        {MODELS.map((item) => (
          <option key={item.id} value={item.id}>{item.name}</option>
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
        <p className="text-small text-rp-danger" role="alert">{t('Modela ni bilo mogoče naložiti. Preveri povezavo ali izberi manjši model.')}</p>
      ) : (
        <p className="text-small text-rp-muted">
          {model.status === 'ready'
            ? t('Model teče na tvoji napravi. Nič ne zapusti brskalnika.')
            : t('Brezplačno in zasebno: model teče na tvoji napravi. Ob prvi uporabi se prenese (potrebuje približno {size} MB pomnilnika).', { size: current.memoryMB })}
        </p>
      )}
    </div>
  );
}
