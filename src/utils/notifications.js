import { addDaysToDateKey, daysBetweenDateKeys } from './dates';

/** Firestore Timestamp, Date or millis → millis (0 when missing). */
export function toMillis(value) {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (value.toMillis) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return 0;
}

/** A chat is unread when its newest message is from someone else and newer than the last visit. */
export function isChatUnread(latest, readAt, uid) {
  return Boolean(latest && latest.senderId !== uid && toMillis(latest.at) > toMillis(readAt));
}

/**
 * Everything the bell lists, newest and unread first. Chat items stay unread
 * until the chat is opened; the rest until the list itself is opened.
 */
export function notificationItems({
  uid, today, todayStart, reads = {}, mentions = [], dms = [], requests = [], classPosts = [], tasks = [], exams = [], warningDays = 3,
}) {
  const chats = reads.chats || {};
  const seenAt = toMillis(reads.seenAt);
  const items = [];

  for (const mention of mentions) {
    if (mention.senderId === uid) continue;
    items.push({
      id: `mention-${mention.id}`, kind: 'mention', chatId: mention.chatId, title: mention.senderName, body: mention.text,
      at: toMillis(mention.at), unread: toMillis(mention.at) > toMillis(chats[mention.chatId]), to: `/chat?room=${mention.chatId}`,
    });
  }
  for (const dm of dms) {
    if (!dm.latest || dm.latest.senderId === uid) continue;
    items.push({
      id: `dm-${dm.chatId}-${dm.latest.id}`, kind: 'dm', chatId: dm.chatId, title: dm.name, body: dm.latest.text,
      at: toMillis(dm.latest.at), unread: isChatUnread(dm.latest, chats[dm.chatId], uid), to: `/chat?room=${dm.chatId}`,
    });
  }
  for (const request of requests) {
    items.push({
      id: `friend-${request.id}`, kind: 'friend', title: request.fromName, at: toMillis(request.createdAt),
      unread: toMillis(request.createdAt) > seenAt, to: '/friends',
    });
  }
  for (const post of classPosts) {
    if (post.authorUid === uid) continue;
    items.push({
      id: `class-${post.classId}-${post.id}`, kind: 'class', title: post.title, body: `${post.className} · ${post.authorName}`, date: post.date,
      at: toMillis(post.createdAt), unread: toMillis(post.createdAt) > seenAt, to: '/classes',
    });
  }
  // Warnings: tests within the chosen number of days, homework due by tomorrow or already late.
  const reminderUnread = seenAt < todayStart;
  for (const exam of exams) {
    const days = daysBetweenDateKeys(exam.date, today);
    if (days < 0 || days > warningDays) continue;
    items.push({ id: `exam-${exam.id}-${today}`, kind: 'exam', title: exam.title, days, date: exam.date, at: todayStart, unread: reminderUnread, to: '/exams' });
  }
  for (const task of tasks) {
    if (task.completed || !task.dueDate || task.dueDate > addDaysToDateKey(today, 1)) continue;
    items.push({
      id: `task-${task.id}-${today}`, kind: task.dueDate < today ? 'late' : 'task', title: task.title, days: daysBetweenDateKeys(task.dueDate, today),
      date: task.dueDate, at: todayStart, unread: reminderUnread, to: '/tasks',
    });
  }

  return items.sort((a, b) => Number(b.unread) - Number(a.unread) || b.at - a.at).slice(0, 40);
}
