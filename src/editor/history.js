import { session, state } from './session.js';

// Ключом служит сам объект настроек. При отмене и сбросе обновляем его
// поля на месте, чтобы не потерять историю конкретной планировки.
const histories = new WeakMap();
export function timeline() {
  const options = state[session.kind];
  if (!histories.has(options)) histories.set(options, { undo: [], redo: [], group: null });
  return histories.get(options);
}

// Набор открытых деталей и цвета фасадов меняются на месте. Копируем их
// отдельно. Расчёты рядов и секций сами возвращают новые объекты.
function snapshot() {
  const options = state[session.kind];
  return { ...options, open: new Set(options.open), accents: { ...options.accents } };
}

// Ползунок и перетаскивание дают много событий. Сохраняем состояние перед
// первым событием группы, чтобы отменить всё движение за один шаг.
export function remember(group = null) {
  const log = timeline();
  if (group && log.group === group) return;
  log.group = group;
  log.undo.push(snapshot());
  if (log.undo.length > 40) log.undo.shift();
  log.redo.length = 0;
}

export function restore(direction) {
  const log = timeline();
  if (!log[direction].length) return false;
  log.group = null;
  log[direction === 'undo' ? 'redo' : 'undo'].push(snapshot());
  Object.assign(state[session.kind], log[direction].pop());
  return true;
}
