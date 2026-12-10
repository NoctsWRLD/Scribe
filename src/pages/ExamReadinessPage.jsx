import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useExams, useFlashcards, useGrades, useNotes, useQuizAttempts } from '../hooks/useStudy';
import { useSubjects, useTasks } from '../hooks/useFirestore';
import QuizModal from '../components/QuizModal';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import Skeleton from '../components/Skeleton';
import { useI18n } from '../i18n';
import { countdown } from '../utils/countdown';
import { formatDate, getSlovenianDateKey } from '../utils/dates';
import { normalizePreferences } from '../utils/preferences';
import { examReadinessDetails } from '../utils/studyStats';

export default function ExamReadinessPage() {
  const { examId } = useParams();
  const { t, tn, localeTag } = useI18n();
  const { userProfile } = useAuth();
  const { exams, loading: examsLoading, error: examsError } = useExams();
  const { subjects, loading: subjectsLoading, error: subjectsError } = useSubjects();
  const { cards, loading: cardsLoading, error: cardsError } = useFlashcards();
  const { tasks, loading: tasksLoading, error: tasksError } = useTasks();
  const { grades, loading: gradesLoading, error: gradesError } = useGrades();
  const { notes, loading: notesLoading, error: notesError } = useNotes();
  const { attempts, loading: quizLoading, error: quizError } = useQuizAttempts();
  const [quizOpen, setQuizOpen] = useState(false);
  const today = getSlovenianDateKey();
  const exam = exams.find((item) => item.id === examId);
  const subject = subjects.find((item) => item.id === exam?.subjectId);
  const overview = examReadinessDetails({ exam, cards, tasks, grades, today });
  const examNotes = notes.filter((note) => note.subjectId === exam?.subjectId);
  const loading = examsLoading || subjectsLoading || cardsLoading || tasksLoading || gradesLoading || notesLoading || quizLoading;
  const error = examsError || subjectsError || cardsError || tasksError || gradesError || notesError || quizError;
  const focusMinutes = normalizePreferences(userProfile?.preferences).focusMinutes;

  if (error) return <ErrorState message={error} />;
  if (loading) return <Skeleton lines={6} />;
  if (!exam || !overview) {
    return (
      <EmptyState
        title={t('Preverjanje ni več na voljo')}
        description={t('Preverjanje je bilo izbrisano ali ni več povezano s tvojim računom.')}
        action={<Link to="/exams" className="btn">{t('Vsa preverjanja')}</Link>}
      />
    );
  }

  const countdownInfo = countdown(exam.date, today);
  const dayForms = { one: t('dan'), two: t('dneva'), few: t('dnevi'), other: t('dni') };
  const cardForms = { one: t('kartica'), two: t('kartici'), few: t('kartice'), other: t('kartic') };
  const taskForms = { one: t('naloga'), two: t('nalogi'), few: t('naloge'), other: t('nalog') };
  const countdownText = countdownInfo.past
    ? t('Preteklo preverjanje')
    : countdownInfo.days === 0
      ? t('Danes')
      : countdownInfo.days === 1
        ? t('Jutri')
        : t('Čez {count}', { count: tn(countdownInfo.days, dayForms) });
  const startCards = overview.weakCards.length > 0;
  const reviewDueCards = !startCards && overview.dueCards.length > 0;
  const startQuiz = !startCards && !reviewDueCards && examNotes.length > 0;
  const nextTask = !startCards && !reviewDueCards && !startQuiz && overview.openTasks[0];
  const actionText = startCards
    ? t('Preglej šibke kartice.')
    : reviewDueCards
      ? t('Ponovi {count} kartic.', { count: tn(overview.dueCards.length, cardForms) })
      : startQuiz
        ? t('Preizkusi se iz zapiskov.')
        : nextTask
          ? t('Zaključi naslednjo odprto nalogo.')
          : t('Dodaj zapiske ali kartice za pripravo.');
  const studyHref = startCards
    ? `/flashcards?subject=${encodeURIComponent(exam.subjectId)}&weak=1`
    : reviewDueCards
      ? `/flashcards?review=1&subject=${encodeURIComponent(exam.subjectId)}`
      : nextTask
        ? `/tasks?subject=${encodeURIComponent(exam.subjectId)}`
        : '/notes';
  const readiness = overview.readiness;
  const source = examNotes.map((note) => `${note.title}\n${note.content || ''}`).join('\n\n');
  const recentMistakes = attempts
    .filter((attempt) => attempt.subjectId === exam.subjectId)
    .flatMap((attempt) => attempt.missed.map((mistake) => ({ ...mistake, attemptTitle: attempt.title })))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <section className="rise margin-rule" aria-labelledby="readiness-title">
        <Link to="/exams" className="link-signal text-small">{t('Nazaj na preverjanja')}</Link>
        <h1 id="readiness-title" className="mt-3 text-page text-rp-text">{t('Priprava na »{title}«', { title: exam.title })}</h1>
        <p className="mt-2 max-w-xl text-body text-rp-muted">
          {[subject?.name, formatDate(exam.date, { weekday: 'long', day: 'numeric', month: 'long' }, localeTag), countdownText].filter(Boolean).join(' · ')}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {readiness === null ? (
            <p className="text-body text-rp-muted">{t('Za ta predmet še ni kartic.')}</p>
          ) : (
            <>
              <span className="h-1.5 w-28 overflow-hidden rounded-xs bg-rp-fill" role="progressbar" aria-valuenow={readiness} aria-valuemin={0} aria-valuemax={100} aria-label={t('Pripravljenost')}>
                <span className="block h-full bg-rp-success" style={{ width: `${readiness}%` }} />
              </span>
              <span className="text-small text-rp-muted">{t('Pripravljenost {percent} %', { percent: readiness })}</span>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="study-block-title" className="border-y border-rp-line py-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <h2 id="study-block-title" className="text-title text-rp-text">{t('Današnji učni blok')}</h2>
            <p className="mt-1 text-body text-rp-muted">{actionText}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-caption text-rp-muted">{t('Priporočen čas')}</p>
            <p className="mono text-small text-rp-text">{t('{count} min', { count: focusMinutes })}</p>
          </div>
        </div>
        {startQuiz ? (
          <button type="button" onClick={() => setQuizOpen(true)} className="btn btn-primary mt-4">
            {t('Začni današnji učni blok')}
          </button>
        ) : (
          <Link to={studyHref} className="btn btn-primary mt-4">{t('Začni današnji učni blok')}</Link>
        )}
      </section>

      <section aria-labelledby="weak-cards-title">
        <h2 id="weak-cards-title" className="mb-2 text-subtitle text-rp-text">
          {t('Šibke kartice')} <span className="mono text-small text-rp-muted">{tn(overview.weakCards.length, cardForms)}</span>
        </h2>
        {overview.weakCards.length ? (
          <ul className="ledger">
            {overview.weakCards.slice(0, 5).map((card) => (
              <li key={card.id} className="ledger-row py-3 text-body text-rp-text">{card.front}</li>
            ))}
          </ul>
        ) : (
          <p className="border-t border-rp-line py-3 text-body text-rp-muted">{t('Ni šibkih kartic za ponovitev.')}</p>
        )}
      </section>

      <section aria-labelledby="open-tasks-title">
        <h2 id="open-tasks-title" className="mb-2 text-subtitle text-rp-text">
          {t('Odprte naloge')} <span className="mono text-small text-rp-muted">{tn(overview.openTasks.length, taskForms)}</span>
        </h2>
        {overview.openTasks.length ? (
          <ul className="ledger">
            {overview.openTasks.slice(0, 5).map((task) => (
              <li key={task.id} className="ledger-row flex items-center justify-between gap-3 py-3">
                <span className="min-w-0 truncate text-body text-rp-text">{task.title}</span>
                {task.dueDate && <span className="mono shrink-0 text-small text-rp-muted">{formatDate(task.dueDate, { day: 'numeric', month: 'short' }, localeTag)}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-t border-rp-line py-3 text-body text-rp-muted">{t('Brez odprtih nalog.')}</p>
        )}
      </section>

      <section aria-labelledby="recent-scores-title">
        <h2 id="recent-scores-title" className="mb-2 text-subtitle text-rp-text">{t('Nedavne ocene')}</h2>
        {overview.recentGrades.length ? (
          <ul className="ledger">
            {overview.recentGrades.map((grade) => (
              <li key={grade.id} className="ledger-row flex items-center justify-between gap-3 py-3">
                <span className="text-small text-rp-muted">{formatDate(grade.date, { day: 'numeric', month: 'short' }, localeTag)}{grade.kind ? ` · ${t(grade.kind)}` : ''}</span>
                <strong className="mono text-body text-rp-text">{grade.value}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-t border-rp-line py-3 text-body text-rp-muted">{t('Ni še ocen za ta predmet.')}</p>
        )}
      </section>

      <section aria-labelledby="mistakes-title">
        <h2 id="mistakes-title" className="mb-2 text-subtitle text-rp-text">{t('Napake pri preizkusih')}</h2>
        {recentMistakes.length ? (
          <ul className="ledger">
            {recentMistakes.map((mistake, index) => (
              <li key={`${mistake.attemptTitle}-${index}`} className="ledger-row py-3">
                <p className="text-body text-rp-text">{mistake.question}</p>
                <p className="mt-1 text-small text-rp-muted">{t('Pravilni odgovor: {answer}', { answer: mistake.answer })}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-t border-rp-line py-3 text-body text-rp-muted">{t('Ni shranjenih napak pri preizkusih.')}</p>
        )}
      </section>

      <QuizModal
        isOpen={quizOpen}
        onClose={() => setQuizOpen(false)}
        title={exam.title}
        source={source}
        subjectId={exam.subjectId}
      />
    </div>
  );
}
