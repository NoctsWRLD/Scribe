import { useState } from 'react';
import { confirmDialog } from '../components/Dialogs';
import { useSubjects } from '../hooks/useFirestore';
import { useGrades } from '../hooks/useStudy';
import Select from '../components/Select';
import Skeleton from '../components/Skeleton';
import ErrorState from '../components/ErrorState';
import SubjectRequiredState from '../components/SubjectRequiredState';
import { getSubjectColor } from '../utils/colors';
import { average, neededGrade } from '../utils/grades';
import { formatDate, getSlovenianDateKey } from '../utils/dates';
import { useI18n } from '../i18n';

const KINDS = [
  { id: 'pisna', label: 'Pisna' },
  { id: 'ustna', label: 'Ustna' },
  { id: 'drugo', label: 'Drugo' },
];

/** Ocene: grades per subject, the average, and what the next grade must be for a 4 or a 5. */
export default function GradesPage() {
  const { t, localeTag } = useI18n();
  const { subjects, loading: subjectsLoading, error: subjectsError } = useSubjects();
  const { grades, loading, error, addGrade, deleteGrade } = useGrades();
  const [subjectId, setSubjectId] = useState('');
  const [value, setValue] = useState(0);
  const [kind, setKind] = useState('pisna');
  const [date, setDate] = useState(getSlovenianDateKey);
  const [saving, setSaving] = useState(false);

  const chosenSubject = subjectId || subjects[0]?.id || '';
  const format = (number) => number.toLocaleString(localeTag, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const subjectAverages = subjects
    .map((subject) => average(grades.filter((grade) => grade.subjectId === subject.id).map((grade) => grade.value)))
    .filter((value) => value !== null);
  const overall = average(subjectAverages);

  async function submit(event) {
    event.preventDefault();
    if (!chosenSubject || !value || !date) return;
    setSaving(true);
    if (await addGrade({ subjectId: chosenSubject, value, kind, date })) setValue(0);
    setSaving(false);
  }

  function need(values, target) {
    const grade = neededGrade(values, target);
    return grade === null
      ? t('Za {target} ena ocena ne zadošča', { target })
      : t('Za {target} potrebuješ vsaj {grade}', { target, grade });
  }

  if (subjectsError) return <ErrorState message={subjectsError} />;
  if (!subjectsLoading && subjects.length === 0) return <SubjectRequiredState pageTitle="Ocene" />;

  return (
    <div className="space-y-8">
      <section className="rise margin-rule">
        <h1 className="text-page text-rp-text">{t('Ocene')}</h1>
        <p className="mt-2 max-w-xl text-body text-rp-muted">
          {t('Vpiši ocene in poglej povprečje ter katero oceno potrebuješ za 4 ali 5. Zaključno oceno na koncu določi učitelj.')}
        </p>
        {overall !== null && (
          <p className="mt-4 text-body text-rp-muted">
            {t('Splošno povprečje')}: <span className="tnum text-title font-bold text-rp-text">{format(overall)}</span>
          </p>
        )}
      </section>

      <form onSubmit={submit} className="grid gap-4 border-t border-rp-line pt-5 sm:grid-cols-2 lg:grid-cols-4" aria-label={t('Nova ocena')}>
        <div>
          <label className="field-label" htmlFor="grade-subject">{t('Predmet')}</label>
          <Select id="grade-subject" value={chosenSubject} onChange={(event) => setSubjectId(event.target.value)} className="field">
            {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
          </Select>
        </div>
        <fieldset>
          <legend className="field-label">{t('Ocena')}</legend>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((grade) => (
              <button
                key={grade}
                type="button"
                onClick={() => setValue(grade)}
                aria-pressed={value === grade}
                className={`btn h-12 flex-1 !px-0 text-lg ${value === grade ? 'btn-primary' : ''}`}
              >
                {grade}
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="field-label" htmlFor="grade-kind">{t('Vrsta')}</label>
          <Select id="grade-kind" value={kind} onChange={(event) => setKind(event.target.value)} className="field">
            {KINDS.map((item) => <option key={item.id} value={item.id}>{t(item.label)}</option>)}
          </Select>
        </div>
        <div>
          <label className="field-label" htmlFor="grade-date">{t('Datum')}</label>
          <input id="grade-date" type="date" required value={date} onChange={(event) => setDate(event.target.value)} className="field" />
        </div>
        <div className="sm:col-span-2 lg:col-span-4">
          <button type="submit" disabled={!value || saving} className="btn btn-primary">{t('Dodaj oceno')}</button>
        </div>
      </form>

      {error ? (
        <ErrorState message={t(error)} />
      ) : loading || subjectsLoading ? (
        <Skeleton lines={4} />
      ) : (
        <ul className="ledger" aria-label={t('Ocene po predmetih')}>
          {subjects.map((subject) => {
            const list = grades.filter((grade) => grade.subjectId === subject.id);
            const values = list.map((grade) => grade.value);
            const mean = average(values);
            return (
              <li key={subject.id} className="ledger-row py-4">
                <div className="flex items-baseline gap-3">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: getSubjectColor(subject.colorIndex).colorVar }} aria-hidden="true" />
                  <h2 className="min-w-0 flex-1 truncate text-subtitle text-rp-text">{subject.name}</h2>
                  <span className="tnum shrink-0 text-title font-bold text-rp-text">{mean === null ? '—' : format(mean)}</span>
                </div>
                {list.length === 0 ? (
                  <p className="mt-2 pl-5 text-small text-rp-muted">{t('Še ni ocen.')}</p>
                ) : (
                  <>
                    <ul className="mt-2 flex flex-wrap gap-1.5 pl-5" aria-label={t('Ocene: {subject}', { subject: subject.name })}>
                      {list.map((grade) => (
                        <li key={grade.id}>
                          <button
                            type="button"
                            onClick={() => confirmDialog({ title: t('Izbrišem oceno {value}?', { value: grade.value }) }).then((ok) => ok && deleteGrade(grade.id))}
                            title={`${t(KINDS.find((item) => item.id === grade.kind)?.label || 'Drugo')} · ${formatDate(grade.date, { day: 'numeric', month: 'short' }, localeTag)}`}
                            aria-label={t('Izbriši oceno {value} z dne {date}', { value: grade.value, date: formatDate(grade.date, { day: 'numeric', month: 'long' }, localeTag) })}
                            className={`tnum grid h-9 w-9 place-items-center rounded-xs border text-body font-bold hover:border-rp-danger ${grade.kind === 'ustna' ? 'border-dashed border-rp-line-strong' : 'border-rp-line-strong'} ${grade.value === 1 ? 'text-rp-danger' : 'text-rp-text'}`}
                          >
                            {grade.value}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 pl-5 text-small text-rp-muted">
                      {[5, 4].map((target) => need(values, target)).join(' · ')}
                    </p>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-small text-rp-muted">{t('Klik na oceno jo izbriše. Ustne ocene imajo črtkan rob.')}</p>
    </div>
  );
}
