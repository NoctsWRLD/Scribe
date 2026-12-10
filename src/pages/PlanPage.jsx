import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSubjects, useTasks } from '../hooks/useFirestore';
import { useExams, useFlashcards, useGrades, usePlan, useQuizAttempts } from '../hooks/useStudy';
import ModelPicker, { useLocalModel } from '../components/ModelPicker';
import Select from '../components/Select';
import Skeleton from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import SubjectRequiredState from '../components/SubjectRequiredState';
import { RouteIcon } from '../components/icons';
import { aiError, ask } from '../services/aiProviders';
import { PLAN_MINUTES, parsePlan, planContext, planPrompt } from '../utils/studyPlan';
import { normalizeTimetable } from '../utils/timetable';
import { formatDate, getSlovenianDateKey } from '../utils/dates';
import { useI18n } from '../i18n';

const KIND_LABELS = { cards: 'Kartice', quiz: 'Preizkus', notes: 'Zapiski', task: 'Naloga', review: 'Ponavljanje' };

/**
 * Načrt: the AI turns tests, readiness, grades, homework and the timetable
 * into a week of short study blocks. Unfinished blocks are carried into the
 * next plan when the student presses "Prilagodi načrt".
 */
export default function PlanPage() {
  const { t, localeMeta, localeTag } = useI18n();
  const { userProfile } = useAuth();
  const { subjects, loading: subjectsLoading } = useSubjects();
  const { tasks } = useTasks();
  const { exams } = useExams();
  const { cards } = useFlashcards();
  const { grades } = useGrades();
  const { attempts: quizAttempts } = useQuizAttempts();
  const { plan, loading, savePlan, toggleItem } = usePlan();
  const model = useLocalModel();
  const [minutes, setMinutes] = useState(null);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(null);

  const today = getSlovenianDateKey();
  const minutesPerDay = minutes ?? plan?.minutesPerDay ?? 40;
  const days = (plan?.days || []).filter((day) => day.date >= today);
  const leftover = (plan?.days || []).filter((day) => day.date <= today).flatMap((day) => day.items.filter((item) => !item.done));
  const missed = (plan?.days || []).filter((day) => day.date < today).reduce((sum, day) => sum + day.items.filter((item) => !item.done).length, 0);
  const subjectByName = (name) => subjects.find((subject) => subject.name.toLowerCase() === name.toLowerCase());

  async function generate() {
    setWorking(true);
    setFailed(null);
    try {
      await model.ensure();
      const context = planContext({ today, subjects, exams, tasks, cards, grades, quizAttempts, timetable: normalizeTimetable(userProfile?.timetable), leftover });
      const reply = await ask(model.modelId, [
        { role: 'system', content: planPrompt(localeMeta.label, minutesPerDay) },
        { role: 'user', content: context },
      ], { maxTokens: 4096 });
      const next = parsePlan(reply, today);
      if (!next.length) setFailed(['AI ni vrnil uporabnega načrta. Poskusi znova.', {}]);
      else await savePlan(next, minutesPerDay);
    } catch (error) {
      console.error('Načrt ni nastal:', error);
      setFailed(aiError(model.modelId, error));
    } finally {
      setWorking(false);
    }
  }

  function actionFor(item) {
    const subject = subjectByName(item.subject);
    if (item.kind === 'cards') {
      return subject && cards.some((card) => card.subjectId === subject.id) ? `/flashcards?subject=${subject.id}` : '/flashcards';
    }
    if (item.kind === 'quiz') return '/exams';
    if (item.kind === 'task') return subject ? `/tasks?subject=${subject.id}` : '/tasks';
    return '/notes';
  }

  if (!subjectsLoading && subjects.length === 0) return <SubjectRequiredState pageTitle="Načrt" />;

  return (
    <div className="space-y-8">
      <section className="rise margin-rule">
        <h1 className="text-page text-rp-text">{t('Načrt')}</h1>
        <p className="mt-2 max-w-xl text-body text-rp-muted">
          {t('AI iz tvojih preverjanj, kartic, ocen, nalog in urnika sestavi načrt za 7 dni. Kar ostane nenarejeno, prestavi naprej.')}
        </p>
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <div className="w-40">
            <label className="field-label" htmlFor="plan-minutes">{t('Čas na dan')}</label>
            <Select id="plan-minutes" value={minutesPerDay} onChange={(event) => setMinutes(Number(event.target.value))} className="field">
              {PLAN_MINUTES.map((value) => <option key={value} value={value}>{t('{count} min', { count: value })}</option>)}
            </Select>
          </div>
          <button type="button" onClick={generate} disabled={working || loading} className="btn btn-primary">
            {working ? t('Sestavljam načrt …') : plan ? t('Prilagodi načrt') : t('Naredi načrt')}
          </button>
        </div>
        {missed > 0 && !working && (
          <p className="note mt-4 text-body" role="status">
            {t('Nenarejeno iz prejšnjih dni: {count}. »Prilagodi načrt« to razporedi naprej.', { count: missed })}
          </p>
        )}
        {failed && <p className="note mt-4 text-body" data-tone="danger" role="alert">{t(failed[0], failed[1])}</p>}
        <details className="mt-4">
          <summary className="link-signal inline-block cursor-pointer">{t('Model AI')}</summary>
          <div className="mt-3 max-w-md"><ModelPicker model={model} id="plan-model" /></div>
        </details>
      </section>

      {loading || subjectsLoading ? (
        <Skeleton lines={5} />
      ) : days.length === 0 ? (
        <EmptyState
          icon={<RouteIcon className="h-5 w-5" />}
          title={t('Še ni načrta')}
          description={t('Izberi, koliko časa imaš na dan, in pritisni »Naredi načrt«. Bolje deluje, ko imaš vpisana preverjanja in kartice.')}
        />
      ) : (
        <ol className="grid gap-6">
          {days.map((day) => {
            const total = day.items.reduce((sum, item) => sum + item.minutes, 0);
            const done = day.items.filter((item) => item.done).length;
            const isToday = day.date === today;
            return (
              <li key={day.date} aria-labelledby={`plan-${day.date}`}>
                <div className="flex items-baseline justify-between gap-3 border-b border-rp-line pb-2">
                  <h2 id={`plan-${day.date}`} className={`text-subtitle ${isToday ? 'text-rp-accent' : 'text-rp-text'}`}>
                    {isToday ? `${t('Danes')} · ` : ''}{formatDate(day.date, { weekday: 'long', day: 'numeric', month: 'long' }, localeTag)}
                  </h2>
                  <span className="mono shrink-0 text-small text-rp-muted">{t('{done}/{total} · {minutes} min', { done, total: day.items.length, minutes: total })}</span>
                </div>
                <ul className="ledger">
                  {day.items.map((item, index) => (
                    <li key={index} className="ledger-row flex items-center gap-3 py-2.5">
                      <input
                        id={`plan-${day.date}-${index}`}
                        type="checkbox"
                        checked={item.done}
                        onChange={() => toggleItem(day.date, index)}
                        className="h-5 w-5 shrink-0 accent-[var(--rp-accent)]"
                      />
                      <label htmlFor={`plan-${day.date}-${index}`} className="min-w-0 flex-1 cursor-pointer">
                        <span className={`block text-body ${item.done ? 'text-rp-muted line-through' : 'text-rp-text'}`}>{item.text}</span>
                        <span className="block text-small text-rp-muted">{[item.subject, t(KIND_LABELS[item.kind]), t('{count} min', { count: item.minutes })].join(' · ')}</span>
                      </label>
                      {!item.done && <Link to={actionFor(item)} className="btn btn-sm shrink-0">{t('Začni')}</Link>}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
