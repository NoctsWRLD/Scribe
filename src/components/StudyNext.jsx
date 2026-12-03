import { Link } from 'react-router-dom';
import { studyNext } from '../utils/studyNext';
import { daysBetweenDateKeys } from '../utils/dates';
import { useI18n } from '../i18n';

/** "Kaj zdaj?": the most urgent things to study, each one click from starting. */
export default function StudyNext({ tasks, exams, cards, subjects, today, plan }) {
  const { t, tn } = useI18n();
  const items = studyNext({ tasks, exams, cards, today });
  // Today's blocks from the study plan come first: the plan already weighed everything else.
  const todayPlan = plan?.days?.find((day) => day.date === today);
  const planLeft = todayPlan?.items.filter((item) => !item.done) || [];
  const planRow = planLeft.length ? {
    key: 'plan',
    title: t('Današnji načrt'),
    meta: [t('Še {left} od {total}', { left: planLeft.length, total: todayPlan.items.length }), t('{count} min', { count: planLeft.reduce((sum, item) => sum + item.minutes, 0) })],
    to: '/plan',
    action: t('Odpri'),
  } : null;
  const dayForms = { one: t('dan'), two: t('dneva'), few: t('dnevi'), other: t('dni') };
  const cardForms = { one: t('kartica'), two: t('kartici'), few: t('kartice'), other: t('kartic') };
  const subjectName = (id) => subjects.find((subject) => subject.id === id)?.name;

  function when(date) {
    const days = daysBetweenDateKeys(date, today);
    if (days < 0) return t('Zamuda');
    if (days === 0) return t('Danes');
    if (days === 1) return t('Jutri');
    return t('Čez {count}', { count: tn(days, dayForms) });
  }

  function row(item) {
    if (item.kind === 'task') {
      return {
        key: `task-${item.task.id}`,
        title: t('Naredi nalogo »{title}«', { title: item.task.title }),
        meta: [when(item.task.dueDate), subjectName(item.task.subjectId)],
        to: item.task.subjectId ? `/tasks?subject=${item.task.subjectId}` : '/tasks',
        action: t('Odpri'),
      };
    }
    if (item.kind === 'exam') {
      const subjectCards = cards.filter((card) => card.subjectId === item.exam.subjectId);
      return {
        key: `exam-${item.exam.id}`,
        title: t('Uči se za »{title}«', { title: item.exam.title }),
        meta: [when(item.exam.date), subjectName(item.exam.subjectId)],
        to: subjectCards.length ? `/flashcards?subject=${item.exam.subjectId}` : '/exams',
        action: subjectCards.length ? t('Uči se') : t('Odpri'),
      };
    }
    return {
      key: 'cards',
      title: t('Ponovi {cards}', { cards: tn(item.count, cardForms) }),
      meta: [t('Za danes')],
      to: '/flashcards?review=1',
      action: t('Začni'),
    };
  }

  return (
    <section aria-labelledby="next-heading">
      <h2 id="next-heading" className="mb-3 text-title text-rp-text">{t('Kaj zdaj?')}</h2>
      {items.length === 0 && !planRow ? (
        <p className="border-t border-rp-line py-4 text-body text-rp-muted">{t('Vse nujno je narejeno. Dodaj novo nalogo ali se uči naprej.')}</p>
      ) : (
        <ol className="ledger">
          {[...(planRow ? [planRow] : []), ...items.map(row)].map((item, position) => (
            <li key={item.key} className="ledger-row flex items-center gap-3 py-3">
              <span className="mono w-5 shrink-0 text-small text-rp-muted" aria-hidden="true">{position + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold text-rp-text">{item.title}</span>
                <span className="block truncate text-small text-rp-muted">{item.meta.filter(Boolean).join(' · ')}</span>
              </span>
              <Link to={item.to} className={`btn btn-sm shrink-0 ${position === 0 ? 'btn-primary' : ''}`}>{item.action}</Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
