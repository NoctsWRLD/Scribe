import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n';
import { AuthShell, AuthSubmit } from './AuthShell';
import ConsentFields, { CONSENT_VERSION, EMPTY_CONSENT, consentReady, toConsent } from './ConsentFields';

/**
 * Every account passes here once: a Google sign-in, or an account made before
 * the age check existed, has no consent on record yet.
 */
export default function ConsentGate({ children }) {
  const { userProfile, acceptConsent, logout } = useAuth();
  const { t } = useI18n();
  const [value, setValue] = useState(EMPTY_CONSENT);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Until the profile has loaded, nothing is known; do not flash the gate.
  if (!userProfile || userProfile.consent?.version === CONSENT_VERSION) return children;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!consentReady(value)) return;
    setLoading(true);
    setError('');
    try {
      await acceptConsent(toConsent(value));
    } catch (saveError) {
      console.error('Soglasja ni bilo mogoče shraniti:', saveError);
      setError(t('Shranjevanje ni uspelo. Poskusi znova.'));
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={t('Še en korak')}
      subtitle={t('Preden nadaljuješ, potrdi starost in pravilnik o zasebnosti.')}
      error={error}
      footer={<button type="button" onClick={logout} className="font-semibold text-rp-accent hover:underline">{t('Odjava')}</button>}
    >
      <form onSubmit={handleSubmit} className="grid gap-5">
        <ConsentFields value={value} onChange={setValue} />
        <AuthSubmit loading={loading} idle={t('Nadaljuj')} busy={t('Shranjujem …')} />
      </form>
    </AuthShell>
  );
}
