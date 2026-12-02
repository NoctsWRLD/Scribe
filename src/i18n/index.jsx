import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { app } from '../firebase';
import { DEFAULT_LOCALE, getLocale, isLocale, normalizeLocale, resolveLocale } from './locales';
import { translate } from './messages';
import { counted, nounForm } from './plural';

const STORAGE_KEY = 'scribe.locale';
const I18nContext = createContext(null);

function readStoredLocale() {
  try {
    const stored = normalizeLocale(localStorage.getItem(STORAGE_KEY));
    if (stored) return stored;
  } catch {
    // Private mode can block storage; Slovenian still applies.
  }
  // Scribe is a Slovenian service: a first visit is in Slovenian whatever the
  // browser language is. The visitor can switch in the header.
  return DEFAULT_LOCALE;
}

/**
 * Language state.
 *
 * The choice lives in this browser immediately and on the account as a
 * convenience; the page renders before either write completes.
 */
export function I18nProvider({ children }) {
  const { currentUser, userProfile } = useAuth();
  const currentUid = currentUser?.uid;
  const [local, setLocal] = useState(readStoredLocale);
  const [selection, setSelection] = useState(null);

  // An explicit choice takes effect immediately, even before the account write
  // returns its updated profile. A selection from another account is ignored.
  const locale = resolveLocale(selection, currentUid, userProfile?.locale, local);

  const meta = getLocale(locale);

  useEffect(() => {
    document.documentElement.lang = meta.htmlLang;
  }, [meta.htmlLang]);

  // The browser's own form messages ("Please fill in this field") follow the
  // browser language, not the app's. Replace them in every form.
  useEffect(() => {
    const t = (key, params) => translate(locale, key, params);
    function onInvalid(event) {
      const field = event.target;
      const v = field?.validity;
      if (!v || !field.setCustomValidity) return;
      let message = t('Preveri to polje.');
      if (v.valueMissing) {
        message = field.type === 'checkbox' ? t('Označi to polje, če želiš nadaljevati.')
          : field.type === 'radio' ? t('Izberi eno možnost.')
            : t('Izpolni to polje.');
      } else if (v.typeMismatch && field.type === 'email') message = t('Vpiši veljaven e-poštni naslov.');
      else if (v.tooShort) message = t('Vpiši vsaj {count} znakov.', { count: field.minLength });
      else if (v.rangeUnderflow) message = t('Najmanjša vrednost je {value}.', { value: field.min });
      else if (v.rangeOverflow) message = t('Največja vrednost je {value}.', { value: field.max });
      field.setCustomValidity(message);
    }
    function onEdit(event) {
      event.target?.setCustomValidity?.('');
      // A radio group shares one validity; clear the whole group.
      if (event.target?.type === 'radio' && event.target.form && event.target.name) {
        for (const radio of event.target.form.querySelectorAll(`input[type="radio"][name="${CSS.escape(event.target.name)}"]`)) radio.setCustomValidity('');
      }
    }
    document.addEventListener('invalid', onInvalid, true);
    document.addEventListener('input', onEdit, true);
    document.addEventListener('change', onEdit, true);
    return () => {
      document.removeEventListener('invalid', onInvalid, true);
      document.removeEventListener('input', onEdit, true);
      document.removeEventListener('change', onEdit, true);
    };
  }, [locale]);

  const setLocale = useCallback(
    async (next) => {
      if (!isLocale(next)) return;
      setSelection({ uid: currentUid ?? null, locale: next });
      setLocal(next);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // The session still uses the language.
      }
      if (!currentUid) return;
      try {
        const { doc, getFirestore, updateDoc } = await import('firebase/firestore');
        const db = app ? getFirestore(app) : null;
        if (!db) return;
        await updateDoc(doc(db, 'users', currentUid), { locale: next });
      } catch (error) {
        // The language is already applied in this browser.
        console.warn('Shranjevanje jezika v račun ni uspelo.', error);
      }
    },
    [currentUid],
  );

  const value = useMemo(() => {
    const t = (key, params) => translate(locale, key, params);
    return {
      locale,
      localeMeta: meta,
      localeTag: meta.tag,
      t,
      tn: (count, forms) => counted(count, forms, meta.tag),
      noun: (count, forms) => nounForm(count, forms, meta.tag),
      setLocale,
    };
  }, [locale, meta, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  const context = useContext(I18nContext);
  if (context) return context;
  // A component rendered outside the provider (a test, a story) still gets
  // readable Slovenian rather than a crash.
  return {
    locale: DEFAULT_LOCALE,
    localeMeta: getLocale(DEFAULT_LOCALE),
    localeTag: getLocale(DEFAULT_LOCALE).tag,
    t: (key, params) => translate(DEFAULT_LOCALE, key, params),
    tn: (count, forms) => counted(count, forms, getLocale(DEFAULT_LOCALE).tag),
    noun: (count, forms) => nounForm(count, forms, getLocale(DEFAULT_LOCALE).tag),
    setLocale: async () => {},
  };
}
