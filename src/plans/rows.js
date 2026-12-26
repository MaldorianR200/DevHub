// Длины ряда и корпусов храним в целых миллиметрах. Сумма ширин должна точно совпасть с длиной ряда.
const sum = values => values.reduce((a, b) => a + b, 0);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

// Пользователь задаёт ширину одного корпуса (locked). Разницу делим между остальными.
// После каждого округления вычитаем фактическое изменение. Если сосед достиг предела,
// оставшиеся миллиметры распределяем на следующем проходе между свободными корпусами.
function distribute(total, widths, minimum, locked, limit) {
  const result = widths.map((w, i) => Math.max(w, minimum[i]));
  let rest = total - sum(result);
  while (rest) {
    const free = result.map((_, i) => i)
      .filter(i => !locked.includes(i) && (rest > 0 ? result[i] < limit : result[i] > minimum[i]));
    if (!free.length) throw new RangeError('Invalid run length');
    free.forEach((i, j) => {
      const delta = clamp(Math.round(rest / (free.length - j)), minimum[i] - result[i], limit - result[i]);
      result[i] += delta;
      rest -= delta;
    });
  }
  return result;
}

// Идентификатор остаётся у корпуса при перестановке. Позицию определяет индекс в ids.
// Копируем оба массива перед изменением, иначе перестановка затронет сохранённые шаги истории.
export function cabinetRows(saved, maxWidth) {
  const rows = {};
  function define(key, count, total, limits, minCount = 1, fixedEnd = false) {
    const ids = saved.order?.[key] ?? Array.from({ length: count }, (_, i) => key + i);
    const n = ids.length, minimum = limits(ids);
    // Когда в ряду осталось мало корпусов, обычного предела ширины может не хватить.
    // В этом случае разрешаем каждому занять среднюю долю ряда с запасом в 200 мм.
    const capacity = count => total > count * maxWidth ? Math.ceil(total / count) + 200 : maxWidth;
    const limit = capacity(n);
    const initial = saved[key] ?? Array(n).fill(Math.floor(total / n));
    const widths = distribute(total, initial.map(v => Math.min(limit, v)), minimum, [], limit);
    const required = sum(minimum);
    // Нижняя граница оставляет соседям не больше их суммарного максимума.
    // Верхняя резервирует для каждого соседа хотя бы его минимальную ширину.
    function range(i) {
      return [Math.max(minimum[i], total - limit * (n - 1)), Math.min(limit, total - required + minimum[i])];
    }
    function resize(i, value) {
      const next = widths.slice();
      next[i] = value;
      return { ...saved, [key]: distribute(total, next, minimum, [i], limit) };
    }
    function arrange(id, action, target, properties) {
      const index = ids.indexOf(id);
      if (index < 0 || (fixedEnd && index === n - 1 && action !== 'add')) return null;
      const order = ids.slice(), sizes = widths.slice();
      const data = { ...saved };
      let selected = id;
      const locked = [];
      if (action === 'add' || action === 'duplicate') {
        data.counter = (saved.counter ?? 0) + 1;
        selected = key + '-' + data.counter;
        const copy = action === 'duplicate';
        const at = copy && target.before ? index : Math.min(index + 1, fixedEnd ? n - 1 : n);
        order.splice(at, 0, selected);
        sizes.splice(at, 0, copy ? target.width : Math.round(total / (n + 1)));
        if (copy) locked.push(index, index + 1);
        if (properties) data[selected] = properties;
      } else if (action === 'replace') {
        data[id] = { ...saved[id], ...properties };
      } else if (action === 'remove') {
        if (n <= minCount) return null;
        order.splice(index, 1);
        sizes.splice(index, 1);
        delete data[id];
        selected = order[Math.min(index, order.length - 1)];
      } else {
        const dest = ids.indexOf(target);
        if (dest < 0 || dest === index || (fixedEnd && dest === n - 1)) return null;
        order.splice(dest, 0, ...order.splice(index, 1));
        sizes.splice(dest, 0, ...sizes.splice(index, 1));
      }
      // Для угловых корпусов ограничение зависит от места в ряду. Проверяем
      // новый порядок до записи, чтобы не сохранить заведомо тесную расстановку.
      const mins = limits(order, data);
      const cap = capacity(order.length);
      // Ширину оригинала и копии оставляем неизменной. Проверяем, что
      // оставшиеся корпуса поместятся даже с учётом углов и техники.
      for (const i of locked) {
        if (sizes[i] < mins[i] || sizes[i] > cap) return null;
        mins[i] = sizes[i];
      }
      if (sum(mins) > total) return null;
      data.order = { ...saved.order, [key]: order };
      data[key] = distribute(total, sizes.map(v => Math.min(v, cap)), mins, locked, cap);
      return { data, selected };
    }
    return rows[key] = { ids, widths, required, range, resize, arrange, minCount, fixedEnd };
  }
  return { define, rows };
}
