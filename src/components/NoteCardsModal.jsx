import { useState } from 'react';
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
        { role: 'system', content: cardsPrompt(localeMeta.label) },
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
    const ok = await addCards(cards.map((card) => ({ ...card, subjectId, noteId })));
    if (ok) onClose();
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={t('Kartice iz zapiska')}
      description={t('AI predlaga kartice, ti pregledaš in odstraniš, kar ni prav.')}
      size="lg"
      footer={(
        <>
          <button type="button" onClick={onManual} className="btn btn-link mr-auto">{t('Dodaj ročno')}</button>
          {cards ? (
            <button type="button" onClick={save} disabled={!cards.length || !subjectId} className="btn btn-primary">
              {t('Dodaj {cards}', { cards: tn(cards.length, cardForms) })}
            </button>
          ) : (
            <button type="button" onClick={generate} disabled={working || !note || !subjectId} className="btn btn-primary">
              {working ? t('Pripravljam kartice …') : t('Naredi kartice z AI')}
            </button>
          )}
        </>
      )}
    >
      <div className="grid gap-4">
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
        <ModelPicker model={model} id="note-cards-model" />

        {failure && <p className="note text-body" data-tone="danger" role="alert">{t(failure[0], failure[1])}</p>}

        {cards && (
          <ul className="ledger" aria-label={t('Predlagane kartice')}>
            {cards.map((card, index) => (
              <li key={index} className="ledger-row flex items-start gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-body font-semibold text-rp-text">{card.front}</p>
                  <p className="mt-0.5 text-small text-rp-muted">{card.back}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCards(cards.filter((_, position) => position !== index))}
                  aria-label={t('Odstrani kartico {title}', { title: card.front })}
                  className="btn btn-icon shrink-0 text-rp-muted hover:!text-rp-danger"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

export default function NoteCardsModal({ isOpen, ...props }) {
  if (!isOpen) return null;
  return <NoteCardsForm {...props} />;
}
