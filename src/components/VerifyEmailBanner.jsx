import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../i18n';

const LATER_KEY = 'scribe.verifyLater';

/**
 * Asks an e-mail account to confirm its address. Google accounts are
 * confirmed already. "Pozneje" hides it until the tab is closed.
 */
export default function VerifyEmailBanner() {
  const { t } = useI18n();
  const { currentUser, sendVerification, refreshVerification } = useAuth();
  const [verified, setVerified] = useState(false);
  const [later, setLater] = useState(() => {
    try { return sessionStorage.getItem(LATER_KEY) === '1'; } catch { return false; }
  });
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(false);

  const usesPassword = currentUser?.providerData?.some((provider) => provider.providerId === 'password');
  if (!currentUser || !usesPassword || currentUser.emailVerified || verified || later) return null;

  async function resend() {
    setBusy(true);
    setNote(null);
    try {
      await sendVerification();
      setNote({ tone: 'good', text: 'Poslano. Preveri e-pošto, tudi mapo z vsiljeno pošto.' });
      // Firebase limits how often the link may be sent; a minute is plenty for one student.
      setCooldown(true);
      window.setTimeout(() => setCooldown(false), 60000);
    } catch (error) {
      console.error('Potrditvena e-pošta ni poslana:', error);
      setNote({ tone: 'bad', text: error?.code === 'auth/too-many-requests' ? 'Preveč poskusov. Poskusi čez nekaj minut.' : 'E-pošte ni bilo mogoče poslati. Poskusi znova.' });
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    setBusy(true);
    setNote(null);
    try {
      if (await refreshVerification()) setVerified(true);
      else setNote({ tone: 'bad', text: 'Naslov še ni potrjen. Odpri povezavo v e-pošti, nato poskusi znova.' });
    } catch (error) {
      console.error('Preverjanje ni uspelo:', error);
      setNote({ tone: 'bad', text: 'Preverjanje ni uspelo. Poskusi znova.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-b border-rp-line bg-rp-panel" role="region" aria-label={t('Potrditev e-pošte')}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-6">
        <p className="min-w-0 flex-1 basis-64 text-small text-rp-text">
          {t('Potrdi e-poštni naslov {email}. Povezavo smo poslali v tvoj nabiralnik.', { email: currentUser.email })}
          {note && (
            <span className={`mt-1 block ${note.tone === 'bad' ? 'text-rp-danger' : 'text-rp-success'}`} role={note.tone === 'bad' ? 'alert' : 'status'}>{t(note.text)}</span>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={check} disabled={busy} className="btn btn-sm btn-primary">{t('Preveri potrditev')}</button>
          <button type="button" onClick={resend} disabled={busy || cooldown} className="btn btn-sm">{t('Pošlji znova')}</button>
          <button
            type="button"
            onClick={() => { try { sessionStorage.setItem(LATER_KEY, '1'); } catch { /* hidden for now anyway */ } setLater(true); }}
            className="btn btn-sm btn-link"
          >
            {t('Pozneje')}
          </button>
        </div>
      </div>
    </div>
  );
}
