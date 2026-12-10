import { useMemo, useRef, useState } from 'react';
import { confirmDialog } from '../components/Dialogs';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSubjects } from '../hooks/useFirestore';
import { useFlashcards, useNotes } from '../hooks/useStudy';
import NoteCardsModal from '../components/NoteCardsModal';
import FlashcardModal from '../components/FlashcardModal';
import { useLocalModel } from '../components/ModelPicker';
import Skeleton from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import SubjectRequiredState from '../components/SubjectRequiredState';
import { CardIcon, ChevronRightIcon, EditIcon, NoteIcon, TrashIcon } from '../components/icons';
import { getSubjectColor } from '../utils/colors';
import { cardFolders } from '../utils/cardFolders';
import { checkAnswer, dueCards, nextReview } from '../utils/review';
import { getSlovenianDateKey } from '../utils/dates';
import { useI18n } from '../i18n';
import { cardCsv, parseSharedCards } from '../utils/cardShare';
import { hintPrompt } from '../utils/aiCards';
import { aiError, ask } from '../services/aiProviders';

function shuffle(list) {
  const array = [...list];
  for (let index = array.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [array[index], array[swap]] = [array[swap], array[index]];
  }
  return array;
}

/**
 * One flashcard that turns over. It is the one place on the page with its own
 * surface, because it is a card in the hand, not a row in a list.
 */
function FlipCard({ card, flipped, onFlip, label }) {
  const { t } = useI18n();
  const face = 'flip-face absolute inset-0 flex flex-col overflow-y-auto border border-rp-line-strong bg-rp-raised p-6 sm:p-8';
  return (
    <div className="[perspective:1400px]">
      <button
        type="button"
        onClick={onFlip}
        className={`flip-inner relative block h-72 w-full text-left sm:h-80 ${flipped ? 'flipped' : ''}`}
      >
        <span className={face} aria-hidden={flipped}>
          <span className="text-small text-rp-muted">{label}</span>
          <span className="my-auto text-2xl font-bold leading-snug text-rp-text sm:text-3xl">{card.front}</span>
          <span className="text-small text-rp-muted">{t('Klikni ali tapni, da jo obrneš')}</span>
        </span>
        <span className={`${face} flip-back`} aria-hidden={!flipped}>
          <span className="text-small text-rp-muted">{t('Odgovor')}</span>
          <span className="my-auto whitespace-pre-wrap text-lg leading-relaxed text-rp-text">{card.back}</span>
        </span>
      </button>
    </div>
  );
}

function CardRow({ card, onEdit, onDelete }) {
  const { t } = useI18n();
  return (
    <li className="ledger-row flex items-start gap-3 py-2.5 pr-1">
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold text-rp-text">{card.front}</p>
        <p className="mt-0.5 line-clamp-2 text-small text-rp-muted">{card.back}</p>
      </div>
      <span className={`mt-0.5 shrink-0 text-small font-semibold ${card.known ? 'text-rp-success' : 'text-rp-muted'}`}>
        {card.known ? t('Znaš') : t('Učiš se')}
      </span>
      <span className="flex shrink-0">
        <button type="button" onClick={onEdit} aria-label={t('Uredi kartico {title}', { title: card.front })} className="btn btn-icon text-rp-muted hover:text-rp-text">
          <EditIcon className="h-4 w-4" />
        </button>
        <button type="button" onClick={onDelete} aria-label={t('Izbriši kartico {title}', { title: card.front })} className="btn btn-icon text-rp-muted hover:!text-rp-danger">
          <TrashIcon className="h-4 w-4" />
        </button>
      </span>
    </li>
  );
}

/** A folder row: a disclosure button for the name, and a learn button for its cards. */
function FolderRow({ open, onToggle, icon, title, meta, cardCount, onStudy, onDelete, controls, strong }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2 py-2.5">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={controls} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
        <ChevronRightIcon className={`h-4 w-4 shrink-0 text-rp-muted transition-transform ${open ? 'rotate-90' : ''}`} />
        {icon}
        <span className="min-w-0">
          <span className={`block truncate text-rp-text ${strong ? 'text-subtitle font-semibold' : 'text-body font-medium'}`}>{title}</span>
          <span className="block truncate text-small text-rp-muted">{meta}</span>
        </span>
      </button>
      <button type="button" onClick={onStudy} disabled={!cardCount} aria-label={t('Uči se: {name}', { name: title })} className="btn btn-sm shrink-0">{t('Uči se')}</button>
      {cardCount > 0 && (
        <button type="button" onClick={onDelete} aria-label={t('Izbriši kartice v mapi {name}', { name: title })} className="btn btn-icon shrink-0 text-rp-muted hover:!text-rp-danger">
          <TrashIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export default function FlashcardsPage() {
  const navigate = useNavigate();
  const { t, tn, localeMeta } = useI18n();
  const model = useLocalModel();
  const { subjects, loading: subjectsLoading, error: subjectsError } = useSubjects();
  const { cards, loading, error, addCard, addCards, updateCard, deleteCard, deleteCards } = useFlashcards();
  const { notes } = useNotes();
  const [searchParams, setSearchParams] = useSearchParams();
  // /flashcards?note=<id> (from a note) opens the generator on that note.
  const fromNote = searchParams.get('note');
  const [aiOpen, setAiOpen] = useState(Boolean(fromNote));
  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [editCard, setEditCard] = useState(null);
  const [openFolders, setOpenFolders] = useState(() => new Set());
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [writeMode, setWriteMode] = useState(false);
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState(undefined);
  const [hint, setHint] = useState('');
  const [hinting, setHinting] = useState(false);
  const [hintFailure, setHintFailure] = useState(null);
  const hintRequest = useRef(0);
  const [startedFrom, setStartedFrom] = useState(null);
  const [cardFilter, setCardFilter] = useState('all');
  const [deckNote, setDeckNote] = useState(null);
  const deckImportRef = useRef(null);
  const today = getSlovenianDateKey();
  const due = useMemo(() => dueCards(cards, today), [cards, today]);

  const folders = useMemo(() => cardFolders(subjects, cards, notes), [subjects, cards, notes]);
  // The first subject starts open, so the page never opens on a wall of closed rows.
  const isOpen = (key) => openFolders.has(key) || (key === subjects[0]?.id && !openFolders.has(`closed:${key}`));
  const cardForms = { one: t('kartica'), two: t('kartici'), few: t('kartice'), other: t('kartic') };
  const lastSubjectId = [...openFolders].reverse().find((key) => subjects.some((subject) => subject.id === key)) || subjects[0]?.id;

  function toggle(key) {
    setOpenFolders((previous) => {
      const next = new Set(previous);
      if (isOpen(key)) {
        next.delete(key);
        next.add(`closed:${key}`);
      } else {
        next.add(key);
        next.delete(`closed:${key}`);
      }
      return next;
    });
  }

  function openNew() {
    if (subjectsLoading) return;
    if (!subjects.length) {
      navigate('/subjects?create=1&from=task');
      return;
    }
    setEditCard(null);
    setModalOpen(true);
  }

  function closeAi() {
    setAiOpen(false);
    if (fromNote) setSearchParams({}, { replace: true });
  }

  // Deleting a folder deletes its cards; the subject and the note stay.
  function removeFolder(title, list) {
    confirmDialog({
      title: t('Izbrišem {cards} v mapi »{name}«?', { cards: tn(list.length, cardForms), name: title }),
      message: t('Predmet in zapisek ostaneta. Kartic ni mogoče obnoviti.'),
    }).then((ok) => ok && deleteCards(list.map((item) => item.id)));
  }

  function begin(title, ids) {
    hintRequest.current += 1;
    setSession({ title, ids });
    setIndex(0);
    setFlipped(false);
    setTyped('');
    setVerdict(undefined);
    setHint('');
    setHinting(false);
    setHintFailure(null);
  }

  async function getHint() {
    if (!card || hinting) return;
    const requestId = ++hintRequest.current;
    setHinting(true);
    setHintFailure(null);
    try {
      await model.ensure();
      const reply = await ask(model.modelId, [
        { role: 'system', content: hintPrompt(localeMeta.label) },
        { role: 'user', content: `Question: ${card.front}\nAnswer: ${card.back}${card.source ? `\nSource: ${card.source}` : ''}` },
      ], { maxTokens: 160 });
      if (requestId === hintRequest.current) {
        if (reply.trim()) setHint(reply.trim());
        else setHintFailure(['Namiga ni bilo mogoče pripraviti. Poskusi znova.', {}]);
      }
    } catch (error) {
      if (requestId === hintRequest.current) setHintFailure(aiError(model.modelId, error));
    } finally {
      if (requestId === hintRequest.current) setHinting(false);
    }
  }

  function study(title, list) {
    if (list.length) begin(title, shuffle(list.map((item) => item.id)));
  }

  // /flashcards?review=1 (from the dashboard) starts today's review;
  // ?subject=<id> (from a test) starts that subject, the cards not yet known first.
  const subjectParam = searchParams.get('subject');
  const startKey = searchParams.get('review') ? 'review' : subjectParam ? `subject:${subjectParam}` : null;
  if (startKey && startKey !== startedFrom && !loading && !subjectsLoading) {
    setStartedFrom(startKey);
    if (startKey === 'review') {
      if (due.length) begin(t('Ponovitev za danes'), due.map((item) => item.id));
    } else {
      const list = cards.filter((item) => item.subjectId === subjectParam).sort((a, b) => Number(a.known) - Number(b.known));
      if (list.length) begin(subjects.find((subject) => subject.id === subjectParam)?.name || t('Kartice'), list.map((item) => item.id));
    }
  }

  const card = session ? cards.find((item) => item.id === session.ids[index]) || null : null;

  function mark(rating) {
    if (!card) return;
    hintRequest.current += 1;
    updateCard(card.id, nextReview(card, rating, today));
    setFlipped(false);
    setTyped('');
    setVerdict(undefined);
    setHint('');
    setHinting(false);
    setHintFailure(null);
    if (index + 1 >= session.ids.length) setSession(null);
    else setIndex(index + 1);
  }

  function exportDeck(format) {
    if (!cards.length) return;
    const isCsv = format === 'csv';
    const content = isCsv ? cardCsv(cards) : JSON.stringify({ format: 'scribe-cards', flashcards: cards.map(({ front, back, kind, difficulty, source, subjectId }) => ({ front, back, kind, difficulty, source, subjectId })) }, null, 2);
    const blob = new Blob([content], { type: isCsv ? 'text/csv;charset=utf-8' : 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `scribe-kartice-${today}.${isCsv ? 'csv' : 'json'}`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importDeck(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const text = await file.text();
    const list = parseSharedCards(text);
    if (!list.length) {
      setDeckNote(t('Datoteka ne vsebuje uporabnih kartic.'));
      return;
    }
    const subjectId = lastSubjectId || subjects[0]?.id;
    const ok = await addCards(list.map((card) => ({ ...card, subjectId })));
    setDeckNote(ok ? t('Uvoženih kartic: {count}.', { count: list.length }) : t('Kartic ni bilo mogoče uvoziti.'));
  }

  async function shareDeck() {
    if (!cards.length) return;
    const payload = JSON.stringify({ format: 'scribe-cards', flashcards: cards.map(({ front, back, kind, difficulty, source }) => ({ front, back, kind, difficulty, source })) });
    if (navigator.share) {
      try {
        await navigator.share({ title: t('Kartice'), text: payload });
        return;
      } catch {
        // Sharing can be cancelled; copying remains useful.
      }
    }
    await navigator.clipboard?.writeText(payload);
    setDeckNote(t('Podatki kompleta so kopirani v odložišče.'));
  }

  function beginFiltered() {
    const filtered = cardFilter === 'due'
      ? due
      : cardFilter === 'weak'
        ? cards.filter((card) => !card.known)
        : cards;
    study(t('Izbrane kartice'), filtered);
  }

  function subfolderTitle(group) {
    if (group.kind === 'note') return group.title;
    return group.kind === 'deleted' ? t('Iz izbrisanega zapiska') : t('Ročno dodane');
  }

  if (subjectsError) return <ErrorState message={subjectsError} />;
  if (!subjectsLoading && subjects.length === 0) return <SubjectRequiredState pageTitle="Kartice" />;

  return (
    <div className="space-y-8">
      <section className="rise margin-rule">
        <h1 className="text-page text-rp-text">{t('Kartice')}</h1>
        <p className="mt-2 max-w-xl text-body text-rp-muted">
          {t('Preberi vprašanje, odgovori na glas, nato obrni kartico. Tako si snov zapomniš bolje kot z branjem.')}
        </p>
        {!session && (
          <div className="mt-4 flex flex-wrap gap-2">
            {due.length > 0 && (
              <button type="button" onClick={() => begin(t('Ponovitev za danes'), due.map((item) => item.id))} className="btn btn-primary">
                {t('Ponovi danes ({count})', { count: due.length })}
              </button>
            )}
            <button type="button" onClick={openNew} className="btn">{t('Nova kartica')}</button>
            {notes.length > 0 && (
              <button type="button" onClick={() => setAiOpen(true)} className="btn">{t('Kartice iz zapiska')}</button>
            )}
            {cards.length > 0 && (
              <>
                <select value={cardFilter} onChange={(event) => setCardFilter(event.target.value)} aria-label={t('Filtriraj kartice')} className="field !w-auto">
                  <option value="all">{t('Vse kartice')}</option>
                  <option value="due">{t('Za ponavljanje')}</option>
                  <option value="weak">{t('Šibke kartice')}</option>
                </select>
                <button type="button" onClick={beginFiltered} className="btn">{t('Uči izbrano')}</button>
                <button type="button" onClick={() => exportDeck('json')} className="btn btn-link">{t('Izvozi')}</button>
                <button type="button" onClick={() => exportDeck('csv')} className="btn btn-link">{t('CSV')}</button>
                <button type="button" onClick={shareDeck} className="btn btn-link">{t('Deli')}</button>
                <button type="button" onClick={() => deckImportRef.current?.click()} className="btn btn-link">{t('Uvozi')}</button>
                <input ref={deckImportRef} type="file" accept="application/json,.json,text/csv,.csv" onChange={importDeck} className="sr-only" tabIndex={-1} aria-hidden="true" />
              </>
            )}
          </div>
        )}
        {deckNote && <p className="mt-3 text-small text-rp-muted" role="status">{deckNote}</p>}
      </section>

      {error ? (
        <ErrorState message={error} />
      ) : loading || subjectsLoading ? (
        <Skeleton lines={4} />
      ) : session && card ? (
        <section className="mx-auto max-w-xl" aria-label={t('Ponavljanje')}>
          <div className="flex items-center justify-between gap-3 text-small text-rp-muted">
            <span className="truncate">{session.title}</span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="mono">{t('{current} od {total}', { current: index + 1, total: session.ids.length })}</span>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input type="checkbox" checked={writeMode} onChange={(event) => setWriteMode(event.target.checked)} />
                {t('Piši odgovor')}
              </label>
              <button type="button" onClick={() => { hintRequest.current += 1; setHinting(false); setSession(null); }} className="link-signal">{t('Končaj')}</button>
            </span>
          </div>
          <ul className="rail mt-2" aria-hidden="true">
            {session.ids.map((id, position) => (
              <li key={id} className="rail-seg" data-tone={position < index ? 'accent' : position === index ? 'warn' : 'empty'}>
                <span style={{ width: '100%' }} />
              </li>
            ))}
          </ul>

          {/* A new card slides in; turning it over is the one animation that carries meaning. */}
          <div key={card.id} className="rise mt-6">
            <FlipCard
              card={card}
              flipped={flipped}
              onFlip={() => setFlipped((value) => !value)}
              label={[subjects.find((subject) => subject.id === card.subjectId)?.name, notes.find((note) => note.id === card.noteId)?.title].filter(Boolean).join(' · ')}
            />
          </div>
          <p className="sr-only" aria-live="polite">{flipped ? `${t('Odgovor')}: ${card.back}` : ''}</p>

          {!flipped && (
            <div className="mt-3">
              {hint ? (
                <p className="note text-body" role="status">{t('Namig')}: {hint}</p>
              ) : (
                <button type="button" onClick={getHint} disabled={hinting} className="link-signal text-small">
                  {hinting ? t('Pripravljam namig …') : t('Potrebujem namig')}
                </button>
              )}
              {hintFailure && <p className="note mt-2 text-small" data-tone="danger" role="alert">{t(hintFailure[0], hintFailure[1])}</p>}
              {!hint && <p className="mt-1 text-caption text-rp-muted">{t('Namig pošlje to kartico izbranemu modelu AI.')}</p>}
            </div>
          )}

          {writeMode && flipped && (
            <p className="note mt-4 text-body" data-tone={verdict === false ? 'danger' : undefined} role="status">
              {verdict === true ? t('Pravilno!') : verdict === false ? t('Ni čisto prav. Primerjaj z odgovorom.') : t('Primerjaj svoj odgovor z rešitvijo.')}
              {typed.trim() && <span className="mt-1 block text-small text-rp-muted">{t('Tvoj odgovor: {answer}', { answer: typed.trim() })}</span>}
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            {!flipped && writeMode ? (
              <form
                className="col-span-2 flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  setVerdict(checkAnswer(typed, card.back));
                  setFlipped(true);
                }}
              >
                <label className="sr-only" htmlFor="card-answer">{t('Tvoj odgovor')}</label>
                <input id="card-answer" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoFocus className="field flex-1" placeholder={t('Napiši odgovor …')} />
                <button type="submit" className="btn btn-primary btn-lg">{t('Preveri')}</button>
              </form>
            ) : flipped ? (
              <>
                <button type="button" onClick={() => mark('again')} className="btn btn-lg">{t('Spet')}</button>
                <button type="button" onClick={() => mark('hard')} className="btn btn-lg">{t('Težko')}</button>
                <button type="button" onClick={() => mark('good')} className="btn btn-primary btn-lg">{t('Dobro')}</button>
                <button type="button" onClick={() => mark('easy')} className="btn btn-lg">{t('Enostavno')}</button>
              </>
            ) : (
              <button type="button" onClick={() => setFlipped(true)} className="btn btn-lg col-span-2">{t('Pokaži odgovor')}</button>
            )}
          </div>
        </section>
      ) : cards.length === 0 ? (
        <EmptyState
          icon={<CardIcon className="h-5 w-5" />}
          title={t('Še ni kartic')}
          description={t('Dodaj kartico ročno ali jih naredi iz zapiska. Razvrstijo se po predmetih in zapiskih.')}
        />
      ) : (
        <ul className="ledger" aria-label={t('Predmeti')}>
          {folders.map(({ subject, cards: subjectCards, subfolders }) => {
            const known = subjectCards.filter((item) => item.known).length;
            const open = isOpen(subject.id);
            return (
              <li key={subject.id} className="border-b border-rp-line">
                <FolderRow
                  strong
                  open={open}
                  onToggle={() => toggle(subject.id)}
                  controls={`folder-${subject.id}`}
                  icon={<span className="h-3 w-3 shrink-0 rounded-full" style={{ background: getSubjectColor(subject.colorIndex).colorVar }} aria-hidden="true" />}
                  title={subject.name}
                  meta={subjectCards.length ? `${tn(subjectCards.length, cardForms)} · ${t('{count} znaš', { count: known })}` : t('Še ni kartic')}
                  cardCount={subjectCards.length}
                  onStudy={() => study(subject.name, subjectCards)}
                  onDelete={() => removeFolder(subject.name, subjectCards)}
                />
                {open && (
                  <ul id={`folder-${subject.id}`} className="mb-3 ml-2 border-l border-rp-line pl-4 sm:ml-6">
                    {subfolders.length === 0 && (
                      <li className="py-3 text-small text-rp-muted">{t('Ta predmet še nima kartic.')}</li>
                    )}
                    {subfolders.map((group) => {
                      const key = `${subject.id}/${group.id}`;
                      const groupOpen = isOpen(key);
                      return (
                        <li key={key}>
                          <FolderRow
                            open={groupOpen}
                            onToggle={() => toggle(key)}
                            controls={`folder-${key}`}
                            icon={group.kind === 'note'
                              ? <NoteIcon className="h-4 w-4 shrink-0 text-rp-accent" />
                              : <CardIcon className="h-4 w-4 shrink-0 text-rp-muted" />}
                            title={subfolderTitle(group)}
                            meta={tn(group.cards.length, cardForms)}
                            cardCount={group.cards.length}
                            onStudy={() => study(`${subject.name} · ${subfolderTitle(group)}`, group.cards)}
                            onDelete={() => removeFolder(`${subject.name} · ${subfolderTitle(group)}`, group.cards)}
                          />
                          {groupOpen && (
                            <ul id={`folder-${key}`} className="ledger mb-2 ml-7">
                              {group.cards.map((item) => (
                                <CardRow
                                  key={item.id}
                                  card={item}
                                  onEdit={() => { setEditCard(item); setModalOpen(true); }}
                                  onDelete={() => confirmDialog({ title: t('Izbrišem kartico?') }).then((ok) => ok && deleteCard(item.id))}
                                />
                              ))}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <NoteCardsModal
        isOpen={aiOpen && notes.length > 0 && subjects.length > 0}
        onClose={closeAi}
        notes={notes}
        subjects={subjects}
        defaultNoteId={fromNote}
        addCards={async (list) => {
          const ok = await addCards(list);
          if (ok) setOpenFolders((previous) => new Set([...previous, list[0].subjectId, `${list[0].subjectId}/${list[0].noteId}`]));
          return ok;
        }}
        onManual={() => { closeAi(); openNew(); }}
      />

      <FlashcardModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditCard(null); }}
        onSave={(data) => { if (editCard) updateCard(editCard.id, data); else addCard(data); setEditCard(null); }}
        subjects={subjects}
        card={editCard}
        defaultSubjectId={lastSubjectId}
      />
    </div>
  );
}
