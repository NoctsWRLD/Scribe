import { useState } from 'react';
import Modal from './Modal';
import ModelPicker, { useLocalModel } from './ModelPicker';
import { aiError, ask } from '../services/aiProviders';
import { adaptiveQuizDifficulty, QUIZ_LENGTH, parseQuiz, quizPrompt } from '../utils/aiCards';
import { useI18n } from '../i18n';
import { useFlashcards, useQuizAttempts } from '../hooks/useStudy';
import { useSubjects } from '../hooks/useFirestore';

/**
 * Preizkusi se: the AI writes a short multiple-choice test from the student's
 * notes; each answer shows right or wrong with a one-line explanation.
 */
export default function QuizModal({ isOpen, onClose, title, source, subjectId, noteId = '' }) {
  const { t, localeMeta } = useI18n();
  const model = useLocalModel();
  const [questions, setQuestions] = useState(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(null);
  const [missed, setMissed] = useState([]);
  const [savingAttempt, setSavingAttempt] = useState(false);
  const { addCards } = useFlashcards();
  const { attempts, addQuizAttempt } = useQuizAttempts();
  const { subjects } = useSubjects();

  function close() {
    setQuestions(null);
    setFailed(null);
    setMissed([]);
    onClose();
  }

  async function generate() {
    setWorking(true);
    setFailed(null);
    try {
      await model.ensure();
      const recent = attempts.filter((attempt) => attempt.subjectId === subjectId).slice(0, 3);
      const focus = recent.flatMap((attempt) => attempt.missed || []).map((mistake) => mistake.question);
      const reply = await ask(model.modelId, [
        { role: 'system', content: quizPrompt(localeMeta.label, adaptiveQuizDifficulty(attempts, subjectId), focus) },
        { role: 'user', content: `Notes "${title}":\n\n${source.slice(0, model.noteContext)}` },
      ], { maxTokens: 4096 });
      const list = parseQuiz(reply);
      if (!list.length) {
        setFailed(['AI ni vrnil uporabnih vprašanj. Poskusi znova.', {}]);
        return;
      }
      setQuestions(list);
      setIndex(0);
      setPicked(null);
      setScore(0);
      setMissed([]);
    } catch (error) {
      console.error('Test ni nastal:', error);
      setFailed(aiError(model.modelId, error));
    } finally {
      setWorking(false);
    }
  }

  function pick(option) {
    if (picked !== null) return;
    setPicked(option);
    if (option === questions[index].answer) setScore((value) => value + 1);
    else setMissed((previous) => [...previous, { ...questions[index], selected: option }]);
  }

  async function nextQuestion() {
    if (index + 1 === questions.length) {
      setSavingAttempt(true);
      await addQuizAttempt({
        title: String(title || '').slice(0, 120),
        subjectId: subjectId || '',
        noteId: noteId || '',
        score,
        total: questions.length,
        missed: missed.map((item) => ({
          question: item.question,
          answer: item.options[item.answer],
          chosen: item.options[item.selected],
        })),
      });
      setSavingAttempt(false);
    }
    setIndex(index + 1);
    setPicked(null);
  }

  async function saveMissedCards() {
    const resolvedSubject = subjectId || subjects[0]?.id;
    if (!resolvedSubject || !missed.length) return;
    await addCards(missed.map((question) => ({
      subjectId: resolvedSubject,
      front: question.question,
      back: question.options[question.answer],
      kind: 'quiz',
      source: title,
    })));
  }

  const question = questions?.[index];
  const finished = questions && index >= questions.length;

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      title={t('Preizkusi se')}
      description={title}
      size="lg"
      footer={!questions ? (
        <>
          <button type="button" onClick={close} className="btn">{t('Prekliči')}</button>
          <button type="button" onClick={generate} disabled={working || !source} className="btn btn-primary">
            {working ? t('Pišem vprašanja …') : t('Naredi test')}
          </button>
        </>
      ) : finished ? (
        <>
          {missed.length > 0 && (
            <button type="button" onClick={saveMissedCards} className="btn">{t('Shrani napake kot kartice ({count})', { count: missed.length })}</button>
          )}
          <button type="button" onClick={generate} disabled={working} className="btn">{working ? t('Pišem vprašanja …') : t('Nov test')}</button>
          <button type="button" onClick={close} className="btn btn-primary">{t('Zapri')}</button>
        </>
      ) : (
        <button type="button" onClick={nextQuestion} disabled={picked === null || savingAttempt} className="btn btn-primary">
          {index + 1 < questions.length ? t('Naprej') : t('Rezultat')}
        </button>
      )}
    >
      {!questions && (
        <div className="grid gap-4">
          <p className="text-body text-rp-muted">{t('AI iz zapiskov napiše {count} vprašanj z več možnimi odgovori.', { count: QUIZ_LENGTH })}</p>
          <ModelPicker model={model} id="quiz-model" />
        </div>
      )}

      {question && (
        <div>
          <p className="mono text-small text-rp-muted">{t('{current} od {total}', { current: index + 1, total: questions.length })}</p>
          <h3 className="mt-2 text-subtitle text-rp-text">{question.question}</h3>
          <ul className="mt-4 grid gap-2">
            {question.options.map((option, position) => {
              const right = picked !== null && position === question.answer;
              const wrong = picked === position && position !== question.answer;
              return (
                <li key={position}>
                  <button
                    type="button"
                    onClick={() => pick(position)}
                    disabled={picked !== null}
                    aria-pressed={picked === position}
                    className={`btn w-full justify-start text-left !font-normal disabled:!opacity-100 ${right ? '!border-rp-success !text-rp-success' : wrong ? '!border-rp-danger !text-rp-danger' : ''}`}
                  >
                    {option}
                  </button>
                </li>
              );
            })}
          </ul>
          {picked !== null && (
            <p className="note mt-4 text-body" data-tone={picked === question.answer ? undefined : 'danger'} role="status">
              {picked === question.answer ? t('Pravilno!') : t('Napačno. Pravilni odgovor: {answer}', { answer: question.options[question.answer] })}
              {question.why && <span className="mt-1 block text-small text-rp-muted">{question.why}</span>}
            </p>
          )}
        </div>
      )}

      {finished && (
        <div className="text-center">
          <p className="tnum text-5xl font-bold text-rp-text">{score} / {questions.length}</p>
          <p className="mt-3 text-body text-rp-muted">
            {score === questions.length ? t('Odlično, vse pravilno!') : score >= questions.length * 0.7 ? t('Dobro! Ponovi še tisto, kar ni šlo.') : t('Še malo vaje. Preberi zapiske in poskusi znova.')}
          </p>
        </div>
      )}

      {failed && <p className="note mt-4 text-body" data-tone="danger" role="alert">{t(failed[0], failed[1])}</p>}
    </Modal>
  );
}
