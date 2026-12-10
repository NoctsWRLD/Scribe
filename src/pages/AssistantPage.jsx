import { useEffect, useRef, useState } from 'react';
import { useNotes } from '../hooks/useStudy';
import ModelPicker, { useLocalModel } from '../components/ModelPicker';
import Select from '../components/Select';
import { ImageIcon, SendIcon, SparkIcon, XIcon } from '../components/icons';
import { aiError, ask, visionChoice } from '../services/aiProviders';
import { readImage } from '../utils/extractText';
import { useI18n } from '../i18n';
import { useFlashcards } from '../hooks/useStudy';
import { useSubjects } from '../hooks/useFirestore';

// On-device models have a 2k-token window: keep the last few turns.
const HISTORY = 6;

/** One picture for the assistant, whatever answers underneath. */
function AiAvatar({ size = 'h-9 w-9' }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full border border-rp-line-strong bg-rp-raised text-rp-accent ${size}`} aria-hidden="true">
      <SparkIcon className="h-[55%] w-[55%]" />
    </span>
  );
}

/**
 * Asistent: a study chat. The conversation lives only in this tab and is gone
 * when it closes; which AI answers is chosen under "Nastavitve klepeta".
 */
export default function AssistantPage() {
  const { t, localeMeta } = useI18n();
  const { notes } = useNotes();
  const { addCard } = useFlashcards();
  const { subjects } = useSubjects();
  const model = useLocalModel();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [noteId, setNoteId] = useState('');
  const [answering, setAnswering] = useState(false);
  const [failed, setFailed] = useState(null);
  const [tutor, setTutor] = useState(false);
  const [image, setImage] = useState(null);
  const endRef = useRef(null);
  const imageRef = useRef(null);
  const note = notes.find((item) => item.id === noteId);

  async function saveAnswerAsCard(index) {
    const question = [...messages].slice(0, index).reverse().find((message) => message.role === 'user');
    const answer = messages[index]?.content;
    const subjectId = note?.subjectId || subjects[0]?.id;
    if (!question || !answer || !subjectId) return;
    await addCard({
      subjectId,
      noteId: note?.id || '',
      front: question.content.slice(0, 500),
      back: answer.slice(0, 1000),
      kind: 'assistant',
    });
  }

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  async function attach(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFailed(null);
    try {
      setImage(await readImage(file));
    } catch (error) {
      setFailed([error.known ? error.message : 'Te slike ni mogoče odpreti. Poskusi s fotografijo JPG ali PNG.', {}]);
    }
  }

  async function send(event) {
    event.preventDefault();
    const question = input.trim() || (image ? t('Pomagaj mi s to nalogo.') : '');
    if (!question || answering) return;
    const system = [
      `You are Scribe, a friendly study helper for a school student. Answer briefly and clearly, in ${localeMeta.label} unless the student writes in another language. Explain step by step when it helps. If you are not sure, say so.`,
      // Step-by-step tutor: lead the student to the answer instead of handing it over.
      tutor ? 'Tutor mode: do not give the final answer straight away. Give only the next step or a hint, then ask the student to try that step and reply. Check their attempt, point out mistakes kindly, and continue one step at a time. Give the full solution only if the student asks for it. Write maths in plain text, like x^2, sqrt(x), (a+b)/c.' : '',
      note ? `The student's notes "${note.title}":\n${note.content.slice(0, model.noteContext)}` : '',
    ].filter(Boolean).join('\n\n');

    const history = [...messages, { role: 'user', content: question, ...(image ? { image } : {}) }];
    const recent = history.slice(-HISTORY);
    // A photo in the conversation needs a model that can see; on-device models cannot.
    const choice = recent.some((message) => message.image) ? visionChoice(model.modelId) : model.modelId;
    setMessages([...history, { role: 'assistant', content: '' }]);
    setInput('');
    setImage(null);
    setFailed(null);
    setAnswering(true);
    try {
      if (choice === model.modelId) await model.ensure();
      await ask(choice, [{ role: 'system', content: system }, ...recent], {
        onText: (text) => setMessages([...history, { role: 'assistant', content: text }]),
      });
    } catch (error) {
      console.error('Asistent ni odgovoril:', error);
      setMessages(history);
      setInput(input);
      setImage(image);
      setFailed(aiError(choice, error));
    } finally {
      setAnswering(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-8rem)] w-full max-w-3xl flex-col lg:min-h-[calc(100dvh-6rem)]">
      {/* The page title is the assistant itself: its picture, its name, and the note it is reading. */}
      <section className="rise flex flex-1 flex-col">
        <div className="flex items-center justify-center gap-4">
          <AiAvatar size="h-14 w-14" />
          <div className="min-w-0">
            <h1 className="text-page text-rp-text">{t('Asistent')}</h1>
            {note && <p className="truncate text-small text-rp-muted">{t('o zapisku »{title}«', { title: note.title })}</p>}
          </div>
        </div>

        <details className="mt-3 text-center">
          <summary className="link-signal -ml-1.5 inline-block cursor-pointer">{t('Nastavitve klepeta')}</summary>
          <div className="mt-3 grid gap-4 text-left sm:grid-cols-2">
            <ModelPicker model={model} id="assistant-model" />
            {notes.length > 0 && (
              <div>
                <label className="field-label" htmlFor="assistant-note">{t('Vprašaj o zapisku')}</label>
                <Select id="assistant-note" value={noteId} onChange={(event) => setNoteId(event.target.value)} className="field">
                  <option value="">{t('Brez zapiska')}</option>
                  {notes.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                </Select>
              </div>
            )}
          </div>
        </details>

        <ol role="log" aria-live="polite" aria-label={t('Pogovor')} className="mt-6 grid gap-4">
          {messages.length === 0 && (
            <li className="flex items-start gap-2.5">
              <AiAvatar size="h-8 w-8" />
              <p className="rounded-lg rounded-bl-xs bg-rp-raised px-3.5 py-2 text-body text-rp-text">
                {t('Živijo! Kaj se danes učiš? Na primer: »Razloži mi fotosintezo v treh stavkih.«')}
              </p>
            </li>
          )}
          {messages.map((message, index) => (message.role === 'user' ? (
            <li key={index} className="flex flex-col items-end gap-1.5">
              <p className="sr-only">{t('Ti')}:</p>
              {message.image && <img src={message.image} alt={t('Tvoja fotografija')} className="max-h-48 max-w-[82%] rounded-lg border border-rp-line md:max-w-[68%]" />}
              <p className="max-w-[82%] whitespace-pre-wrap break-words rounded-lg rounded-br-xs bg-rp-mark px-3.5 py-2 text-body text-rp-mark-ink md:max-w-[68%]">
                {message.content}
              </p>
            </li>
          ) : (
            <li key={index} className="flex items-start gap-2.5">
              <AiAvatar size="h-8 w-8" />
              <p className="sr-only">{t('Asistent')}:</p>
              <div className="max-w-[82%] md:max-w-[68%]">
                <p className="whitespace-pre-wrap break-words rounded-lg rounded-bl-xs bg-rp-raised px-3.5 py-2 text-body text-rp-text">
                  {message.content || <span className="text-rp-muted">{t('Razmišljam …')}</span>}
                </p>
                {message.content && index === messages.length - 1 && (
                  <button type="button" onClick={() => saveAnswerAsCard(index)} className="link-signal mt-2 text-small">
                    {t('Shrani odgovor kot kartico')}
                  </button>
                )}
              </div>
            </li>
          )))}
          {/* Scroll stops above the pinned question box, not behind it. */}
          <li ref={endRef} aria-hidden="true" className="scroll-mb-60" />
        </ol>

        {failed && (
          <p className="note mt-4 text-body" data-tone="danger" role="alert">{t(failed[0], failed[1])}</p>
        )}

        {/* Like any AI chat: the question box stays at the bottom of the screen. */}
        <div className="sticky bottom-0 mt-auto bg-rp-canvas pb-4 pt-4">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setTutor(!tutor)} aria-pressed={tutor} className={`btn btn-sm ${tutor ? 'btn-primary' : ''}`}>
            {t('Korak za korakom')}
          </button>
          <button type="button" onClick={() => imageRef.current?.click()} disabled={answering} className="btn btn-sm">
            <ImageIcon className="h-4 w-4" />{t('Dodaj fotografijo')}
          </button>
          <input ref={imageRef} type="file" accept="image/*" onChange={attach} className="sr-only" tabIndex={-1} aria-hidden="true" />
          {image && (
            <span className="flex items-center gap-1.5">
              <img src={image} alt={t('Izbrana fotografija')} className="h-9 w-9 rounded-xs border border-rp-line object-cover" />
              <button type="button" onClick={() => setImage(null)} aria-label={t('Odstrani fotografijo')} className="btn btn-icon h-9 w-9 text-rp-muted">
                <XIcon className="h-4 w-4" />
              </button>
            </span>
          )}
        </div>
        {tutor && <p className="mb-2 text-small text-rp-muted">{t('Asistent ti ne pove rešitve takoj: vodi te korak za korakom, ti pa poskusiš sam.')}</p>}
        <form onSubmit={send} className="flex items-end gap-2">
          <label className="sr-only" htmlFor="assistant-input">{t('Tvoje vprašanje')}</label>
          <textarea
            id="assistant-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) send(event);
            }}
            rows={2}
            maxLength={2000}
            placeholder={t('Napiši vprašanje …')}
            className="field min-h-12 flex-1 resize-none"
          />
          <button type="submit" disabled={answering || (!input.trim() && !image)} aria-label={t('Pošlji')} className="btn btn-primary h-12 w-12 shrink-0 !p-0">
            <SendIcon className="h-5 w-5" />
          </button>
        </form>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-small text-rp-muted">{t('Pogovor ostane v tem zavihku.')}</p>
          {messages.length > 0 && (
            <button type="button" onClick={() => { setMessages([]); setFailed(null); }} disabled={answering} className="link-signal">
              {t('Nov pogovor')}
            </button>
          )}
        </div>
        </div>
      </section>
    </div>
  );
}
