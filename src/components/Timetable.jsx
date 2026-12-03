import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n';
import Select from './Select';
import { getSubjectColor } from '../utils/colors';
import { formatDate } from '../utils/dates';
import { lessonTimes, normalizeTimetable } from '../utils/timetable';

// Any Monday works: only the weekday names are read from it.
const A_MONDAY = '2026-01-05';
const dayKey = (index) => {
  const date = new Date(`${A_MONDAY}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + index);
  return date.toISOString().slice(0, 10);
};

function NumberField({ id, label, value, min, max, onChange }) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>{label}</label>
      <input id={id} type="number" inputMode="numeric" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} className="field mono" />
    </div>
  );
}

/**
 * The fixed weekly school timetable: lessons down, days across. "Uredi"
 * turns every cell into a subject picker and shows the lesson settings.
 */
export default function Timetable({ subjects }) {
  const { t, localeTag } = useI18n();
  const { userProfile, saveTimetable } = useAuth();
  const saved = normalizeTimetable(userProfile?.timetable);
  const [draft, setDraft] = useState(null);
  const [note, setNote] = useState(null);
  const table = draft || saved;
  const times = lessonTimes(table);
  const days = Array.from({ length: table.days }, (_, index) => index);
  const subjectOf = (id) => subjects.find((subject) => subject.id === id);

  function setCell(key, subjectId) {
    const cells = { ...draft.cells };
    if (subjectId) cells[key] = subjectId;
    else delete cells[key];
    setDraft({ ...draft, cells });
  }

  async function save() {
    setNote(null);
    try {
      await saveTimetable(normalizeTimetable(draft));
      setDraft(null);
      setNote({ tone: 'good', text: t('Urnik je shranjen.') });
    } catch (error) {
      console.error('Urnika ni bilo mogoče shraniti:', error);
      setNote({ tone: 'bad', text: t('Urnika ni bilo mogoče shraniti. Poskusi znova.') });
    }
  }

  return (
    <section className="border-t border-rp-line pt-5" aria-labelledby="timetable-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 id="timetable-heading" className="text-subtitle text-rp-text">{t('Šolski urnik')}</h2>
          <p className="mt-1 text-small text-rp-muted">{t('Ure, ki se ponavljajo vsak teden.')}</p>
        </div>
        {draft ? (
          <div className="flex gap-2">
            <button type="button" onClick={() => setDraft(null)} className="btn btn-sm">{t('Prekliči')}</button>
            <button type="button" onClick={save} className="btn btn-sm btn-primary">{t('Shrani urnik')}</button>
          </div>
        ) : (
          <button type="button" onClick={() => { setNote(null); setDraft(saved); }} className="btn btn-sm">{t('Uredi urnik')}</button>
        )}
      </div>

      {draft && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <NumberField id="tt-lessons" label={t('Ure na dan')} value={draft.lessons} min={1} max={12} onChange={(lessons) => setDraft({ ...draft, lessons })} />
          <div>
            <label className="field-label" htmlFor="tt-start">{t('Prva ura')}</label>
            <input id="tt-start" type="time" value={draft.startTime} onChange={(event) => setDraft({ ...draft, startTime: event.target.value || draft.startTime })} className="field mono" />
          </div>
          <NumberField id="tt-length" label={t('Dolžina ure (min)')} value={draft.lessonMinutes} min={20} max={120} onChange={(lessonMinutes) => setDraft({ ...draft, lessonMinutes })} />
          <NumberField id="tt-break" label={t('Odmor (min)')} value={draft.breakMinutes} min={0} max={60} onChange={(breakMinutes) => setDraft({ ...draft, breakMinutes })} />
          <div>
            <label className="field-label" htmlFor="tt-days">{t('Dnevi')}</label>
            <Select id="tt-days" value={draft.days} onChange={(event) => setDraft({ ...draft, days: Number(event.target.value) })} className="field">
              <option value={5}>{t('pon–pet')}</option>
              <option value={6}>{t('pon–sob')}</option>
              <option value={7}>{t('pon–ned')}</option>
            </Select>
          </div>
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-left">
          <thead>
            <tr className="border-b border-rp-line">
              <th scope="col" className="w-20 py-2 pr-2 text-small font-medium text-rp-muted">{t('Ura')}</th>
              {days.map((day) => (
                <th key={day} scope="col" className="px-1 py-2 text-small font-semibold text-rp-subtle">
                  {formatDate(dayKey(day), { weekday: 'short' }, localeTag)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {times.map((time, index) => (
              <tr key={index} className="border-b border-rp-line">
                <th scope="row" className="py-1.5 pr-2 align-top font-normal">
                  <span className="block text-small font-semibold text-rp-text">{index + 1}.</span>
                  <span className="mono block text-caption text-rp-muted">{time.start}–{time.end}</span>
                </th>
                {days.map((day) => {
                  const key = `${day}-${index + 1}`;
                  const subject = subjectOf(table.cells[key]);
                  if (draft) {
                    return (
                      <td key={day} className="px-1 py-1">
                        <Select
                          value={draft.cells[key] || ''}
                          onChange={(event) => setCell(key, event.target.value)}
                          aria-label={t('{day}, {lesson}. ura', { day: formatDate(dayKey(day), { weekday: 'long' }, localeTag), lesson: index + 1 })}
                          className="field !px-2 !py-1.5 text-small"
                        >
                          <option value="">—</option>
                          {subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </Select>
                      </td>
                    );
                  }
                  return (
                    <td key={day} className="px-1 py-1.5 align-top">
                      {subject && (
                        <span className="block truncate border-l-2 pl-2 text-small font-medium text-rp-text" style={{ borderLeftColor: getSubjectColor(subject.colorIndex).colorVar }}>
                          {subject.name}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!draft && subjects.length === 0 && (
        <p className="mt-3 text-small text-rp-muted">{t('Najprej dodaj predmete, nato jih razporedi v urnik.')}</p>
      )}
      {note && <p className={`mt-3 text-small ${note.tone === 'good' ? 'text-rp-success' : 'text-rp-danger'}`} role="status">{note.text}</p>}
    </section>
  );
}
