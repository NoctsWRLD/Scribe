import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../contexts/NotificationsContext';
import { BellIcon, ChatIcon, ExamIcon, SchoolIcon, TaskIcon, UsersIcon } from './icons';
import { formatDate, getSlovenianDateKey } from '../utils/dates';
import { useI18n } from '../i18n';

const ICONS = { mention: ChatIcon, dm: ChatIcon, friend: UsersIcon, class: SchoolIcon, exam: ExamIcon, task: TaskIcon, late: TaskIcon };

/** The bell: a count of what is new, and a list that opens below (or above) it. */
export default function NotificationBell({ placement = 'down' }) {
  const { t, tn, localeTag } = useI18n();
  const { items, unreadCount, markSeen } = useNotifications();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const dayForms = { one: t('dan'), two: t('dneva'), few: t('dnevi'), other: t('dni') };

  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function toggle() {
    // Opening the list counts as seeing the warnings, requests and class posts; chats stay new until opened.
    if (!open && unreadCount) markSeen();
    setOpen(!open);
  }

  function when(days) {
    if (days < 0) return t('zamuja');
    if (days === 0) return t('danes');
    if (days === 1) return t('jutri');
    return t('čez {count}', { count: tn(days, dayForms) });
  }

  function describe(item) {
    switch (item.kind) {
      case 'mention': return [t('Omemba · {name}', { name: item.title }), item.body];
      case 'dm': return [item.title, item.body];
      case 'friend': return [t('{name} te želi dodati med prijatelje', { name: item.title }), null];
      case 'class': return [t('Nova objava v razredu: {title}', { title: item.title }), item.body];
      case 'exam': return [t('Preverjanje {when}: {title}', { when: when(item.days), title: item.title }), formatDate(item.date, { weekday: 'long', day: 'numeric', month: 'long' }, localeTag)];
      case 'late': return [t('Rok je zamujen: {title}', { title: item.title }), formatDate(item.date, { day: 'numeric', month: 'long' }, localeTag)];
      default: return [t('Rok {when}: {title}', { when: when(item.days), title: item.title }), null];
    }
  }

  const timeFormat = new Intl.DateTimeFormat(localeTag, { timeZone: 'Europe/Ljubljana', hour: '2-digit', minute: '2-digit' });
  function stamp(item) {
    if (!['mention', 'dm', 'friend', 'class'].includes(item.kind) || !item.at) return null;
    const date = new Date(item.at);
    return getSlovenianDateKey(date) === getSlovenianDateKey() ? timeFormat.format(date) : formatDate(getSlovenianDateKey(date), { day: 'numeric', month: 'short' }, localeTag);
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={unreadCount ? t('Obvestila, novih: {count}', { count: unreadCount }) : t('Obvestila')}
        className="btn btn-icon relative border-transparent bg-transparent"
      >
        <BellIcon className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="tnum absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rp-accent px-1 text-caption font-bold text-rp-accent-ink" aria-hidden="true">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div
          role="region"
          aria-label={t('Obvestila')}
          className={`floating modal-pop z-50 p-1.5 ${
            placement === 'left'
              ? 'absolute left-0 top-full mt-2 w-[min(22rem,calc(100vw-2rem))]'
              : 'fixed inset-x-4 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[22rem]'
          }`}
        >
          <p className="px-3 pb-1 pt-2 text-subtitle text-rp-text">{t('Obvestila')}</p>
          {items.length === 0 ? (
            <p className="px-3 py-4 text-body text-rp-muted">{t('Nič novega. Tukaj se pokažejo omembe, sporočila in opozorila pred roki.')}</p>
          ) : (
            <ul className="max-h-[min(28rem,70vh)] overflow-y-auto">
              {items.map((item) => {
                const Icon = ICONS[item.kind] || BellIcon;
                const [title, body] = describe(item);
                return (
                  <li key={item.id}>
                    <Link to={item.to} onClick={() => setOpen(false)} className="flex gap-3 px-3 py-2.5 transition-colors hover:bg-rp-overlay">
                      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${item.kind === 'late' ? 'text-rp-danger' : item.unread ? 'text-rp-accent' : 'text-rp-muted'}`} />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-body ${item.unread ? 'font-semibold text-rp-text' : 'text-rp-subtle'}`}>{title}</span>
                        {body && <span className="line-clamp-2 block text-small text-rp-muted">{body}</span>}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        {stamp(item) && <span className="mono text-caption text-rp-muted">{stamp(item)}</span>}
                        {item.unread && <span className="h-2 w-2 rounded-full bg-rp-accent" aria-label={t('novo')} />}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Link to="/settings#ucenje" onClick={() => setOpen(false)} className="link-signal mx-3 my-2 inline-block">{t('Nastavitve obvestil')}</Link>
        </div>
      )}
    </div>
  );
}
