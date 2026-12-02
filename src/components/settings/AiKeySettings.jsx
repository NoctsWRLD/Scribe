import { useState } from 'react';
import Select from '../Select';
import { AuthField } from '../AuthShell';
import { KEY_PRESETS, readKeyConfig, saveKeyConfig, validBaseUrl } from '../../services/aiProviders';
import { useI18n } from '../../i18n';

/**
 * The student's own API key for any OpenAI-compatible service. It stays in
 * this browser (localStorage) and is sent only to the service it belongs to.
 */
export default function AiKeySettings() {
  const { t } = useI18n();
  const saved = readKeyConfig();
  const [baseUrl, setBaseUrl] = useState(saved?.baseUrl || KEY_PRESETS[0].baseUrl);
  const [model, setModel] = useState(saved?.model || '');
  const [apiKey, setApiKey] = useState(saved?.apiKey || '');
  const [note, setNote] = useState(null);
  const preset = KEY_PRESETS.find((item) => item.baseUrl === baseUrl)?.id || 'custom';

  function handleSave(event) {
    event.preventDefault();
    if (!validBaseUrl(baseUrl.trim())) {
      setNote({ tone: 'bad', text: t('Naslov se mora začeti s https://.') });
      return;
    }
    try {
      saveKeyConfig({ baseUrl: baseUrl.trim(), model: model.trim(), apiKey: apiKey.trim() });
      setNote({ tone: 'good', text: t('Ključ je shranjen v tem brskalniku. V Zapiskih in Asistentu izberi »Moj API ključ«.') });
    } catch {
      setNote({ tone: 'bad', text: t('Ključa ni bilo mogoče shraniti. Ta brskalnik ne dovoli shranjevanja.') });
    }
  }

  function handleRemove() {
    saveKeyConfig(null);
    setApiKey('');
    setNote({ tone: 'good', text: t('Ključ je odstranjen.') });
  }

  return (
    <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="field-label" htmlFor="ai-provider">{t('Ponudnik')}</label>
        <Select
          id="ai-provider"
          value={preset}
          onChange={(event) => {
            const next = KEY_PRESETS.find((item) => item.id === event.target.value);
            setBaseUrl(next ? next.baseUrl : 'https://');
          }}
          className="field"
        >
          {KEY_PRESETS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          <option value="custom">{t('Drug (združljiv z OpenAI)')}</option>
        </Select>
      </div>
      <div>
        <label className="field-label" htmlFor="ai-model">{t('Model')}</label>
        <input id="ai-model" required value={model} onChange={(event) => setModel(event.target.value)} placeholder="gpt-4o-mini" className="field mono" autoComplete="off" />
      </div>
      <div className="sm:col-span-2">
        <label className="field-label" htmlFor="ai-url">{t('Naslov API')}</label>
        <input id="ai-url" type="url" required value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} className="field mono" autoComplete="off" />
      </div>
      <div className="sm:col-span-2">
        <AuthField
          label={t('API ključ')}
          id="ai-key"
          type="password"
          required
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
          autoComplete="off"
          hint={t('Ključ ostane samo v tem brskalniku, dokler se ne odjaviš, in se pošlje le ponudniku zgoraj. Porabo plačuješ pri ponudniku.')}
        />
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button type="submit" className="btn btn-primary">{t('Shrani ključ')}</button>
        {saved && <button type="button" onClick={handleRemove} className="btn btn-link">{t('Odstrani ključ')}</button>}
      </div>
      {note && (
        <p className={`text-small sm:col-span-2 ${note.tone === 'good' ? 'text-rp-success' : 'text-rp-danger'}`} role="status">{note.text}</p>
      )}
    </form>
  );
}
