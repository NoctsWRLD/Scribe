import { useState, useEffect, useMemo } from 'react';
import { alertDialog } from '../components/Dialogs';
import {
  collection, query, where,
  onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, writeBatch, setDoc,
} from 'firebase/firestore';
import { db } from '../firebaseDb';
import { useAuth } from '../contexts/AuthContext';

function reportWriteError(action, error) {
  console.error(`${action} failed:`, error);
  alertDialog({ title: 'Shranjevanje ni uspelo', message: 'Preveri povezavo in poskusi znova.' });
}

function useUserCollection(name) {
  const { currentUser } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!currentUser) return;
    const q = query(collection(db, name), where('uid', '==', currentUser.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setError(null);
        setLoading(false);
      },
      (err) => {
        console.error(`${name} error:`, err);
        setError('Podatki se naložijo z napako. Preveri povezavo in poskusi znova.');
        setLoading(false);
      },
    );
    return unsub;
  }, [currentUser, name]);

  return { items, loading, error };
}

/* Preverjanja: { title, subjectId, date: 'YYYY-MM-DD', uid, createdAt } */
export function useExams() {
  const { currentUser } = useAuth();
  const { items: raw, loading, error } = useUserCollection('exams');
  const exams = useMemo(() => [...raw].sort((a, b) => (a.date || '').localeCompare(b.date || '')), [raw]);

  async function addExam(data) {
    try {
      const created = await addDoc(collection(db, 'exams'), { ...data, uid: currentUser.uid, createdAt: serverTimestamp() });
      return created.id;
    } catch (err) { reportWriteError('Adding exam', err); return null; }
  }
  async function updateExam(id, data) {
    try { await updateDoc(doc(db, 'exams', id), data); }
    catch (err) { reportWriteError('Updating exam', err); }
  }
  async function deleteExam(id) {
    try { await deleteDoc(doc(db, 'exams', id)); }
    catch (err) { reportWriteError('Deleting exam', err); }
  }
  return { exams, loading, error, addExam, updateExam, deleteExam };
}

/* Calendar events: { title, date, startTime, description, uid, createdAt } */
export function useScheduleEvents() {
  const { currentUser } = useAuth();
  const { items: raw, loading, error } = useUserCollection('scheduleEvents');
  const events = useMemo(
    () => [...raw].sort((a, b) => `${a.date || ''}${a.startTime || ''}`.localeCompare(`${b.date || ''}${b.startTime || ''}`)),
    [raw],
  );

  async function addEvent(data) {
    try {
      const created = await addDoc(collection(db, 'scheduleEvents'), { ...data, uid: currentUser.uid, createdAt: serverTimestamp() });
      return created.id;
    } catch (err) { reportWriteError('Adding schedule event', err); return null; }
  }
  async function updateEvent(id, data) {
    try { await updateDoc(doc(db, 'scheduleEvents', id), data); }
    catch (err) { reportWriteError('Updating schedule event', err); }
  }
  async function deleteEvent(id) {
    try { await deleteDoc(doc(db, 'scheduleEvents', id)); }
    catch (err) { reportWriteError('Deleting schedule event', err); }
  }
  return { events, loading, error, addEvent, updateEvent, deleteEvent };
}

/* Kartice: { subjectId, front, back, known, uid, createdAt, noteId? } */
export function useFlashcards() {
  const { currentUser } = useAuth();
  const { items: rawCards, loading, error } = useUserCollection('flashcards');
  const cards = useMemo(
    () => [...rawCards].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
    [rawCards],
  );

  async function addCard(data) {
    try {
      const created = await addDoc(collection(db, 'flashcards'), { ...data, known: false, uid: currentUser.uid, createdAt: serverTimestamp() });
      return created.id;
    } catch (err) { reportWriteError('Adding card', err); return null; }
  }
  async function updateCard(id, data) {
    try { await updateDoc(doc(db, 'flashcards', id), data); }
    catch (err) { reportWriteError('Updating card', err); }
  }
  async function deleteCard(id) {
    try { await deleteDoc(doc(db, 'flashcards', id)); }
    catch (err) { reportWriteError('Deleting card', err); }
  }
  /** Several cards at once (from a note): all are written, or none. */
  async function addCards(list) {
    try {
      const batch = writeBatch(db);
      for (const data of list) {
        batch.set(doc(collection(db, 'flashcards')), { ...data, known: false, uid: currentUser.uid, createdAt: serverTimestamp() });
      }
      await batch.commit();
      return true;
    } catch (err) { reportWriteError('Adding cards', err); return false; }
  }
  /** A whole folder of cards; Firestore batches hold at most 500 writes. */
  async function deleteCards(ids) {
    try {
      for (let start = 0; start < ids.length; start += 500) {
        const batch = writeBatch(db);
        for (const id of ids.slice(start, start + 500)) batch.delete(doc(db, 'flashcards', id));
        await batch.commit();
      }
    } catch (err) { reportWriteError('Deleting cards', err); }
  }
  return { cards, loading, error, addCard, addCards, updateCard, deleteCard, deleteCards };
}

/* Fokus: { minutes, mode: 'focus'|'break', day: 'YYYY-MM-DD', uid, createdAt } */
export function useFocusSessions() {
  const { currentUser } = useAuth();
  const { items: sessions, loading, error } = useUserCollection('focusSessions');

  async function logSession({ minutes, mode, day }) {
    try {
      await addDoc(collection(db, 'focusSessions'), { minutes, mode, day, uid: currentUser.uid, createdAt: serverTimestamp() });
    } catch (err) { reportWriteError('Logging focus session', err); }
  }
  return { sessions, loading, error, logSession };
}

/* Zapiski: { title, subjectId, content, source, uid, createdAt } */
export function useNotes() {
  const { currentUser } = useAuth();
  const { items: raw, loading, error } = useUserCollection('notes');
  const notes = useMemo(
    () => [...raw].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
    [raw],
  );

  async function addNote(data) {
    try {
      const created = await addDoc(collection(db, 'notes'), { ...data, uid: currentUser.uid, createdAt: serverTimestamp() });
      return created.id;
    } catch (err) { reportWriteError('Adding note', err); return null; }
  }
  async function updateNote(id, data) {
    try { await updateDoc(doc(db, 'notes', id), data); return true; }
    catch (err) { reportWriteError('Updating note', err); return false; }
  }
  async function deleteNote(id) {
    try { await deleteDoc(doc(db, 'notes', id)); }
    catch (err) { reportWriteError('Deleting note', err); }
  }
  return { notes, loading, error, addNote, updateNote, deleteNote };
}

/* Ocene: { subjectId, value: 1–5, kind: 'pisna'|'ustna'|'drugo', date: 'YYYY-MM-DD', uid, createdAt } */
export function useGrades() {
  const { currentUser } = useAuth();
  const { items: raw, loading, error } = useUserCollection('grades');
  const grades = useMemo(() => [...raw].sort((a, b) => (a.date || '').localeCompare(b.date || '')), [raw]);

  async function addGrade(data) {
    try {
      await addDoc(collection(db, 'grades'), { ...data, uid: currentUser.uid, createdAt: serverTimestamp() });
      return true;
    } catch (err) { reportWriteError('Adding grade', err); return false; }
  }
  async function deleteGrade(id) {
    try { await deleteDoc(doc(db, 'grades', id)); }
    catch (err) { reportWriteError('Deleting grade', err); }
  }
  return { grades, loading, error, addGrade, deleteGrade };
}

/* Quiz history: { subjectId, noteId, title, score, total, missed, uid, createdAt } */
export function useQuizAttempts() {
  const { currentUser } = useAuth();
  const { items, loading, error } = useUserCollection('quizAttempts');
  const attempts = useMemo(
    () => [...items].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
    [items],
  );

  async function addQuizAttempt(data) {
    try {
      await addDoc(collection(db, 'quizAttempts'), {
        ...data,
        uid: currentUser.uid,
        createdAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      reportWriteError('Saving quiz result', err);
      return false;
    }
  }

  return { attempts, loading, error, addQuizAttempt };
}

/* Učni načrt: plans/{uid} = { uid, days: [{ date, items: [{ subject, kind, minutes, text, done }] }], minutesPerDay, updatedAt } */
export function usePlan() {
  const { currentUser } = useAuth();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) return undefined;
    return onSnapshot(
      doc(db, 'plans', currentUser.uid),
      (snapshot) => {
        setPlan(snapshot.exists() ? snapshot.data() : null);
        setLoading(false);
      },
      (err) => {
        console.error('plan error:', err);
        setLoading(false);
      },
    );
  }, [currentUser]);

  async function savePlan(days, minutesPerDay) {
    try {
      await setDoc(doc(db, 'plans', currentUser.uid), { uid: currentUser.uid, days, minutesPerDay, updatedAt: serverTimestamp() });
      return true;
    } catch (err) { reportWriteError('Saving plan', err); return false; }
  }

  async function toggleItem(date, index) {
    const days = plan.days.map((day) => (day.date !== date ? day : {
      ...day,
      items: day.items.map((item, position) => (position === index ? { ...item, done: !item.done } : item)),
    }));
    await savePlan(days, plan.minutesPerDay);
  }

  return { plan, loading, savePlan, toggleItem };
}
