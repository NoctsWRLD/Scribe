import { useEffect, useState } from 'react';
import Modal from './Modal';
import { useI18n } from '../i18n';

/**
 * The app's own confirm and alert, instead of the browser's grey boxes.
 * They are plain functions returning promises, so hooks and services can use
 * them too: `if (await confirmDialog({ title })) remove()`.
 * Text may be a Slovenian source key; the host translates it.
 */
let show = null;

function open(dialog, fallback) {
  // No host mounted (tests): fall back to the browser so nothing hangs.
  return new Promise((resolve) => (show ? show({ ...dialog, resolve }) : resolve(fallback())));
}

/** Resolves true when confirmed. Destructive by default (red button, "Izbriši"). */
// eslint-disable-next-line react-refresh/only-export-components
export function confirmDialog({ title, message, confirmLabel, danger = true }) {
  return open({ kind: 'confirm', title, message, confirmLabel, danger }, () => window.confirm(title));
}

// eslint-disable-next-line react-refresh/only-export-components
export function alertDialog({ title, message }) {
  return open({ kind: 'alert', title, message }, () => window.alert(title));
}

export default function DialogHost() {
  const { t } = useI18n();
  const [queue, setQueue] = useState([]);
  const dialog = queue[0];

  useEffect(() => {
    show = (next) => setQueue((previous) => [...previous, next]);
    return () => { show = null; };
  }, []);

  function close(result) {
    dialog.resolve(result);
    setQueue((previous) => previous.slice(1));
  }

  if (!dialog) return null;
  const isConfirm = dialog.kind === 'confirm';
  const message = dialog.message ?? (isConfirm && dialog.danger ? 'Tega ni mogoče razveljaviti.' : null);

  return (
    <Modal
      isOpen
      size="sm"
      onClose={() => close(false)}
      title={t(dialog.title)}
      description={message ? t(message) : undefined}
      footer={isConfirm ? (
        <>
          <button type="button" onClick={() => close(false)} className="btn">{t('Prekliči')}</button>
          <button type="button" onClick={() => close(true)} className={`btn ${dialog.danger ? 'btn-danger' : 'btn-primary'}`}>
            {t(dialog.confirmLabel || 'Izbriši')}
          </button>
        </>
      ) : (
        <button type="button" onClick={() => close(true)} className="btn btn-primary">{t('V redu')}</button>
      )}
    />
  );
}
