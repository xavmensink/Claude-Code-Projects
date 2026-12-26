// People: several people can use the app on one device, each with completely
// separate data (exercises, templates, history, PRs, settings, plan…).
//
// The original data keeps its original localStorage keys and becomes the first
// person ("Me"), so nothing existing has to be migrated. Everyone else's keys
// get a "gtp_<id>_" prefix.

export interface Person {
  id: string;
  name: string;
}

export const DEFAULT_PERSON_ID = 'p1';

const PEOPLE_KEY = 'gt_people';
const ACTIVE_KEY = 'gt_active_person';

// One-off seed / migration markers. A new person gets all of them pre-set so
// they start clean: no pre-made templates and no conversion of old data.
// Every seed or migration flag in storage.ts must be listed here.
export const FLAGS = {
  JN_FUNDAMENTALS: 'gt_seeded_jn_fundamentals_v1',
  JN_SPLIT: 'gt_seeded_jn_split_v1',
  ABC_SPLIT: 'gt_seeded_abc_split_v1',
  DB_PERHAND: 'gt_migrated_db_perhand_v1',
} as const;

// Belong to the device, not to a person (push setup and the running rest timer)
const DEVICE_KEYS = new Set([
  PEOPLE_KEY, ACTIVE_KEY, 'gt_push_server', 'gt_push_sub', 'gt_vapid_pub', 'gt_timer_end', 'gt_timer_total',
]);

const prefixFor = (id: string) => `gtp_${id}_`;

function readPeople(): Person[] {
  try {
    const raw = localStorage.getItem(PEOPLE_KEY);
    const list = raw ? JSON.parse(raw) : null;
    if (Array.isArray(list) && list.length > 0) return list as Person[];
  } catch { /* fall through */ }
  return [{ id: DEFAULT_PERSON_ID, name: 'Me' }];
}

function writePeople(list: Person[]): void {
  localStorage.setItem(PEOPLE_KEY, JSON.stringify(list));
}

export function getPeople(): Person[] {
  const list = readPeople();
  // The original person must always exist
  return list.some(p => p.id === DEFAULT_PERSON_ID)
    ? list
    : [{ id: DEFAULT_PERSON_ID, name: 'Me' }, ...list];
}

// Switching reloads the page, so the active person is read once and cached
let activeId: string | null = null;

export function getActivePersonId(): string {
  if (activeId === null) {
    const stored = localStorage.getItem(ACTIVE_KEY);
    activeId = stored && getPeople().some(p => p.id === stored) ? stored : DEFAULT_PERSON_ID;
  }
  return activeId;
}

export function getActivePerson(): Person {
  const id = getActivePersonId();
  return getPeople().find(p => p.id === id) ?? { id: DEFAULT_PERSON_ID, name: 'Me' };
}

// The localStorage key for a piece of a person's data
export function pkey(key: string, personId: string = getActivePersonId()): string {
  return personId === DEFAULT_PERSON_ID ? key : `${prefixFor(personId)}${key}`;
}

export function personSlug(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'person';
}

export function addPerson(
  name: string,
  copyTemplatesFrom?: string,
): { person?: Person; error?: string } {
  const clean = name.trim().slice(0, 30);
  if (!clean) return { error: 'Enter a name.' };
  const people = getPeople();
  if (people.some(p => p.name.trim().toLowerCase() === clean.toLowerCase())) {
    return { error: `There is already someone called "${clean}".` };
  }

  let id = '';
  do { id = `p${Math.random().toString(36).slice(2, 8)}`; } while (people.some(p => p.id === id));

  Object.values(FLAGS).forEach(flag => localStorage.setItem(pkey(flag, id), '1'));

  if (copyTemplatesFrom) {
    const templates = localStorage.getItem(pkey('gt_templates', copyTemplatesFrom));
    if (templates) localStorage.setItem(pkey('gt_templates', id), templates);
  }

  const person = { id, name: clean };
  writePeople([...people, person]);
  return { person };
}

export function renamePerson(id: string, name: string): string | null {
  const clean = name.trim().slice(0, 30);
  if (!clean) return 'Enter a name.';
  const people = getPeople();
  if (people.some(p => p.id !== id && p.name.trim().toLowerCase() === clean.toLowerCase())) {
    return `There is already someone called "${clean}".`;
  }
  writePeople(people.map(p => p.id === id ? { ...p, name: clean } : p));
  return null;
}

// The caller reloads the page afterwards so every screen re-reads its data
export function switchPerson(id: string): boolean {
  if (!getPeople().some(p => p.id === id)) return false;
  localStorage.setItem(ACTIVE_KEY, id);
  activeId = id;
  // The rest timer is shared by the device — don't let it leak between people
  localStorage.removeItem('gt_timer_end');
  localStorage.removeItem('gt_timer_total');
  return true;
}

function removePersonKeys(id: string): void {
  const doomed: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    const belongs = id === DEFAULT_PERSON_ID
      ? k.startsWith('gt_') && !DEVICE_KEYS.has(k)
      : k.startsWith(prefixFor(id));
    if (belongs) doomed.push(k);
  }
  doomed.forEach(k => localStorage.removeItem(k));
}

// Wipes one person's data. Everyone else, and the device's push setup, are untouched.
export function clearPersonData(id: string): void {
  removePersonKeys(id);
  // Anyone but the original starts empty again rather than getting the pre-made templates back
  if (id !== DEFAULT_PERSON_ID) Object.values(FLAGS).forEach(flag => localStorage.setItem(pkey(flag, id), '1'));
}

export function deletePerson(id: string): string | null {
  if (id === DEFAULT_PERSON_ID) return "The original person can't be deleted. Use Clear All Data to reset them.";
  const people = getPeople();
  if (!people.some(p => p.id === id)) return 'Person not found.';
  removePersonKeys(id);
  writePeople(people.filter(p => p.id !== id));
  if (getActivePersonId() === id) switchPerson(DEFAULT_PERSON_ID);
  return null;
}
