import { createContext, useContext, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { useI18n } from '../i18n';
import SpotlightTour from '../components/SpotlightTour';

const TourContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export function useTour() {
  return useContext(TourContext);
}

/**
 * The walkthrough. A step without a selector is centred; the rest point at
 * `data-tour` targets that exist once the shell has rendered.
 *
 * A new account carries `onboardingDone: false`, so the guide opens by itself
 * once; closing it (or skipping) writes the flag.
 */
export function TourProvider({ children }) {
  const { t } = useI18n();
  const { userProfile, completeOnboarding } = useAuth();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  // A rerun from Settings starts at the first step again.
  const [session, setSession] = useState(0);

  const steps = useMemo(() => [
    {
      title: t('Dobrodošel v Scribe'),
      body: t('Kratek sprehod skozi glavne dele. Predmeti, naloge, kartice in fokus so na enem mestu.'),
    },
    {
      selector: '[data-tour="nav-desktop"], #mobile-menu-button',
      title: t('Meni vodi po aplikaciji'),
      body: t('V meniju preklopiš med učenjem, urnikom in klepetom. Na telefonu ga odpreš s to tipko.'),
    },
    {
      selector: '[data-tour="dash-primary"]',
      title: t('Začni z eno nalogo'),
      body: t('Tu dodaš nalogo ali predmet. Naloge so vedno povezane s predmetom, zato začni s predmetom.'),
    },
    {
      selector: '[data-tour="focus"]',
      title: t('Dvajset minut fokusa'),
      body: t('Zaženi časovnik in delaj samo eno stvar. Seje seštejejo tvoj teden.'),
    },
    {
      title: t('Vodič ostane pri roki'),
      body: t('Ta sprehod lahko kadarkoli ponoviš v Nastavitvah, pod »Vodič«.'),
    },
  ], [t]);

  const autoOpen = !seen && userProfile?.onboardingDone === false;

  function close() {
    setOpen(false);
    setSeen(true);
    completeOnboarding().catch((error) => console.error('Vodič ni bil shranjen:', error));
  }

  function openTour() {
    setSession((value) => value + 1);
    setOpen(true);
  }

  return (
    <TourContext.Provider value={{ openTour }}>
      {children}
      <SpotlightTour key={session} isOpen={open || autoOpen} steps={steps} onClose={close} />
    </TourContext.Provider>
  );
}
