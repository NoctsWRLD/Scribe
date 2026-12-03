import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useNotes } from '../hooks/useStudy';
import { createDuel, deleteDuel, joinDuel, recordAnswer, setDuelState, useDuel } from '../hooks/useTogether';
import ModelPicker, { useLocalModel } from '../components/ModelPicker';
import Select from '../components/Select';
import Skeleton from '../components/Skeleton';
import { confirmDialog } from '../components/Dialogs';
import { CheckIcon, CopyIcon } from '../components/icons';
import { aiError, ask } from '../services/aiProviders';
import { parseQuiz, quizPrompt } from '../utils/aiCards';
import { QUESTION_SECONDS, duelPoints, ranking } from '../utils/duel';
import { normalizeCode } from '../utils/friendCode';
import { SITE_URL } from '../config';
import { useI18n } from '../i18n';

/** Start a duel from a note or a topic, or join one with a code. */
function DuelStart({ onOpen }) {
  const { t, localeMeta } = useI18n();
  const { currentUser } = useAuth();
  const { notes } = useNotes();
  const model = useLocalModel();
  const [noteId, setNoteId] = useState('');
  const [topic, setTopic] = useState('');
  const [code, setCode] = useState('');
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(null);
  const note = notes.find((item) => item.id === noteId);

  async function create(event) {
    event.preventDefault();
    if (!note && !topic.trim()) return;
    setWorking(true);
    setFailed(null);
    try {
      await model.ensure();
      const source = note
        ? `Notes "${note.title}":\n\n${note.content.slice(0, model.noteContext)}`
        : `Topic: "${topic.trim()}". There are no notes; ask about standard school knowledge of this topic.`;
      const questions = parseQuiz(await ask(model.modelId, [
        { role: 'system', content: quizPrompt(localeMeta.label) },
        { role: 'user', content: source },
      ], { maxTokens: 4096 }));
      if (!questions.length) {
        setFailed(['AI ni vrnil uporabnih vprašanj. Poskusi znova.', {}]);
        return;
      }
      onOpen(await createDuel(currentUser.uid, note ? note.title : topic.trim(), questions));
    } catch (error) {
      console.error('Dvoboj ni nastal:', error);
      setFailed(aiError(model.modelId, error));
    } finally {
      setWorking(false);
    }
  }

  async function join(event) {
    event.preventDefault();
    setFailed(null);
    try {
      const result = await joinDuel(currentUser.uid, code);
      if (result.error) setFailed([result.error, {}]);
      else onOpen(result.code);
    } catch (error) {
      console.error('Pridružitev ni uspela:', error);
      setFailed(['Ni uspelo. Preveri povezavo in poskusi znova.', {}]);
    }
  }

  return (
    <div className="grid gap-8 border-t border-rp-line pt-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <form onSubmit={create} className="grid content-start gap-4">
        <div>
          <h2 className="text-subtitle text-rp-text">{t('Nov dvoboj')}</h2>
          <p className="mt-1 text-small text-rp-muted">{t('AI napiše 8 vprašanj. Vsi odgovarjajo hkrati, hitrejši pravilen odgovor prinese več točk.')}</p>
        </div>
        {notes.length > 0 && (
          <div>
            <label className="field-label" htmlFor="duel-note">{t('Iz zapiska')}</label>
            <Select id="duel-note" value={noteId} onChange={(event) => setNoteId(event.target.value)} className="field">
              <option value="">{t('Brez zapiska')}</option>
              {notes.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </Select>
          </div>
        )}
        {!note && (
          <div>
            <label className="field-label" htmlFor="duel-topic">{notes.length ? t('Ali tema') : t('Tema kviza')}</label>
            <input id="duel-topic" value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={120} placeholder={t('npr. Ulomki, Prva svetovna vojna, Present perfect')} className="field" />
          </div>
        )}
        <details>
          <summary className="link-signal inline-block cursor-pointer">{t('Model AI')}</summary>
          <div className="mt-3"><ModelPicker model={model} id="duel-model" /></div>
        </details>
        <div>
          <button type="submit" disabled={working || (!note && !topic.trim())} className="btn btn-primary">
            {working ? t('Pišem vprašanja …') : t('Ustvari dvoboj')}
          </button>
        </div>
      </form>

      <form onSubmit={join} className="grid content-start gap-4 md:border-l md:border-rp-line md:pl-8">
        <div>
          <h2 className="text-subtitle text-rp-text">{t('Pridruži se')}</h2>
          <p className="mt-1 text-small text-rp-muted">{t('Vpiši kodo, ki jo vidi gostitelj.')}</p>
        </div>
        <div>
          <label className="field-label" htmlFor="duel-code">{t('Koda dvoboja')}</label>
          <input
            id="duel-code"
            value={code}
            onChange={(event) => setCode(normalizeCode(event.target.value).slice(0, 6))}
            autoComplete="off"
            placeholder="ABC234"
            required
            minLength={6}
            className="field mono uppercase tracking-[0.3em]"
          />
        </div>
        <div><button type="submit" disabled={code.length !== 6} className="btn btn-primary">{t('Pridruži se')}</button></div>
      </form>
      {failed && <p className="note text-body md:col-span-2" data-tone="danger" role="alert">{t(failed[0], failed[1])}</p>}
      {notes.length === 0 && (
        <p className="text-small text-rp-muted md:col-span-2">
          {t('Najboljši dvoboji so iz tvojih zapiskov.')} <Link to="/notes" className="link-signal">{t('Naredi zapisek')}</Link>
        </p>
      )}
    </div>
  );
}

function Scoreboard({ duel, uid }) {
  const { t } = useI18n();
  const total = duel.questions.length;
  return (
    <ol className="ledger" aria-label={t('Lestvica')}>
      {ranking(duel.players).map((player, position) => (
        <li key={player.uid} className={`ledger-row flex items-center gap-3 py-2.5 ${player.uid === uid ? 'font-semibold' : ''}`}>
          <span className={`mono w-6 shrink-0 text-small ${position === 0 && player.score > 0 ? 'text-rp-accent' : 'text-rp-muted'}`}>{position + 1}.</span>
          <span className="min-w-0 flex-1 truncate text-body text-rp-text">{player.name}{player.uid === uid ? ` (${t('ti')})` : ''}</span>
          {duel.state !== 'lobby' && <span className="mono shrink-0 text-small text-rp-muted">{player.answered}/{total}</span>}
          <span className="tnum w-14 shrink-0 text-right text-body text-rp-text">{player.score}</span>
        </li>
      ))}
    </ol>
  );
}

/** One question with its countdown. Remounted per question, so the clock restarts on its own. */
function Question({ question, number, total, onAnswer }) {
  const { t } = useI18n();
  const started = useRef(0);
  const [left, setLeft] = useState(QUESTION_SECONDS * 1000);
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    started.current = Date.now();
    const timer = window.setInterval(() => {
      const remaining = QUESTION_SECONDS * 1000 - (Date.now() - started.current);
      setLeft(Math.max(0, remaining));
    }, 100);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (left > 0 || picked !== null) return undefined;
    // Out of time counts as a wrong answer.
    const timeout = window.setTimeout(() => { setPicked(-1); onAnswer(false, 0); }, 0);
    return () => window.clearTimeout(timeout);
  }, [left, picked, onAnswer]);

  function pick(option) {
    if (picked !== null) return;
    setPicked(option);
    onAnswer(option === question.answer, left);
  }

  return (
    <div>
      <div className="flex items-center justify-between text-small text-rp-muted">
        <span className="mono">{t('{current} od {total}', { current: number, total })}</span>
        <span className="mono tnum" aria-hidden="true">{Math.ceil(left / 1000)} s</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-xs bg-rp-fill" aria-hidden="true">
        <div className="h-full bg-rp-accent transition-[width] duration-100 ease-linear" style={{ width: `${(left / (QUESTION_SECONDS * 1000)) * 100}%` }} />
      </div>
      <h2 className="mt-5 text-title text-rp-text">{question.question}</h2>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {question.options.map((option, position) => {
          const right = picked !== null && position === question.answer;
          const wrong = picked === position && position !== question.answer;
          return (
            <li key={position}>
              <button
                type="button"
                onClick={() => pick(position)}
                disabled={picked !== null}
                className={`btn btn-lg h-full w-full justify-start text-left !font-normal disabled:!opacity-100 ${right ? '!border-rp-success !text-rp-success' : wrong ? '!border-rp-danger !text-rp-danger' : ''}`}
              >
                {option}
              </button>
            </li>
          );
        })}
      </ul>
      {picked !== null && (
        <p className="note mt-4 text-body" data-tone={picked === question.answer ? undefined : 'danger'} role="status">
          {picked === question.answer ? t('Pravilno!') : picked === -1 ? t('Čas je potekel. Pravilno: {answer}', { answer: question.options[question.answer] }) : t('Napačno. Pravilni odgovor: {answer}', { answer: question.options[question.answer] })}
        </p>
      )}
    </div>
  );
}

function DuelRoom({ code, onLeave }) {
  const { t } = useI18n();
  const { currentUser } = useAuth();
  const uid = currentUser.uid;
  const { duel, loading, missing } = useDuel(code);
  const [copied, setCopied] = useState(false);
  const [joinError, setJoinError] = useState(null);
  // The question on screen. It stays put while its feedback shows, although
  // the saved answer already counts it; null follows the saved progress (after a reload).
  const [shown, setShown] = useState(null);

  const me = duel?.players?.[uid];
  const total = duel?.questions.length || 0;
  const answered = shown ?? me?.answered ?? 0;

  async function onAnswer(correct, msLeft) {
    const index = me.answered;
    setShown(index);
    window.setTimeout(() => setShown(index + 1), 1400);
    try {
      await recordAnswer(code, uid, { name: me.name, score: me.score + duelPoints(correct, msLeft), answered: index + 1 });
    } catch (error) {
      console.error('Odgovor se ni shranil:', error);
    }
  }

  if (loading) return <Skeleton lines={4} />;
  if (missing || !duel) {
    return (
      <div className="border-t border-rp-line pt-6">
        <p className="text-body text-rp-muted">{t('Tega dvoboja ni več. Gostitelj ga je končal ali pa je koda napačna.')}</p>
        <button type="button" onClick={onLeave} className="btn mt-4">{t('Nazaj')}</button>
      </div>
    );
  }

  const isHost = duel.hostUid === uid;
  const everyoneDone = Object.values(duel.players).every((player) => player.answered >= total);
  const finished = duel.state === 'done' || (duel.state === 'playing' && everyoneDone);

  async function copyInvite() {
    await navigator.clipboard?.writeText(t('Pridruži se mojemu dvoboju v Scribe s kodo {code}: {link}', { code, link: `${SITE_URL}/duels?code=${code}` }));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  async function end() {
    if (isHost && !(await confirmDialog({ title: t('Končam dvoboj za vse?'), message: t('Dvoboj se izbriše in lestvica izgine.'), confirmLabel: 'Končaj' }))) return;
    if (isHost) await deleteDuel(code).catch((error) => console.error('Dvoboja ni bilo mogoče izbrisati:', error));
    onLeave();
  }

  if (!me) {
    return (
      <div className="border-t border-rp-line pt-6">
        <h2 className="text-title text-rp-text">{duel.title}</h2>
        {duel.state === 'lobby' ? (
          <button
            type="button"
            onClick={async () => { const result = await joinDuel(uid, code); if (result.error) setJoinError(result.error); }}
            className="btn btn-primary mt-4"
          >
            {t('Pridruži se')}
          </button>
        ) : (
          <p className="mt-2 text-body text-rp-muted">{t('Ta dvoboj se je že začel.')}</p>
        )}
        {joinError && <p className="note mt-4 text-body" data-tone="danger" role="alert">{t(joinError)}</p>}
        <button type="button" onClick={onLeave} className="btn btn-link mt-4 block">{t('Nazaj')}</button>
      </div>
    );
  }

  return (
    <div className="grid gap-8 border-t border-rp-line pt-6 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
      <section aria-labelledby="duel-title" className="min-w-0">
        <h2 id="duel-title" className="text-title text-rp-text">{duel.title}</h2>

        {duel.state === 'lobby' && (
          <div className="mt-6">
            <p className="text-small text-rp-muted">{t('Koda za sošolce')}</p>
            <p className="mono mt-1 text-5xl font-bold tracking-[0.25em] text-rp-text">{code}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={copyInvite} className="btn">
                {copied ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
                {copied ? t('Kopirano') : t('Kopiraj povabilo')}
              </button>
              {isHost && (
                <button type="button" onClick={() => setDuelState(code, 'playing')} className="btn btn-primary">
                  {t('Začni')}
                </button>
              )}
            </div>
            {!isHost && <p className="mt-4 text-body text-rp-muted" role="status">{t('Čakamo, da gostitelj začne …')}</p>}
          </div>
        )}

        {duel.state === 'playing' && !finished && answered < total && (
          <div className="mt-6">
            <Question key={answered} question={duel.questions[answered]} number={answered + 1} total={total} onAnswer={onAnswer} />
          </div>
        )}

        {duel.state === 'playing' && !finished && answered >= total && (
          <p className="mt-6 text-body text-rp-muted" role="status">{t('Vsi tvoji odgovori so oddani. Čakamo še druge …')}</p>
        )}

        {finished && (
          <div className="mt-6" role="status">
            <p className="text-small text-rp-muted">{t('Zmagovalec')}</p>
            <p className="mt-1 text-page text-rp-accent">{ranking(duel.players)[0]?.name}</p>
            <p className="mt-2 text-body text-rp-muted">{t('Tvoje točke: {score} · {place}. mesto', { score: me.score, place: ranking(duel.players).findIndex((player) => player.uid === uid) + 1 })}</p>
          </div>
        )}

        <div className="mt-8">
          <button type="button" onClick={end} className="btn btn-link">{isHost ? t('Končaj dvoboj') : t('Zapusti')}</button>
        </div>
      </section>

      <aside aria-labelledby="board-heading">
        <h2 id="board-heading" className="mb-2 text-subtitle text-rp-text">{duel.state === 'lobby' ? t('Igralci') : t('Lestvica')}</h2>
        <Scoreboard duel={duel} uid={uid} />
      </aside>
    </div>
  );
}

/**
 * Dvoboj: a live quiz battle from a note or a topic. The host shares a code,
 * everyone answers the same questions at once and the board updates live.
 */
export default function DuelsPage() {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const code = normalizeCode(searchParams.get('code') || '');
  const open = (next) => setSearchParams(next ? { code: next } : {});

  return (
    <div className="space-y-8">
      <section className="rise margin-rule">
        <h1 className="text-page text-rp-text">{t('Dvoboj')}</h1>
        <p className="mt-2 max-w-xl text-body text-rp-muted">
          {t('Kviz v živo s prijatelji ali razredom. Vsi dobijo ista vprašanja, lestvica se osvežuje sproti.')}
        </p>
      </section>
      {code.length === 6 ? <DuelRoom key={code} code={code} onLeave={() => open(null)} /> : <DuelStart onOpen={open} />}
    </div>
  );
}
