import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from './Modal';
import Select from './Select';
import { useClasses, useClassItems } from '../hooks/useTogether';
import { getSlovenianDateKey } from '../utils/dates';
import { useI18n } from '../i18n';

const CARDS_PER_PACK = 20;
const MAX_PACK_CARDS = 200;

export default function StudyPackModal({ cards, subjects, onClose }) {
  const { t } = useI18n();
  const { classes, loading, error: classesError } = useClasses();
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState(null);
  const { postItems } = useClassItems(classId);
  const subject = subjects.find((item) => item.id === subjectId);
  const subjectCards = useMemo(() => cards.filter((card) => card.subjectId === subjectId), [cards, subjectId]);
  const packs = useMemo(() => {
    const groups = [];
    for (let start = 0; start < subjectCards.length; start += CARDS_PER_PACK) {
      groups.push(subjectCards.slice(start, start + CARDS_PER_PACK)
        .map(({ front, back }) => ({ front, back })));
    }
    return groups;
  }, [subjectCards]);

  useEffect(() => {
    if (!classId && classes.length) setClassId(classes[0].id);
  }, [classId, classes]);

  useEffect(() => {
    if (subject && !title) setTitle(subject.name);
  }, [subject, title]);

  async function publish() {
    if (!classId || !subject || !packs.length || subjectCards.length > MAX_PACK_CARDS) return;
    setWorking(true);
    setFailure(null);
    try {
      const today = getSlovenianDateKey();
      await postItems(packs.map((pack, index) => ({
        kind: 'studyPack',
        title: `${title.trim() || subject.name}${packs.length > 1 ? ` (${index + 1}/${packs.length})` : ''}`.slice(0, 120),
        subject: subject.name,
        date: today,
        cards: pack,
      })));
      onClose();
    } catch (error) {
      console.error('Study pack could not be shared:', error);
      setFailure(t('Kompleta ni bilo mogoče deliti. Preveri povezavo in poskusi znova.'));
    } finally {
      setWorking(false);
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={t('Deli komplet z razredom')}
      description={t('Izbrane kartice bodo videli člani razreda. Besedilo zapiskov in navedki se ne delijo.')}
      size="sm"
      footer={(
        <>
          <button type="button" onClick={onClose} className="btn">{t('Prekliči')}</button>
          <button
            type="button"
            onClick={publish}
            disabled={working || loading || !classId || !subjectId || !subjectCards.length || subjectCards.length > MAX_PACK_CARDS}
            className="btn btn-primary"
          >
            {working ? t('Delim …') : t('Objavi komplet')}
          </button>
        </>
      )}
    >
      {classesError && <p className="note text-small" data-tone="danger" role="alert">{t(classesError)}</p>}
      {classes.length === 0 && !loading ? (
        <p className="text-body text-rp-muted">
          {t('Najprej ustvari razred ali se mu pridruži.')} <Link to="/classes" onClick={onClose} className="link-signal">{t('Odpri razrede')}</Link>
        </p>
      ) : (
        <div className="grid gap-4">
          <div>
            <label className="field-label" htmlFor="pack-class">{t('Razred')}</label>
            <Select id="pack-class" value={classId} onChange={(event) => setClassId(event.target.value)} className="field">
              {classes.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
            </Select>
          </div>
          <div>
            <label className="field-label" htmlFor="pack-subject">{t('Predmet')}</label>
            <Select id="pack-subject" value={subjectId} onChange={(event) => {
              const nextId = event.target.value;
              setSubjectId(nextId);
              setTitle(subjects.find((item) => item.id === nextId)?.name || '');
            }} className="field">
              {subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
          </div>
          <div>
            <label className="field-label" htmlFor="pack-title">{t('Naslov kompleta')}</label>
            <input id="pack-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required className="field" />
          </div>
          <p className="text-small text-rp-muted">
            {t('{count} kartic. Največ 20 na objavo in 200 na komplet.', { count: subjectCards.length })}
          </p>
          {subjectCards.length > MAX_PACK_CARDS && (
            <p className="note text-small" data-tone="warn" role="status">{t('Komplet je prevelik za deljenje. Razdeli ga na največ 200 kartic.')}</p>
          )}
          {failure && <p className="note text-small" data-tone="danger" role="alert">{failure}</p>}
        </div>
      )}
    </Modal>
  );
}
