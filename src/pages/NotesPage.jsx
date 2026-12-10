import { useEffect, useRef, useState } from 'react';
import { confirmDialog } from '../components/Dialogs';
import { useSubjects } from '../hooks/useFirestore';
import { useNotes } from '../hooks/useStudy';
import Modal from '../components/Modal';
import Select from '../components/Select';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import Skeleton from '../components/Skeleton';
import ModelPicker, { useLocalModel } from '../components/ModelPicker';
import QuizModal from '../components/QuizModal';
import { BookIcon, EditIcon, TrashIcon } from '../components/icons';
import { Link } from 'react-router-dom';
import { ACCEPTED_FILES, extractText, readImage } from '../utils/extractText';
import { chunkText } from '../services/localModel';
import { aiError, ask, visionChoice } from '../services/aiProviders';
import { formatDate, getSlovenianDateKey } from '../utils/dates';
import { useI18n } from '../i18n';

const MAX_NOTE_LENGTH = 60000;

function SubjectSelect({ id, value, onChange, subjects }) {
  const { t } = useI18n();
  return (
    <div>
      <label className="field-label" htmlFor={id}>{t('Predmet')}</label>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="field">
        <option value="">{t('Brez predmeta')}</option>
        {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
      </Select>
    </div>
  );
}

/**
 * Zapiski: upload a PDF or Word file, let the local model turn it into study
 * notes, edit them, save them. The file is read in the browser and never
 * uploaded; only the saved note goes to the account.
 */
export default function NotesPage() {
  const { t, localeMeta, localeTag } = useI18n();
  const { subjects } = useSubjects();
  const { notes, loading, error, addNote, updateNote, deleteNote } = useNotes();
  const model = useLocalModel();
  const fileRef = useRef(null);
  const generationController = useRef(null);

  const [draft, setDraft] = useState(null);
  const [reading, setReading] = useState(false);
  const [working, setWorking] = useState('');
  const [message, setMessage] = useState(null);
  const [openNote, setOpenNote] = useState(null);
  const [editing, setEditing] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [noteFailure, setNoteFailure] = useState(null);
  const [quizNote, setQuizNote] = useState(null);

  useEffect(() => () => generationController.current?.abort(), []);

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setMessage(null);
    setReading(true);
    try {
      // A photo (board, textbook page) has no text to extract: the AI reads the picture itself.
      const image = file.type.startsWith('image/') ? await readImage(file) : null;
      const text = image ? '' : await extractText(file);
      if (!image && !text.trim()) {
        setMessage({ tone: 'danger', text: t('V datoteki ni bilo mogoče najti besedila.') });
        return;
      }
      if (text.length > MAX_NOTE_LENGTH) {
        setMessage({ tone: 'danger', text: t('Datoteka presega omejitev {count} znakov. Razdeli jo na manjše dele.', { count: MAX_NOTE_LENGTH.toLocaleString(localeTag) }) });
        return;
      }
      setDraft({
        title: file.name.replace(/\.[^.]+$/, '').slice(0, 120),
        source: file.name.slice(0, 200),
        subjectId: '',
        text,
        image,
        content: '',
      });
    } catch (readError) {
      console.error('Branje datoteke ni uspelo:', readError);
      setMessage({ tone: 'danger', text: t(readError.known ? readError.message : 'Datoteke ni bilo mogoče prebrati.') });
    } finally {
      setReading(false);
    }
  }

  async function makeNotes() {
    const system = `You turn school material into concise study notes for a student. Write only in ${localeMeta.label}. Use short headings and "- " bullet points. Keep key terms, definitions, names, dates and formulas. No introduction and no closing remarks. Write formulas in plain text (CO2, x^2, a/b), never LaTeX or $ signs.`;
    setMessage(null);
    if (draft.image) {
      const choice = visionChoice(model.modelId);
      const controller = new AbortController();
      generationController.current = controller;
      setWorking(t('Berem fotografijo …'));
      try {
        const answer = await ask(choice, [
          { role: 'system', content: system },
          { role: 'user', content: `A photo of school material ("${draft.title}"). Read all the text in it, including formulas and diagrams, and turn it into study notes.`, image: draft.image },
        ], {
          signal: controller.signal,
          onText: (text) => setDraft((previous) => ({ ...previous, content: text })),
        });
        setDraft((previous) => ({ ...previous, content: answer }));
        if (answer.length > MAX_NOTE_LENGTH) {
          setMessage({ tone: 'danger', text: t('Ustvarjeni zapiski presegajo omejitev {count} znakov. Skrajšaj jih pred shranjevanjem.', { count: MAX_NOTE_LENGTH.toLocaleString(localeTag) }) });
        }
      } catch (modelError) {
        if (!controller.signal.aborted) {
          console.error('Zapiski iz fotografije niso nastali:', modelError);
          const [key, params] = aiError(choice, modelError);
          setMessage({ tone: 'danger', text: t(key, params) });
        }
      } finally {
        if (generationController.current === controller) {
          generationController.current = null;
          setWorking('');
        }
      }
      return;
    }
    if (!draft.text.trim()) {
      setMessage({ tone: 'danger', text: t('V datoteki ni bilo mogoče najti besedila.') });
      return;
    }
    const parts = chunkText(draft.text, model.partSize);
    if (parts.length > model.maxParts) {
      setMessage({ tone: 'danger', text: t('Besedilo presega omejitev izbranega modela. Izberi Gemini ali skrajšaj vir.') });
      return;
    }
    const controller = new AbortController();
    generationController.current = controller;
    try {
      setWorking(t('Nalagam model …'));
      await model.ensure();
      if (controller.signal.aborted) return;
      let notesSoFar = '';
      for (let index = 0; index < parts.length; index += 1) {
        setWorking(t('Delam zapiske: del {part} od {total} …', { part: index + 1, total: parts.length }));
        const prefix = notesSoFar ? `${notesSoFar}\n\n` : '';
        const answer = await ask(model.modelId, [
          { role: 'system', content: system },
          { role: 'user', content: `Part ${index + 1} of ${parts.length} of "${draft.title}":\n\n${parts[index]}` },
        ], {
          signal: controller.signal,
          onText: (text) => setDraft((previous) => ({ ...previous, content: prefix + text })),
        });
        notesSoFar = prefix + answer;
      }
      setDraft((previous) => ({ ...previous, content: notesSoFar }));
      if (notesSoFar.length > MAX_NOTE_LENGTH) {
        setMessage({ tone: 'danger', text: t('Ustvarjeni zapiski presegajo omejitev {count} znakov. Skrajšaj jih pred shranjevanjem.', { count: MAX_NOTE_LENGTH.toLocaleString(localeTag) }) });
      }
    } catch (modelError) {
      if (!controller.signal.aborted) {
        console.error('Zapiski niso nastali:', modelError);
        const [key, params] = aiError(model.modelId, modelError);
        setMessage({ tone: 'danger', text: t(key, params) });
      }
    } finally {
      if (generationController.current === controller) {
        generationController.current = null;
        setWorking('');
      }
    }
  }

  async function saveDraft(useRawText) {
    const content = (useRawText ? draft.text : draft.content).trim();
    const title = draft.title.trim() || t('Zapisek');
    if (!content) return;
    if (content.length > MAX_NOTE_LENGTH) {
      setMessage({ tone: 'danger', text: t('Zapisek je predolg. Skrajšaj ga na največ {count} znakov.', { count: MAX_NOTE_LENGTH.toLocaleString(localeTag) }) });
      return;
    }
    const id = await addNote({ title, subjectId: draft.subjectId, content, source: draft.source });
    if (id) {
      setDraft(null);
      setMessage({ tone: 'good', text: t('Zapisek je shranjen.') });
    } else {
      setMessage({ tone: 'danger', text: t('Zapiska ni bilo mogoče shraniti. Preveri povezavo in poskusi znova.') });
    }
  }

  async function saveOpenNote(event) {
    event.preventDefault();
    const title = openNote.title.trim();
    const content = openNote.content.trim();
    if (!title || !content) return;
    if (content.length > MAX_NOTE_LENGTH) {
      setNoteFailure(t('Zapisek je predolg. Skrajšaj ga na največ {count} znakov.', { count: MAX_NOTE_LENGTH.toLocaleString(localeTag) }));
      return;
    }
    setSavingNote(true);
    setNoteFailure(null);
    try {
      const saved = await updateNote(openNote.id, { title, subjectId: openNote.subjectId || '', content });
      if (saved) {
        setOpenNote({ ...openNote, title, content });
        setEditing(false);
      } else {
        setNoteFailure(t('Zapiska ni bilo mogoče shraniti. Preveri povezavo in poskusi znova.'));
      }
    } finally {
      setSavingNote(false);
    }
  }

  function showNote(note) {
    setEditing(false);
    setNoteFailure(null);
    setOpenNote(note ? { ...note } : null);
  }

  const subjectName = (id) => subjects.find((subject) => subject.id === id)?.name;
  const busy = Boolean(working) || model.status === 'loading';

  return (
    <div className="space-y-8">
      <section className="rise margin-rule">
        <h1 className="text-page text-rp-text">{t('Zapiski')}</h1>
        <p className="mt-2 max-w-xl text-body text-rp-muted">
          {t('Naloži PDF, Word ali fotografijo table oziroma učbenika in AI iz nje naredi zapiske.')}
        </p>
        <div className="mt-5">
          <button type="button" onClick={() => fileRef.current?.click()} disabled={reading || busy} className="btn btn-primary">
            {reading ? t('Berem datoteko …') : t('Naloži datoteko')}
          </button>
          <input ref={fileRef} type="file" accept={ACCEPTED_FILES} onChange={handleFile} className="sr-only" tabIndex={-1} aria-hidden="true" />
        </div>
        {message && (
          <p className="note mt-4 text-body" data-tone={message.tone === 'danger' ? 'danger' : undefined} role={message.tone === 'danger' ? 'alert' : 'status'}>
            {message.text}
          </p>
        )}
      </section>

      {draft && (
        <section className="border-t border-rp-line pt-5" aria-labelledby="draft-heading">
          <h2 id="draft-heading" className="text-subtitle text-rp-text">{t('Nov zapisek')}</h2>
          <p className="mt-1 text-small text-rp-muted">
            {draft.image ? t('{source} · fotografijo prebere Gemini ali tvoj API ključ', { source: draft.source }) : t('{source} · {count} znakov besedila', { source: draft.source, count: draft.text.length.toLocaleString(localeTag) })}
          </p>
          {draft.image && <img src={draft.image} alt={t('Naložena fotografija')} className="mt-3 max-h-64 rounded-xs border border-rp-line" />}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="draft-title">{t('Naslov')}</label>
              <input id="draft-title" required maxLength={120} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} className="field" />
            </div>
            <SubjectSelect id="draft-subject" value={draft.subjectId} onChange={(subjectId) => setDraft({ ...draft, subjectId })} subjects={subjects} />
            {!draft.image && (
              <div className="sm:col-span-2">
                <ModelPicker model={model} id="notes-model" disabled={busy} />
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {working ? (
              <button type="button" onClick={() => generationController.current?.abort()} className="btn btn-primary">{t('Prekini ustvarjanje')}</button>
            ) : (
              <button type="button" onClick={makeNotes} disabled={busy || !model.ready || (!draft.image && !draft.text.trim())} className="btn btn-primary">
                {draft.content ? t('Naredi znova') : t('Naredi zapiske z AI')}
              </button>
            )}
            {draft.content && (
              <button type="button" onClick={() => saveDraft(false)} disabled={busy} className="btn">{t('Shrani zapisek')}</button>
            )}
            {!draft.image && (
              <button type="button" onClick={() => saveDraft(true)} disabled={busy} className="btn btn-link">{t('Shrani besedilo brez AI')}</button>
            )}
            <button type="button" onClick={() => setDraft(null)} disabled={busy} className="btn btn-link">{t('Prekliči')}</button>
          </div>
          {working && <p className="mt-3 text-small text-rp-muted" role="status" aria-live="polite">{working}</p>}

          {draft.content && (
            <div className="mt-4">
              <label className="field-label" htmlFor="draft-content">{t('Zapiski')}</label>
              <textarea
                id="draft-content"
                value={draft.content}
                onChange={(event) => setDraft({ ...draft, content: event.target.value })}
                readOnly={Boolean(working)}
                rows={16}
                className="field resize-y leading-relaxed"
              />
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="notes-heading">
        <h2 id="notes-heading" className="sr-only">{t('Shranjeni zapiski')}</h2>
        {loading ? (
          <Skeleton />
        ) : error ? (
          <ErrorState message={t(error)} />
        ) : notes.length === 0 ? (
          <EmptyState
            icon={<BookIcon className="h-5 w-5" />}
            title={t('Še ni zapiskov')}
            description={t('Naloži snov za test in dobil boš kratke zapiske za ponavljanje.')}
          />
        ) : (
          <ul className="ledger">
            {notes.map((note) => (
              <li key={note.id} className="ledger-row flex items-center gap-2">
                <button type="button" onClick={() => showNote(note)} className="min-w-0 flex-1 py-3 text-left">
                  <span className="block truncate text-body font-semibold text-rp-text">{note.title}</span>
                  <span className="block truncate text-small text-rp-muted">
                    {[subjectName(note.subjectId), note.createdAt?.toDate && formatDate(getSlovenianDateKey(note.createdAt.toDate()), { day: 'numeric', month: 'short' }, localeTag)].filter(Boolean).join(' · ')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => confirmDialog({ title: t('Izbrišem ta zapisek?'), message: t('Kartice iz tega zapiska ostanejo.') }).then((ok) => ok && deleteNote(note.id))}
                  className="btn btn-icon text-rp-muted hover:!text-rp-danger"
                  aria-label={t('Izbriši zapisek {title}', { title: note.title })}
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* A note opens for reading; editing is one deliberate step away. */}
      <Modal
        isOpen={Boolean(openNote)}
        onClose={() => showNote(null)}
        title={editing ? t('Uredi zapisek') : openNote?.title}
        description={!editing && openNote ? subjectName(openNote.subjectId) : undefined}
        size="lg"
        footer={editing ? (
          <>
            <button type="button" onClick={() => showNote(notes.find((note) => note.id === openNote.id))} disabled={savingNote} className="btn">{t('Prekliči')}</button>
            <button type="submit" form="note-form" disabled={savingNote} className="btn btn-primary">{savingNote ? t('Shranjujem …') : t('Shrani spremembe')}</button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => showNote(null)} className="btn btn-link mr-auto">{t('Zapri')}</button>
            <button type="button" onClick={() => { setQuizNote(openNote); showNote(null); }} className="btn">{t('Preizkusi se')}</button>
            <Link to={`/flashcards?note=${openNote?.id}`} className="btn">{t('Naredi kartice')}</Link>
            <button type="button" onClick={() => setEditing(true)} className="btn btn-primary">
              <EditIcon className="h-4 w-4" />{t('Uredi')}
            </button>
          </>
        )}
      >
        {openNote && !editing && (
          <div className="whitespace-pre-wrap text-body leading-relaxed text-rp-text">{openNote.content}</div>
        )}
        {openNote && editing && (
          <form id="note-form" onSubmit={saveOpenNote} className="grid gap-4">
            {noteFailure && <p className="note text-body" data-tone="danger" role="alert">{noteFailure}</p>}
            <div>
              <label className="field-label" htmlFor="note-title">{t('Naslov')}</label>
              <input id="note-title" required maxLength={120} value={openNote.title} onChange={(event) => setOpenNote({ ...openNote, title: event.target.value })} className="field" />
            </div>
            <SubjectSelect id="note-subject" value={openNote.subjectId || ''} onChange={(subjectId) => setOpenNote({ ...openNote, subjectId })} subjects={subjects} />
            <div>
              <label className="field-label" htmlFor="note-content">{t('Zapiski')}</label>
              <textarea id="note-content" required maxLength={MAX_NOTE_LENGTH} value={openNote.content} onChange={(event) => { setOpenNote({ ...openNote, content: event.target.value }); setNoteFailure(null); }} rows={18} className="field resize-y leading-relaxed" />
            </div>
          </form>
        )}
      </Modal>

      <QuizModal isOpen={Boolean(quizNote)} onClose={() => setQuizNote(null)} title={quizNote?.title} source={quizNote?.content || ''} subjectId={quizNote?.subjectId} noteId={quizNote?.id} />
    </div>
  );
}
