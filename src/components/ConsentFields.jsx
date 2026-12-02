import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';

/** Bump when the privacy policy changes in a way users must accept again. */
 
export const CONSENT_VERSION = '2026-12';

// eslint-disable-next-line react-refresh/only-export-components
export const EMPTY_CONSENT = { terms: false, ageGroup: '', parental: false };

// eslint-disable-next-line react-refresh/only-export-components
export function consentReady(value) {
  return value.terms && (value.ageGroup === '15plus' || (value.ageGroup === 'under15' && value.parental));
}

// eslint-disable-next-line react-refresh/only-export-components
export function toConsent(value) {
  return { version: CONSENT_VERSION, ageGroup: value.ageGroup, parentalConsent: value.ageGroup === 'under15' };
}

/**
 * Age check and acceptance of the privacy policy. Slovenian law (ZVOP-2) sets
 * 15 as the age a child can consent alone; younger students need a parent.
 */
export default function ConsentFields({ value, onChange }) {
  const { t } = useI18n();
  const set = (patch) => onChange({ ...value, ...patch });

  return (
    <div className="grid gap-4">
      <fieldset>
        <legend className="field-label">{t('Starost')}</legend>
        <div className="grid gap-2">
          {[['15plus', t('Star sem 15 let ali več')], ['under15', t('Mlajši sem od 15 let')]].map(([id, label]) => (
            <label key={id} className="flex items-center gap-3 text-body text-rp-text">
              <input
                type="radio"
                name="age-group"
                value={id}
                required
                checked={value.ageGroup === id}
                onChange={() => set({ ageGroup: id, parental: false })}
                className="h-4 w-4 accent-rp-mark"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {value.ageGroup === 'under15' && (
        <label className="flex items-start gap-3 text-body text-rp-text">
          <input type="checkbox" required checked={value.parental} onChange={(event) => set({ parental: event.target.checked })} className="check-control mt-0.5" />
          <span>{t('Starš ali skrbnik je prebral pravilnik o zasebnosti in se strinja, da uporabljam Scribe.')}</span>
        </label>
      )}

      <label className="flex items-start gap-3 text-body text-rp-text">
        <input type="checkbox" required checked={value.terms} onChange={(event) => set({ terms: event.target.checked })} className="check-control mt-0.5" />
        <span>
          {t('Prebral sem')}{' '}
          <Link to="/pravilnik-o-zasebnosti" target="_blank" className="text-rp-accent underline underline-offset-2">{t('pravilnik o zasebnosti')}</Link>{' '}
          {t('in se z njim strinjam.')}
        </span>
      </label>
    </div>
  );
}
