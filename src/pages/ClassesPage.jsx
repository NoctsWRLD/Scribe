import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebaseDb';
import { useAuth } from '../contexts/AuthContext';
import { useSubjects, useTasks } from '../hooks/useFirestore';
import { useExams, useFlashcards } from '../hooks/useStudy';
import { useClassItems, useClasses } from '../hooks/useTogether';
import { alertDialog, confirmDialog } from '../components/Dialogs';
import Modal from '../components/Modal';
import Select from '../components/Select';
import Skeleton from '../components/Skeleton';
import ErrorState from '../components/ErrorState';
import { CheckIcon, CopyIcon, SchoolIcon, TrashIcon } from '../components/icons';
import { formatDate, getSlovenianDateKey } from '../utils/dates';
import { normalizeCode } from '../utils/friendCode';
import { SITE_URL } from '../config';
import { useI18n } from '../i18n';

const NEW_SUBJECT = '__new';

/** Create a class or join one with a code. Shown on its own when the student has no class yet. */
function StartForms({ onCreate, onJoin, joinCode }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [code, setCode] = useState(joinCode || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result?.error) setError(result.error);
    } catch (err) {
      console.error('Razred:', err);
      setError('Ni uspelo. Preveri povezavo in poskusi znova.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8 border-t border-rp-line pt-6 sm:grid-cols-2">
      <form onSubmit={(event) => { event.preventDefault(); if (name.trim()) run(() => onCreate(name)); }}>
        <h2 className="text-subtitle text-rp-text">{t('Ustvari razred')}</h2>
        <p className="mt-1 text-small text-rp-muted">{t('Dobiš kodo, ki jo pošlješ sošolcem.')}</p>
        <label className="field-label mt-4" htmlFor="class-name">{t('Ime razreda')}</label>
        <input id="class-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={60} placeholder={t('npr. 8.b')} required className="field" />
        <button type="submit" disabled={busy} className="btn btn-primary mt-3">{t('Ustvari razred')}</button>
      </form>
      <form onSubmit={(event) => { event.preventDefault(); run(() => onJoin(code)); }}>
        <h2 className="text-subtitle text-rp-text">{t('Pridruži se razredu')}</h2>
        <p className="mt-1 text-small text-rp-muted">{t('Vpiši kodo, ki ti jo je poslal sošolec.')}</p>
        <label className="field-label mt-4" htmlFor="class-code">{t('Koda razreda')}</label>
        <input
          id="class-code"
          value={code}
          onChange={(event) => setCode(normalizeCode(event.target.value).slice(0, 6))}
          autoComplete="off"
          placeholder="ABC234"
          required
          minLength={6}
          className="field mono uppercase tracking-[0.3em]"
        />
        <button type="submit" disabled={busy || code.length !== 6} className="btn btn-primary mt-3">{t('Pridruži se')}</button>
      </form>
      {error && <p className="note text-body sm:col-span-2" data-tone="danger" role="alert">{t(error)}</p>}
    </div>
  );
}

/** Copy a class post into the student's own tasks or tests, under one of their subjects. */
function AddToMineModal({ item, subjects, onClose, onAdd }) {
  const { t } = useI18n();
  const match = subjects.find((subject) => subject.name.toLowerCase() === item.subject.toLowerCase());
  const [subjectId, setSubjectId] = useState(match?.id || NEW_SUBJECT);
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      isOpen
      size="sm"
      onClose={onClose}
      title={item.kind === 'exam' ? t('Dodaj preverjanje k sebi') : t('Dodaj nalogo k sebi')}
      description={item.title}
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn">{t('Prekliči')}</button>
          <button type="button" disabled={busy} onClick={async () => { setBusy(true); await onAdd(subjectId); onClose(); }} className="btn btn-primary">{t('Dodaj')}</button>
        </>
      )}
    >
      <label className="field-label" htmlFor="add-subject">{t('Pod predmet')}</label>
      <Select id="add-subject" value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className="field">
        {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
        {!match && <option value={NEW_SUBJECT}>{t('Nov predmet »{name}«', { name: item.subject })}</option>}
      </Select>
    </Modal>
  );
}

function ImportStudyPackModal({ item, subjects, onClose, onImport }) {
  const { t } = useI18n();
  const match = subjects.find((subject) => subject.name.toLowerCase() === item.subject.toLowerCase());
  const [subjectId, setSubjectId] = useState(match?.id || NEW_SUBJECT);
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      isOpen
      size="sm"
      onClose={onClose}
      title={t('Uvozi komplet')}
      description={t('{count} kartic iz »{title}«', { count: Array.isArray(item.cards) ? item.cards.length : 0, title: item.title })}
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn">{t('Prekliči')}</button>
          <button type="button" disabled={busy} onClick={async () => {
            setBusy(true);
            try {
              if (await onImport(subjectId)) onClose();
            } finally {
              setBusy(false);
            }
          }} className="btn btn-primary">{busy ? t('Uvažam …') : t('Uvozi komplet')}</button>
        </>
      )}
    >
      <label className="field-label" htmlFor="import-pack-subject">{t('Pod predmet')}</label>
      <Select id="import-pack-subject" value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className="field">
        {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
        {!match && <option value={NEW_SUBJECT}>{t('Nov predmet »{name}«', { name: item.subject })}</option>}
      </Select>
    </Modal>
  );
}

function ClassView({ group }) {
  const { t, tn, localeTag } = useI18n();
  const memberForms = { one: t('član'), two: t('člana'), few: t('člani'), other: t('članov') };
  const { currentUser } = useAuth();
  const { subjects, addSubject } = useSubjects();
  const { tasks, addTask } = useTasks();
  const { exams, addExam } = useExams();
  const { addCards } = useFlashcards();
  const { items, loading, error, postItem, deleteItem } = useClassItems(group.id);
  const [names, setNames] = useState({});
  const [draft, setDraft] = useState({ kind: 'exam', title: '', subject: '', date: '' });
  const [posting, setPosting] = useState(false);
  const [adding, setAdding] = useState(null);
  const [importingPack, setImportingPack] = useState(null);
  const [copied, setCopied] = useState(false);
  const today = getSlovenianDateKey();
  const upcoming = items.filter((item) => item.kind === 'studyPack' || item.date >= today);
  const isOwner = group.ownerUid === currentUser.uid;

  useEffect(() => {
    let live = true;
    Promise.all(group.members.map((uid) => getDoc(doc(db, 'publicProfiles', uid)).then((snapshot) => [uid, snapshot.data()?.displayName || '?']).catch(() => [uid, '?'])))
      .then((pairs) => live && setNames(Object.fromEntries(pairs)));
    return () => { live = false; };
  }, [group.members]);

  // Already copied? Same title and date among the student's own tests or tasks.
  const isAdded = (item) => item.kind === 'exam'
    ? exams.some((exam) => exam.title === item.title && exam.date === item.date)
    : item.kind === 'task' && tasks.some((task) => task.title === item.title && task.dueDate === item.date);

  async function post(event) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.subject.trim() || !draft.date) return;
    setPosting(true);
    try {
      await postItem({ kind: draft.kind, title: draft.title.trim().slice(0, 120), subject: draft.subject.trim().slice(0, 80), date: draft.date });
      setDraft({ ...draft, title: '', date: '' });
    } catch (err) {
      console.error('Objava ni uspela:', err);
      alertDialog({ title: 'Objava ni uspela', message: 'Preveri povezavo in poskusi znova.' });
    } finally {
      setPosting(false);
    }
  }

  async function addToMine(item, subjectId) {
    const id = subjectId === NEW_SUBJECT ? await addSubject({ name: item.subject, colorIndex: subjects.length % 10 }) : subjectId;
    if (!id) return;
    if (item.kind === 'exam') await addExam({ title: item.title, subjectId: id, date: item.date });
    else await addTask({ title: item.title, description: '', subjectId: id, dueDate: item.date });
  }

  async function importPack(item, subjectId) {
    const id = subjectId === NEW_SUBJECT
      ? await addSubject({ name: item.subject, colorIndex: subjects.length % 10 })
      : subjectId;
    if (!id) return false;
    return addCards(item.cards.map((card) => ({ ...card, subjectId: id })));
  }

  async function copyInvite() {
    const link = `${SITE_URL}/classes?join=${group.id}`;
    await navigator.clipboard?.writeText(t('Pridruži se razredu {name} v Scribe s kodo {code}: {link}', { name: group.name, code: group.id, link }));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section aria-labelledby="class-heading" className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-t border-rp-line pt-5">
        <div className="min-w-0">
          <h2 id="class-heading" className="text-title text-rp-text">{group.name}</h2>
          <p className="mt-1 text-small text-rp-muted">
            {t('Koda')} <span className="mono font-semibold tracking-[0.2em] text-rp-text">{group.id}</span>
            {' · '}{tn(group.members.length, memberForms)}
          </p>
        </div>
        <button type="button" onClick={copyInvite} className="btn btn-sm">
          {copied ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
          {copied ? t('Kopirano') : t('Kopiraj povabilo')}
        </button>
      </div>

      <div>
        <h3 className="mb-2 text-subtitle text-rp-text">{t('Prihaja v razredu')}</h3>
        {error ? <ErrorState message={t(error)} /> : loading ? <Skeleton lines={3} /> : upcoming.length === 0 ? (
          <p className="border-t border-rp-line py-4 text-body text-rp-muted">{t('Nič ni objavljeno. Ko nekdo izve za test ali nalogo ali želi deliti kartice, naj jih objavi tukaj.')}</p>
        ) : (
          <ul className="ledger">
            {upcoming.map((item) => {
              const added = isAdded(item);
              return (
                <li key={item.id} className="ledger-row flex items-center gap-3 py-3">
                  <div className="w-11 shrink-0 text-center" aria-hidden="true">
                    <p className="tnum text-xl font-bold leading-none text-rp-text">{formatDate(item.date, { day: 'numeric' }, localeTag)}</p>
                    <p className="mt-1 text-caption text-rp-muted">{formatDate(item.date, { month: 'short' }, localeTag)}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-body font-semibold text-rp-text">{item.title}</p>
                    <p className="text-small text-rp-muted">
                      {[item.kind === 'exam' ? t('Test') : item.kind === 'task' ? t('Naloga') : t('Kartični komplet'), item.subject, item.authorName].join(' · ')}
                      <span className="sr-only">, {formatDate(item.date, { weekday: 'long', day: 'numeric', month: 'long' }, localeTag)}</span>
                    </p>
                  </div>
                  {item.kind === 'studyPack' ? (
                    <button type="button" onClick={() => setImportingPack(item)} className="btn btn-sm shrink-0">{t('Uvozi komplet')}</button>
                  ) : added ? (
                    <span className="flex shrink-0 items-center gap-1 text-small font-semibold text-rp-success"><CheckIcon className="h-4 w-4" />{t('Dodano')}</span>
                  ) : (
                    <button type="button" onClick={() => setAdding(item)} className="btn btn-sm shrink-0">{t('Dodaj k sebi')}</button>
                  )}
                  {(item.authorUid === currentUser.uid || isOwner) && (
                    <button
                      type="button"
                      onClick={() => confirmDialog({ title: t('Izbrišem objavo »{title}«?', { title: item.title }), message: t('Izgine za ves razred. Kdor si jo je že dodal, jo obdrži.') }).then((ok) => ok && deleteItem(item.id).catch((err) => { console.error('Objave ni bilo mogoče izbrisati:', err); alertDialog({ title: 'Brisanje ni uspelo', message: 'Preveri povezavo in poskusi znova.' }); }))}
                      aria-label={t('Izbriši objavo {title}', { title: item.title })}
                      className="btn btn-icon shrink-0 text-rp-muted hover:!text-rp-danger"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <form onSubmit={post} aria-labelledby="post-heading" className="grid gap-4 border-t border-rp-line pt-5 sm:grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end">
        <h3 id="post-heading" className="text-subtitle text-rp-text sm:col-span-4">{t('Objavi za ves razred')}</h3>
        <fieldset>
          <legend className="field-label">{t('Kaj')}</legend>
          <div className="flex gap-1.5">
            {[['exam', 'Test'], ['task', 'Naloga']].map(([kind, label]) => (
              <button key={kind} type="button" aria-pressed={draft.kind === kind} onClick={() => setDraft({ ...draft, kind })} className={`btn ${draft.kind === kind ? 'btn-primary' : ''}`}>{t(label)}</button>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="field-label" htmlFor="post-title">{t('Naslov')}</label>
          <input id="post-title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} maxLength={120} required placeholder={t('npr. Test iz ulomkov')} className="field" />
        </div>
        <div>
          <label className="field-label" htmlFor="post-subject">{t('Predmet')}</label>
          <input id="post-subject" list="post-subjects" value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} maxLength={80} required className="field" />
          <datalist id="post-subjects">{subjects.map((subject) => <option key={subject.id} value={subject.name} />)}</datalist>
        </div>
        <div>
          <label className="field-label" htmlFor="post-date">{t('Datum')}</label>
          <input id="post-date" type="date" min={today} value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} required className="field" />
        </div>
        <div className="sm:col-span-4">
          <button type="submit" disabled={posting} className="btn btn-primary">{t('Objavi')}</button>
        </div>
      </form>

      <details>
        <summary className="link-signal inline-block cursor-pointer">{t('Člani ({count})', { count: group.members.length })}</summary>
        <ul className="mt-3 flex flex-wrap gap-2">
          {group.members.map((uid) => (
            <li key={uid} className="rounded-xs border border-rp-line px-2.5 py-1 text-small text-rp-text">
              {names[uid] || '…'}{uid === group.ownerUid ? ` · ${t('upravlja razred')}` : ''}
            </li>
          ))}
        </ul>
      </details>

      {adding && (
        <AddToMineModal item={adding} subjects={subjects} onClose={() => setAdding(null)} onAdd={(subjectId) => addToMine(adding, subjectId)} />
      )}
      {importingPack && (
        <ImportStudyPackModal
          item={importingPack}
          subjects={subjects}
          onClose={() => setImportingPack(null)}
          onImport={(subjectId) => importPack(importingPack, subjectId)}
        />
      )}
    </section>
  );
}

/**
 * Razred: a shared space for a class. One classmate posts a test or homework
 * and everyone sees it and copies it into their own planner with one click.
 */
export default function ClassesPage() {
  const { t } = useI18n();
  const { currentUser } = useAuth();
  const { classes, loading, error, createClass, joinClass, leaveClass, deleteClass } = useClasses();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeId, setActiveId] = useState(null);
  const [adding, setAdding] = useState(false);
  const joinCode = normalizeCode(searchParams.get('join') || '').slice(0, 6);
  const active = classes.find((group) => group.id === activeId) || classes[0];

  async function create(name) {
    const id = await createClass(name);
    setActiveId(id);
    setAdding(false);
  }

  async function join(code) {
    const result = await joinClass(code);
    if (result.id) {
      setActiveId(result.id);
      setAdding(false);
      if (joinCode) setSearchParams({}, { replace: true });
    }
    return result;
  }

  async function leave() {
    const owner = active.ownerUid === currentUser.uid;
    const ok = await confirmDialog(owner
      ? { title: t('Izbrišem razred »{name}«?', { name: active.name }), message: t('Objave izginejo za vse člane. Kar so si že dodali k sebi, ostane.') }
      : { title: t('Zapustim razred »{name}«?', { name: active.name }), message: t('Spet se lahko pridružiš s kodo.'), confirmLabel: 'Zapusti' });
    if (!ok) return;
    try {
      await (owner ? deleteClass(active.id) : leaveClass(active.id));
      setActiveId(null);
    } catch (err) {
      console.error('Razreda ni bilo mogoče zapustiti:', err);
      alertDialog({ title: 'Ni uspelo', message: 'Preveri povezavo in poskusi znova.' });
    }
  }

  const showStart = !loading && (classes.length === 0 || adding || (joinCode && !classes.some((group) => group.id === joinCode)));

  return (
    <div className="space-y-8">
      <section className="rise margin-rule">
        <h1 className="text-page text-rp-text">{t('Razred')}</h1>
        <p className="mt-2 max-w-xl text-body text-rp-muted">
          {t('Skupen prostor tvojega razreda. Ko nekdo objavi test ali nalogo, jo vidijo vsi in si jo z enim klikom dodajo k sebi.')}
        </p>
        {classes.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {classes.length > 1 && (
              <Select value={active?.id} onChange={(event) => setActiveId(event.target.value)} className="field !w-auto" aria-label={t('Izberi razred')}>
                {classes.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
              </Select>
            )}
            <button type="button" onClick={() => setAdding(!adding)} aria-expanded={adding} className="btn">{t('Nov ali drug razred')}</button>
          </div>
        )}
      </section>

      {error ? <ErrorState message={t(error)} /> : loading ? <Skeleton lines={4} /> : null}
      {showStart && <StartForms onCreate={create} onJoin={join} joinCode={joinCode} />}
      {active && <ClassView key={active.id} group={active} />}
      {active && (
        <div className="border-t border-rp-line pt-4">
          <button type="button" onClick={leave} className="btn btn-link text-rp-danger">
            {active.ownerUid === currentUser.uid ? t('Izbriši razred') : t('Zapusti razred')}
          </button>
        </div>
      )}
      {!loading && classes.length === 0 && (
        <p className="flex items-center gap-2 text-small text-rp-muted"><SchoolIcon className="h-4 w-4" />{t('Razred lahko ustvari kdorkoli: učenec, predsednik razreda ali učitelj.')}</p>
      )}
    </div>
  );
}
