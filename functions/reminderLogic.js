function dateOffset(dateKey, days) {
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function localDateTime(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    hour: Number(values.hour),
    minute: Number(values.minute),
  };
}

export function inReminderWindow({ hour, minute }) {
  return hour === 8 && minute < 20;
}

export function dueReminderItems({ tasks, exams, today, warningDays = 2 }) {
  const tomorrow = dateOffset(today, 1);
  const throughExamWarning = dateOffset(today, warningDays);
  return [
    ...tasks.filter((task) => !task.completed && task.dueDate >= today && task.dueDate <= tomorrow)
      .map((task) => ({ id: `task-${task.id}-${task.dueDate}`, kind: 'task', title: task.title, date: task.dueDate, path: 'tasks' })),
    ...exams.filter((exam) => exam.date >= today && exam.date <= throughExamWarning)
      .map((exam) => ({ id: `exam-${exam.id}-${exam.date}`, kind: 'exam', title: exam.title, date: exam.date, path: 'exams' })),
  ];
}
