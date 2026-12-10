import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from './Modal';
import { useSubjects, useTasks } from '../hooks/useFirestore';
import { useExams, useFlashcards, useNotes } from '../hooks/useStudy';
import { useI18n } from '../i18n';
import { SearchIcon } from './icons';

export default function SearchCommand({ isOpen, onClose }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const { subjects } = useSubjects();
  const { tasks } = useTasks();
  const { exams } = useExams();
  const { cards } = useFlashcards();
  const { notes } = useNotes();

  const results = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    const byName = (value) => String(value || '').toLocaleLowerCase().includes(term);
    const list = [
      ...subjects.filter((item) => byName(item.name)).map((item) => ({ to: `/tasks?subject=${item.id}`, title: item.name, meta: t('Predmet') })),
      ...tasks.filter((item) => byName(item.title)).map((item) => ({ to: `/tasks?subject=${item.subjectId || ''}`, title: item.title, meta: t('Naloga') })),
      ...exams.filter((item) => byName(item.title)).map((item) => ({ to: '/exams', title: item.title, meta: t('Preverjanje') })),
      ...notes.filter((item) => byName(item.title)).map((item) => ({ to: '/notes', title: item.title, meta: t('Zapisek') })),
      ...cards.filter((item) => byName(item.front)).map((item) => ({ to: '/flashcards', title: item.front, meta: t('Kartica') })),
    ];
    return term ? list.slice(0, 12) : [
      { to: '/tasks?new=1', title: t('Nova naloga'), meta: t('Hitro dodaj') },
      { to: '/flashcards', title: t('Nova kartica'), meta: t('Hitro dodaj') },
      { to: '/notes', title: t('Nov zapisek'), meta: t('Hitro dodaj') },
    ];
  }, [query, subjects, tasks, exams, notes, cards, t]);

  function open(to) {
    onClose();
    setQuery('');
    navigate(to);
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('Iskanje in hitro dodajanje')} size="lg">
      <label className="relative block">
        <span className="sr-only">{t('Išči')}</span>
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-rp-muted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Išči naloge, zapiske, kartice…')}
          className="field !pl-9"
          autoComplete="off"
        />
      </label>
      <ul className="ledger mt-4" aria-label={t('Rezultati')}>
        {results.length ? results.map((item, index) => (
          <li key={`${item.to}-${item.title}-${index}`} className="ledger-row">
            <button type="button" onClick={() => open(item.to)} className="flex w-full items-baseline gap-3 py-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold text-rp-text">{item.title}</span>
              </span>
              <span className="text-small text-rp-muted">{item.meta}</span>
            </button>
          </li>
        )) : (
          <li className="py-4 text-small text-rp-muted">{t('Ni zadetkov.')}</li>
        )}
      </ul>
    </Modal>
  );
}
