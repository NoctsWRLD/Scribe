import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSeo } from '../hooks/useSeo';
import { getPageTitle } from '../utils/pageTitles';
import { useI18n } from '../i18n';
import SideNav from './SideNav';
import TopBar from './TopBar';
import { useReminders } from '../hooks/useReminders';
import { NotificationsProvider } from '../contexts/NotificationsContext';
import VerifyEmailBanner from './VerifyEmailBanner';
import { TourProvider } from '../contexts/TourContext';
import SearchCommand from './SearchCommand';

export default function AppShell({ children }) {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const { t } = useI18n();
  useReminders();
  const isChat = location.pathname === '/chat';

  useSeo({ title: t(getPageTitle(location.pathname)), path: location.pathname });

  useEffect(() => {
    function onKey(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const setStatus = () => setOnline(navigator.onLine);
    window.addEventListener('online', setStatus);
    window.addEventListener('offline', setStatus);
    return () => {
      window.removeEventListener('online', setStatus);
      window.removeEventListener('offline', setStatus);
    };
  }, []);

  return (
    <TourProvider>
      <NotificationsProvider>
        <div className={`flex bg-rp-canvas ${isChat ? 'h-dvh overflow-hidden' : 'min-h-dvh'}`}>
          <a
            href="#main-content"
            className="sr-only z-[100] bg-rp-accent px-4 py-2 font-semibold text-rp-accent-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
          >
            {t('Preskoči na vsebino')}
          </a>
          <SideNav
            pathname={location.pathname}
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            onOpenSearch={() => setSearchOpen(true)}
          />
          <div className={`flex min-w-0 flex-1 flex-col lg:ml-60 ${isChat ? 'h-dvh' : 'min-h-dvh'}`}>
            <TopBar onOpenMenu={() => setMenuOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
            <VerifyEmailBanner />
            {!online && (
              <p className="border-b border-rp-line bg-rp-warn-fill/10 px-4 py-2 text-small text-rp-warn" role="status">
                {t('Si brez povezave. Nekateri podatki bodo posodobljeni, ko bo povezava nazaj.')}
              </p>
            )}
            <main
              id="main-content"
              className={isChat
                ? 'mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col'
                : 'mx-auto w-full max-w-6xl flex-1 px-4 pb-8 pt-6 md:px-6 md:pb-10 md:pt-8 lg:pt-12'}
            >
              {children}
            </main>
            <SearchCommand isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
          </div>
        </div>
      </NotificationsProvider>
    </TourProvider>
  );
}
