import { useSubjects } from '../hooks/useFirestore';
import Timetable from '../components/Timetable';
import ErrorState from '../components/ErrorState';
import Skeleton from '../components/Skeleton';
import { useI18n } from '../i18n';

/** Urnik: the school lessons that repeat every week. Dated things live in Koledar. */
export default function TimetablePage() {
  const { t } = useI18n();
  const { subjects, loading, error } = useSubjects();

  return (
    <div className="space-y-6">
      <section className="rise margin-rule">
        <h1 className="text-page text-rp-text">{t('Urnik')}</h1>
        <p className="mt-2 max-w-xl text-body text-rp-muted">{t('Vpiši ure enkrat, veljajo vsak teden. Naloge, preverjanja in dogodke najdeš v Koledarju.')}</p>
      </section>
      {error ? <ErrorState message={error} /> : loading ? <Skeleton lines={4} /> : <Timetable subjects={subjects} />}
    </div>
  );
}
