import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AuthField, AuthShell, AuthSubmit, GoogleButton, OrDivider } from '../components/AuthShell';
import ConsentFields, { EMPTY_CONSENT, consentReady, toConsent } from '../components/ConsentFields';
import { CheckIcon, XIcon } from '../components/icons';
import { useSeo } from '../hooks/useSeo';
import { useI18n } from '../i18n';
import { googleErrorMessage } from '../utils/authErrors';
import { MIN_PASSWORD_LENGTH, passwordChecks, validatePassword } from '../utils/password';

export default function RegisterPage() {
  const { register, loginWithGoogle, currentUser } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [consent, setConsent] = useState(EMPTY_CONSENT);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useSeo({
    title: t('Ustvari račun'),
    description: t('Ustvari Scribe račun in dodaj prvega predmeta.'),
    path: '/register',
  });

  useEffect(() => {
    if (currentUser) navigate('/dashboard', { replace: true });
  }, [currentUser, navigate]);

  const checks = passwordChecks(password);
  const matches = confirm.length > 0 && password === confirm;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validatePassword(password).ok) {
      setError(t('Geslo ne izpolnjuje vseh pravil.'));
      return;
    }
    if (password !== confirm) {
      setError(t('Gesli se ne ujemata.'));
      return;
    }
    if (!consentReady(consent)) {
      setError(t('Potrdi starost in pravilnik o zasebnosti.'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      await register(email.trim(), password, name.trim(), toConsent(consent));
      navigate('/dashboard');
    } catch (registerError) {
      if (registerError.code === 'auth/email-already-in-use') {
        setError(t('Ta e-pošta je že v uporabi.'));
      } else if (registerError.code === 'auth/weak-password' || registerError.code === 'auth/password-does-not-meet-requirements') {
        setError(t('Geslo ne izpolnjuje vseh pravil.'));
      } else if (registerError.code === 'auth/invalid-email') {
        setError(t('E-poštni naslov ni veljaven.'));
      } else {
        setError(t('Registracija ni uspela. Preveri podatke in poskusi znova.'));
      }
    }
    setLoading(false);
  }

  async function handleGoogle() {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
      navigate('/dashboard');
    } catch (googleError) {
      const message = googleErrorMessage(googleError);
      if (message) setError(t(message));
    }
    setLoading(false);
  }

  return (
    <AuthShell
      title={t('Ustvari račun')}
      subtitle={t('Za naloge, teste in urnik. Brezplačno in brez oglasov.')}
      error={error}
      footer={
        <>
          {t('Že imaš račun?')}{' '}
          <Link to="/login" className="font-semibold text-rp-accent hover:underline">{t('Prijava')}</Link>
        </>
      }
    >
      <div className="grid gap-5">
        <GoogleButton onClick={handleGoogle} disabled={loading} />
        <OrDivider />
        <form onSubmit={handleSubmit} className="grid gap-4">
          <AuthField
            label={t('Ime')}
            id="register-name"
            required
            minLength={2}
            maxLength={40}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="given-name"
          />
          <AuthField
            label={t('E-pošta')}
            id="register-email"
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            inputMode="email"
          />
          <AuthField
            label={t('Geslo')}
            id="register-password"
            type="password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            hint={(
              <ul className="grid grid-cols-2 gap-x-3 gap-y-1" aria-live="polite">
                {checks.map((check) => (
                  <li key={check.id} className={`flex items-center gap-1.5 ${check.ok ? 'text-rp-success' : ''}`}>
                    {check.ok ? <CheckIcon className="h-3.5 w-3.5" /> : <span className="h-3.5 w-3.5 text-center" aria-hidden="true">·</span>}
                    {t(check.label)}
                    <span className="sr-only">{check.ok ? t('izpolnjeno') : t('manjka')}</span>
                  </li>
                ))}
              </ul>
            )}
          />
          <AuthField
            label={t('Ponovi geslo')}
            id="register-confirm"
            type="password"
            required
            maxLength={128}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
            hint={confirm && (
              <span role="status" className={`flex items-center gap-1.5 ${matches ? 'text-rp-success' : 'text-rp-danger'}`}>
                {matches ? <CheckIcon className="h-3.5 w-3.5" /> : <XIcon className="h-3.5 w-3.5" />}
                {matches ? t('Gesli se ujemata.') : t('Gesli se ne ujemata.')}
              </span>
            )}
          />

          <ConsentFields value={consent} onChange={setConsent} />

          <AuthSubmit loading={loading} idle={t('Ustvari račun')} busy={t('Ustvarjam…')} />
        </form>
      </div>
    </AuthShell>
  );
}
