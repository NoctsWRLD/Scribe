import { useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from './Logo';
import { useI18n } from '../i18n';
import LanguageSelect from './LanguageSelect';
import { addDaysToDateKey, formatDate, getSlovenianDateKey } from '../utils/dates';
import { getWeekStart } from '../utils/rail';
import { EyeIcon, EyeOffIcon } from './icons';

/* An illustrative week: how much of each day is claimed. */
const SAMPLE_WEEK = [
  ['accent', 90], ['accent', 55], ['empty', 0], ['warn', 100], ['accent', 40], ['empty', 0], ['muted', 25],
];

/**
 * The sign-in and registration screen.
 *
 * On a wide screen the left half says what Scribe is and shows the study
 * rail — the one device the whole product is built on. On a phone that half
 * is gone and the form is the screen: wordmark, title, fields, button.
 */
export function AuthShell({ title, subtitle, error, notice, children, footer }) {
  const { t, localeTag } = useI18n();
  const weekStart = getWeekStart(getSlovenianDateKey());

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between border-r border-rp-line p-10 lg:flex xl:p-14">
        <Link to="/" className="flex items-center gap-3 self-start" aria-label={t('Scribe domov')}>
          <Logo size={36} />
          <span className="font-display text-lg font-semibold tracking-tight text-rp-text">Scribe</span>
        </Link>

        <div className="max-w-md">
          <p className="font-display text-4xl font-semibold leading-[1.02] tracking-tight text-rp-text xl:text-5xl">
            {t('Vsak rok na enem mestu, preden te preseneti.')}
          </p>
          <div className="mt-10" aria-hidden="true">
            <ul className="rail !h-3">
              {SAMPLE_WEEK.map(([tone, fill], index) => (
                <li key={index} className="rail-seg" data-tone={tone}>
                  <span style={{ width: `${fill}%` }} />
                </li>
              ))}
            </ul>
            <ul className="mt-2 flex gap-[3px]">
              {SAMPLE_WEEK.map((_, index) => (
                <li key={index} className="flex-1 text-caption text-rp-muted">
                  {formatDate(addDaysToDateKey(weekStart, index), { weekday: 'short' }, localeTag)}
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-4 max-w-sm text-small text-rp-muted">
            {t('Pas pokaže, koliko vsakega dneva je že zasedenega z nalogami in testi.')}
          </p>
        </div>

        <p className="text-small text-rp-muted">{t('Brez oglasov. Brez sledenja.')}</p>
      </aside>

      <main className="flex flex-col px-5 pb-10 pt-4 sm:px-8">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 lg:invisible" aria-label={t('Scribe domov')}>
            <Logo size={30} />
            <span className="font-display text-[18px] font-semibold tracking-tight text-rp-text">Scribe</span>
          </Link>
          <LanguageSelect compact />
        </div>

        <div className="rise mx-auto my-auto w-full max-w-sm py-10">
          <h1 className="text-page text-rp-text">{title}</h1>
          {subtitle && <p className="mt-2 text-body text-rp-muted">{subtitle}</p>}

          {error && (
            <p className="note mt-6 text-body" data-tone="danger" role="alert">{error}</p>
          )}
          {notice && (
            <p className="note mt-6 text-body" role="status">{notice}</p>
          )}

          <div className="mt-6">{children}</div>
          {footer && <p className="mt-8 border-t border-rp-line pt-5 text-body text-rp-muted">{footer}</p>}
        </div>
      </main>
    </div>
  );
}

export function AuthField({ label, id, hint, type = 'text', ...props }) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  const isPassword = type === 'password';
  return (
    <div>
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && shown ? 'text' : type}
          {...props}
          className={`field ${isPassword ? 'pr-11' : ''}`}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((value) => !value)}
            aria-label={shown ? t('Skrij geslo') : t('Pokaži geslo')}
            aria-pressed={shown}
            aria-controls={id}
            className="btn btn-icon absolute right-0.5 top-1/2 -translate-y-1/2 text-rp-muted"
          >
            {shown ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
          </button>
        )}
      </div>
      {hint && <div id={`${id}-hint`} className="mt-1.5 text-small text-rp-muted">{hint}</div>}
    </div>
  );
}

/** "Continue with Google". Firebase must have the Google provider switched on. */
export function GoogleButton({ onClick, disabled }) {
  const { t } = useI18n();
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="btn btn-lg w-full">
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
        <path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3ZM12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Zm-5.6-8c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14ZM12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1Z" />
      </svg>
      {t('Nadaljuj z Googlom')}
    </button>
  );
}

/** A thin "ali" rule between the Google button and the form. */
export function OrDivider() {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3 text-small text-rp-muted" aria-hidden="true">
      <span className="h-px flex-1 bg-rp-line" />{t('ali')}<span className="h-px flex-1 bg-rp-line" />
    </div>
  );
}

export function AuthSubmit({ loading, idle, busy }) {
  return (
    <button type="submit" disabled={loading} aria-busy={loading} className="btn btn-primary btn-lg w-full">
      {loading ? busy : idle}
    </button>
  );
}

export default AuthShell;
