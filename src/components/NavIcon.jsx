import {
  BoltIcon,
  BookIcon,
  CalendarIcon,
  CardIcon,
  CheckIcon,
  ChatIcon,
  ClockIcon,
  ExamIcon,
  GearIcon,
  HomeIcon,
  NoteIcon,
  RouteIcon,
  SchoolIcon,
  SparkIcon,
  TaskIcon,
  UserIcon,
  UsersIcon,
} from './icons';

const ICONS = {
  home: HomeIcon,
  task: TaskIcon,
  exam: ExamIcon,
  card: CardIcon,
  calendar: CalendarIcon,
  clock: ClockIcon,
  book: BookIcon,
  chat: ChatIcon,
  users: UsersIcon,
  user: UserIcon,
  gear: GearIcon,
  note: NoteIcon,
  spark: SparkIcon,
  grade: CheckIcon,
  school: SchoolIcon,
  bolt: BoltIcon,
  route: RouteIcon,
};

export default function NavIcon({ name, className = 'h-4.5 w-4.5' }) {
  const Icon = ICONS[name] || TaskIcon;
  return <Icon className={className} />;
}
