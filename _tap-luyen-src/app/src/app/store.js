// Everything is stored on the phone (localStorage). A JSON backup file can be exported and imported.
const KEY = 'tapluyen.v1';

export const defaultState = () => ({
  version: 1,
  profile: null,                 // { name, sex, age, height, weight, backSafe }
  equipment: { bar: true, band: true, weight: false, rings: false, abWheel: false },
  levels: {},
  series: null,
  seriesDone: [],
  tests: [],
  history: [],
  slotLog: {},
  measurements: [],
  settings: { voice: true, beeps: true },
  notices: [],
});

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.version === 1) return { ...defaultState(), ...s, settings: { ...defaultState().settings, ...(s.settings || {}) } };
  } catch (e) { /* fall through */ }
  return defaultState();
}

export function save(st) { localStorage.setItem(KEY, JSON.stringify(st)); }

export function backupBlob(st) {
  return new Blob([JSON.stringify({ app: 'tap-luyen', exported: new Date().toISOString(), state: st }, null, 1)], { type: 'application/json' });
}

export function parseBackup(text) {
  const o = JSON.parse(text);
  const st = o && o.state;
  if (!st || st.version !== 1) throw new Error('Tệp sao lưu không đúng định dạng.');
  return { ...defaultState(), ...st };
}

export async function askPersistent() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) { /* ignore */ }
  return false;
}
