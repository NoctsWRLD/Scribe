import { useEffect, useRef, useState } from 'react';
import { useNotes } from '../hooks/useStudy';
import ModelPicker, { useLocalModel } from '../components/ModelPicker';
import Select from '../components/Select';
import { complete } from '../services/localModel';
import { useI18n } from '../i18n';

// The model has a 4k-token window: keep the last few turns and a slice of the note.
const HISTORY = 8;
const NOTE_CONTEXT = 6000;

/**
 * Asistent: a study helper that runs on the student's device. The
 * conversation lives only in this tab and is gone when it closes.
 */
export default function AssistantPage() {
  const { t, localeMeta } = useI18n();
  const { notes } = useNotes();
  const model = useLocalModel();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [noteId, setNoteId] = useState('');
  const [answering, setAnswering] = useState(false);
  const [failed, setFailed] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  async function send(event) {
    event.preventDefault();
    const question = input.trim();
    if (!question || answering) return;
    const note = notes.find((item) => item.id === noteId);
    const system = [
      `You are Scribe, a friendly study helper for a school student. Answer briefly and clearly, in ${localeMeta.label} unless the student writes in another language. Explain step by step when it helps. If you are not sure, say so.`,
      note ? `The student's notes "${note.title}":\n${note.content.slice(0, NOTE_CONTEXT)}` : '',
    ].filter(Boolean).join('\n\n');

    const history = [...messages, { role: 'user', content: question }];
    setMessages([...history, { role: 'assistant', content: '' }]);
    setInput('');
    setFailed(false);
    setAnswering(true);
    try {
      await model.ensure();
      await complete(model.modelId, [{ role: 'system', content: system }, ...history.slice(-HISTORY)], {
        onText: (text) => setMessages([...history, { role: 'assistant', content: text }]),
      });
    } catch (error) {
      console.error('Asistent ni odgovoril:', error);
      setMessages(history);
      setFailed(true);
    } finally {
      setAnswering(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <section className="rise margin-rule">
        <h1 className="text-page text-rp-text">{t('Asistent')}</h1>
        <p className="mt-2 max-w-xl text-body text-rp-muted">
          {t('Vprašaj za razlago, primer ali kviz. Pogovor ostane v tem zavihku.')}
        </p>
      </section>

      <div className="grid gap-4 border-t border-rp-line pt-5 sm:grid-cols-2">
        <ModelPicker model={model} id="assistant-model" />
        {notes.length > 0 && (
          <div>
            <label className="field-label" htmlFor="assistant-note">{t('Vprašaj o zapisku')}</label>
            <Select id="assistant-note" value={noteId} onChange={(event) => setNoteId(event.target.value)} className="field">
              <option value="">{t('Brez zapiska')}</option>
              {notes.map((note) => <option key={note.id} value={note.id}>{note.title}</option>)}
            </Select>
          </div>
        )}
      </div>

      <section aria-label={t('Pogovor')} aria-live="polite" className="ledger">
        {messages.length === 0 && (
          <p className="py-6 text-body text-rp-muted">{t('Na primer: »Razloži mi fotosintezo v treh stavkih.«')}</p>
        )}
        {messages.map((message, index) => (
          <div key={index} className={`ledger-row py-3 ${message.role === 'user' ? 'text-rp-subtle' : 'text-rp-text'}`}>
            <p className="text-small font-semibold text-rp-muted">{message.role === 'user' ? t('Ti') : t('Asistent')}</p>
            <p className="mt-1 whitespace-pre-wrap text-body">{message.content || '…'}</p>
          </div>
        ))}
        <div ref={endRef} />
      </section>

      {failed && (
        <p className="note text-body" data-tone="danger" role="alert">
          {t('Asistent ni mogel odgovoriti. Poskusi znova ali izberi manjši model.')}
        </p>
      )}

      <form onSubmit={send} className="grid gap-2">
        <label className="sr-only" htmlFor="assistant-input">{t('Tvoje vprašanje')}</label>
        <textarea
          id="assistant-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) send(event);
          }}
          rows={3}
          maxLength={2000}
          placeholder={t('Tvoje vprašanje')}
          className="field resize-y"
          disabled={!model.supported}
        />
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={answering || !input.trim() || !model.supported} className="btn btn-primary">
            {answering ? t('Razmišljam …') : t('Pošlji')}
          </button>
          {messages.length > 0 && (
            <button type="button" onClick={() => setMessages([])} disabled={answering} className="btn btn-link">{t('Nov pogovor')}</button>
          )}
        </div>
      </form>
    </div>
  );
}
