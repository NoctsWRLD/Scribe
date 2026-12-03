/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  collection, collectionGroup, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, where,
} from 'firebase/firestore';
import { db } from '../firebaseDb';
import { useAuth } from './AuthContext';
import { useSettings } from './SettingsContext';
import { useFriendRequests, useFriends, getDmChatId } from '../hooks/useChat';
import { useTasks } from '../hooks/useFirestore';
import { useExams } from '../hooks/useStudy';
import { useClasses } from '../hooks/useTogether';
import { schoolChatId } from '../utils/chatChannels';
import { normalizePreferences } from '../utils/preferences';
import { isChatUnread, notificationItems, toMillis } from '../utils/notifications';
import { getSlovenianDateKey } from '../utils/dates';
import { useI18n } from '../i18n';

const NotificationsContext = createContext(null);

function latestOf(snapshot) {
  const item = snapshot.docs[0];
  return item ? { id: item.id, senderId: item.data().senderId, senderName: item.data().senderName, text: item.data().text, at: item.data().timestamp } : null;
}

/**
 * One set of listeners for the whole signed-in app: mentions, private
 * messages, channel activity, friend requests and class posts, plus the
 * read state that says what is new. The bell, the sidebar badge and the chat
 * list all read from here.
 */
export function NotificationsProvider({ children }) {
  const { currentUser, userProfile } = useAuth();
  const { reminders } = useSettings();
  const { t } = useI18n();
  const location = useLocation();
  const uid = currentUser?.uid;
  const { friends } = useFriends();
  const { requests } = useFriendRequests();
  const { tasks } = useTasks();
  const { exams } = useExams();
  const { classes } = useClasses();
  const [reads, setReads] = useState({});
  const [mentions, setMentions] = useState([]);
  const [latest, setLatest] = useState({});
  const [classPosts, setClassPosts] = useState({});

  const school = userProfile?.school?.trim();
  const channelIds = useMemo(() => ['general', ...(school ? [schoolChatId(school)] : [])], [school]);
  const dmRooms = useMemo(() => friends.map((friend) => ({ chatId: getDmChatId(uid, friend.uid), name: friend.displayName })), [friends, uid]);
  const watchedKey = [...channelIds, ...dmRooms.map((room) => room.chatId)].join('|');

  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(doc(db, 'readState', uid), (snapshot) => setReads(snapshot.data({ serverTimestamps: 'estimate' }) || {}), (err) => console.error('readState:', err));
  }, [uid]);

  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(
      query(collectionGroup(db, 'messages'), where('mentions', 'array-contains', uid), orderBy('timestamp', 'desc'), limit(20)),
      (snapshot) => setMentions(snapshot.docs.map((item) => ({
        id: item.id, chatId: item.ref.parent.parent.id, senderId: item.data().senderId, senderName: item.data().senderName, text: item.data().text, at: item.data().timestamp,
      }))),
      (err) => console.error('mentions:', err),
    );
  }, [uid]);

  // The newest message of every channel and private chat, for unread dots.
  useEffect(() => {
    if (!uid || !watchedKey) return undefined;
    const stops = watchedKey.split('|').map((chatId) => onSnapshot(
      query(collection(db, 'chats', chatId, 'messages'), orderBy('timestamp', 'desc'), limit(1)),
      (snapshot) => setLatest((previous) => ({ ...previous, [chatId]: latestOf(snapshot) })),
      (err) => console.error(`latest ${chatId}:`, err),
    ));
    return () => stops.forEach((stop) => stop());
  }, [uid, watchedKey]);

  const classKey = classes.map((group) => `${group.id}:${group.name}`).join('|');
  useEffect(() => {
    if (!uid || !classKey) return undefined;
    const stops = classKey.split('|').map((entry) => {
      const [classId, ...nameParts] = entry.split(':');
      return onSnapshot(
        query(collection(db, 'classes', classId, 'items'), orderBy('createdAt', 'desc'), limit(5)),
        (snapshot) => setClassPosts((previous) => ({
          ...previous,
          [classId]: snapshot.docs.map((item) => ({ id: item.id, classId, className: nameParts.join(':'), ...item.data() })),
        })),
        (err) => console.error(`class posts ${classId}:`, err),
      );
    });
    return () => stops.forEach((stop) => stop());
  }, [uid, classKey]);

  const today = getSlovenianDateKey();
  const items = useMemo(() => {
    const todayStart = new Date(`${today}T00:00:00`).getTime();
    return notificationItems({
      uid,
      today,
      todayStart,
      reads,
      mentions,
      dms: dmRooms.map((room) => ({ ...room, latest: latest[room.chatId] })),
      requests,
      classPosts: Object.values(classPosts).flat().filter((post) => toMillis(post.createdAt) > Date.now() - 14 * 86400000),
      tasks,
      exams,
      warningDays: normalizePreferences(userProfile?.preferences).deadlineWarningDays,
    });
  }, [uid, today, reads, mentions, dmRooms, latest, requests, classPosts, tasks, exams, userProfile?.preferences]);

  const unreadChats = useMemo(() => {
    const set = new Set();
    for (const [chatId, message] of Object.entries(latest)) if (isChatUnread(message, reads.chats?.[chatId], uid)) set.add(chatId);
    for (const item of items) if (item.kind === 'mention' && item.unread) set.add(item.chatId);
    return set;
  }, [latest, reads, uid, items]);
  const mentionChats = useMemo(() => new Set(items.filter((item) => item.kind === 'mention' && item.unread).map((item) => item.chatId)), [items]);

  // Browser notifications for new mentions and private messages that arrive
  // while the student is elsewhere (another page, another tab, minimised).
  const announced = useRef(null);
  useEffect(() => {
    const fresh = items.filter((item) => item.unread && (item.kind === 'mention' || item.kind === 'dm'));
    if (announced.current === null) {
      announced.current = new Set(fresh.map((item) => item.id));
      return;
    }
    const viewing = location.pathname === '/chat' && !document.hidden ? new URLSearchParams(location.search).get('room') : null;
    for (const item of fresh) {
      if (announced.current.has(item.id)) continue;
      announced.current.add(item.id);
      if (!reminders || typeof Notification === 'undefined' || Notification.permission !== 'granted') continue;
      if (!document.hidden && location.pathname === '/chat' && (!viewing || viewing === item.chatId)) continue;
      const title = item.kind === 'mention' ? t('Omemba · {name}', { name: item.title }) : item.title;
      const options = { body: item.body, icon: `${import.meta.env.BASE_URL}scribe-icon.png`, tag: item.id, data: { path: item.to.replace(/^\//, '') } };
      navigator.serviceWorker?.getRegistration?.()
        .then((registration) => (registration ? registration.showNotification(title, options) : new Notification(title, options)))
        .catch((error) => console.warn('Obvestilo ni prikazano:', error));
    }
  }, [items, reminders, location, t]);

  const value = useMemo(() => ({
    items,
    unreadCount: items.filter((item) => item.unread).length,
    unreadChats,
    mentionChats,
    latest,
    markChatRead(chatId) {
      if (!uid || (!isChatUnread(latest[chatId], reads.chats?.[chatId], uid) && !mentionChats.has(chatId))) return;
      setDoc(doc(db, 'readState', uid), { uid, chats: { [chatId]: serverTimestamp() } }, { merge: true })
        .catch((error) => console.error('Branje ni shranjeno:', error));
    },
    markSeen() {
      if (!uid) return;
      setDoc(doc(db, 'readState', uid), { uid, seenAt: serverTimestamp() }, { merge: true })
        .catch((error) => console.error('Branje ni shranjeno:', error));
    },
  }), [items, unreadChats, mentionChats, latest, reads, uid]);

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  return useContext(NotificationsContext) || {
    items: [], unreadCount: 0, unreadChats: new Set(), mentionChats: new Set(), latest: {}, markChatRead() {}, markSeen() {},
  };
}
