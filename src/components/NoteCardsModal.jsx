import { useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from './Modal';
import Select from './Select';
import ModelPicker, { useLocalModel } from './ModelPicker';
import { TrashIcon } from './icons';
import { aiError, ask } from '../services/aiProviders';
import { cardsPrompt, parseCards } from '../utils/aiCards';
import { useI18n } from '../i18n';

/**
 * Flashcards from a saved note. The AI proposes, the student reviews and
 * removes what is wrong, and only then are the cards written. When the AI
 * fails, manual adding is one click away.
 */
function NoteCardsForm({ onClose, notes, subjects, defaultNoteId, addCards, onManual }) {
  const { t, tn, localeMeta } = useI18n();
  const cardForms = { one: t('kartica'), two: t('kartici'), few: t('kartice'), other: t('kartic') };
  const model = useLocalModel();
  const firstNote = notes.find((note) => note.id === defaultNoteId) || notes[0];
  const [noteId, setNoteId] = useState(firstNote?.id || '');
  const [subjectId, setSubjectId] = useState(firstNote?.subjectId || subjects[0]?.id || '');
  const [cards, setCards] = useState(null);
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState('balanced');
  const [types, setTypes] = useState(['definition', 'comprehension']);
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState(null);
  const note = notes.find((item) => item.id === noteId);

  function pickNote(id) {
    setNoteId(id);
    setCards(null);
    const picked = notes.find((item) => item.id === id);
    if (picked?.subjectId) setSubjectId(picked.subjectId);
  }

  async function generate() {
    if (!note) return;
    setWorking(true);
    setFailure(null);
    setCards(null);
    try {
      await model.ensure();
      const reply = await ask(model.modelId, [
        { role: 'system', content: cardsPrompt(localeMeta.label, { count, difficulty, types }) },
        { role: 'user', content: `"${note.title}":\n\n${note.content.slice(0, model.noteContext)}` },
      ]);
      const parsed = parseCards(reply);
      if (parsed.length) setCards(parsed);
      else setFailure(['AI ni vrnil uporabnih kartic. Poskusi znova ali jih dodaj ročno.', {}]);
    } catch (error) {
      console.error('Kartice niso nastale:', error);
      setFailure(aiError(model.modelId, error));
    } finally {
      setWorking(false);
    }
  }

  async function save() {
    const saveable = cards.filter((card) => card.front.trim() && card.back.trim());
    if (!saveable.length) return;
    const ok = await addCards(saveable.map((card) => ({ ...card, subjectId, noteId })));
    if (ok) onClose();
  }

  function updateCard(index, field, value) {
    setCards((previous) => previous.map((card, position) => position === index ? { ...card, [field]: value } : card));
  }

  function toggleType(kind) {
    setTypes((previous) => previous.includes(kind)
      ? previous.filter((item) => item !== kind)
      : [...previous, kind]);
  }

  const duplicateCount = cards ? cards.filter((card, index, list) =>
    list.slice(0, index).some((previous) =>
      previous.front.trim().toLocaleLowerCase() === card.front.trim().toLocaleLowerCase(),
    ),
  ).length : 0;
  const saveableCount = cards?.filter((card) => card.front.trim() && card.back.trim()).length || 0;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={t('Kartice iz zapiska')}
      description={t(notes.length ? 'AI predlaga kartice, ti pregledaš in odstraniš, kar ni prav.' : 'Najprej shrani ali ustvari zapisek. Nato ga lahko izbereš in iz njega narediš kartice z AI.')}
      size="lg"
      footer={(
        notes.length === 0 ? (
          <button type="button" onClick={onClose} className="btn">{t('Zapri')}</button>
        ) : (
          <>
            <button type="button" onClick={onManual} className="btn btn-link mr-auto">{t('Dodaj ročno')}</button>
            {cards ? (
              <button type="button" onClick={save} disabled={!saveableCount || !subjectId} className="btn btn-primary">
                {t('Dodaj {cards}', { cards: tn(saveableCount, cardForms) })}
              </button>
            ) : (
              <button type="button" onClick={generate} disabled={working || !note || !subjectId} className="btn btn-primary">
                {working ? t('Pripravljam kartice …') : t('Naredi kartice z AI')}
              </button>
            )}
          </>
        )
      )}
    >
      {notes.length === 0 ? (
        <Link to="/notes" onClick={onClose} className="btn btn-primary">{t('Odpri zapiske')}</Link>
      ) : <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="note-cards-note">{t('Zapisek')}</label>
            <Select id="note-cards-note" value={noteId} onChange={(event) => pickNote(event.target.value)} className="field">
              {notes.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </Select>
          </div>
          <div>
            <label className="field-label" htmlFor="note-cards-subject">{t('Predmet kartic')}</label>
            <Select id="note-cards-subject" value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className="field" required>
              {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
            </Select>
          </div>
        </div>
        {!cards && (
          <div className="grid gap-4 border-t border-rp-line pt-4 sm:grid-cols-[8rem_1fr]">
            <div>
              <label className="field-label" htmlFor="note-cards-count">{t('Število')}</label>
              <Select id="note-cards-count" value={count} onChange={(event) => setCount(Number(event.target.value))} className="field">
                {[5, 8, 10, 15].map((value) => <option key={value} value={value}>{value}</option>)}
              </Select>
            </div>
            <div>
              <label className="field-label" htmlFor="note-cards-difficulty">{t('Težavnost')}</label>
              <Select id="note-cards-difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="field">
                <option value="easy">{t('Enostavno')}</option>
                <option value="balanced">{t('Uravnoteženo')}</option>
                <option value="exam">{t('Kot za preverjanje')}</option>
              </Select>
            </div>
            <fieldset className="sm:col-span-2">
              <legend className="field-label">{t('Vrste kartic')}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  ['definition', t('Pojmi')],
                  ['comprehension', t('Razumevanje')],
                  ['formula', t('Formule')],
                  ['cloze', t('Manjkajoče besede')],
                  ['truefalse', t('Resnično / napačno')],
                ].map(([kind, label]) => (
                  <button key={kind} type="button" aria-pressed={types.includes(kind)} disabled={types.includes(kind) && types.length === 1} onClick={() => toggleType(kind)} className={`btn btn-sm ${types.includes(kind) ? 'btn-primary' : ''}`}>
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}
        <ModelPicker model={model} id="note-cards-model" />

        {failure && <p className="note text-body" data-tone="danger" role="alert">{t(failure[0], failure[1])}</p>}

        {cards && (
          <div>
            {duplicateCount > 0 && (
              <p className="note mb-3 text-small" data-tone="warn" role="status">
                {t('{count} podobnih kartic pregledaš posebej.', { count: duplicateCount })}
              </p>
            )}
            <ul className="ledger" aria-label={t('Predlagane kartice')}>
              {cards.map((card, index) => (
                <li key={index} className="ledger-row grid gap-2 py-3 sm:grid-cols-[1fr_1fr_auto]">
                  <div>
                    <label className="field-label" htmlFor={`generated-front-${index}`}>{t('Vprašanje')}</label>
                    <textarea id={`generated-front-${index}`} value={card.front} onChange={(event) => updateCard(index, 'front', event.target.value.slice(0, 500))} rows={3} className="field resize-y" />
                  </div>
                  <div>
                    <label className="field-label" htmlFor={`generated-back-${index}`}>{t('Odgovor')}</label>
                    <textarea id={`generated-back-${index}`} value={card.back} onChange={(event) => updateCard(index, 'back', event.target.value.slice(0, 1000))} rows={3} className="field resize-y" />
                    {card.source && <p className="mt-1 line-clamp-2 text-caption text-rp-muted">{card.source}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCards(cards.filter((_, position) => position !== index))}
                    aria-label={t('Odstrani kartico {title}', { title: card.front })}
                    className="btn btn-icon self-start text-rp-muted hover:!text-rp-danger"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>}
    </Modal>
  );
}

export default function NoteCardsModal({ isOpen, ...props }) {
  if (!isOpen) return null;
  return <NoteCardsForm {...props} />;
}
