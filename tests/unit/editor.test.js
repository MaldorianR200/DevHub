import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchenPlan } from '../../src/plans/kitchen.js';
import { wardrobePlan } from '../../src/plans/wardrobe.js';
import { freshSettings, layouts, selectedLayout, session, state } from '../../src/editor/session.js';
import { remember, restore, timeline } from '../../src/editor/history.js';

const sum = widths => widths.reduce((total, width) => total + width, 0);

// Берём те же начальные настройки, что и редактор. Новая планировка
// автоматически попадёт в проверки вместе со всеми своими рядами.
for (const [kind, plan, key] of [
  ['kitchen', kitchenPlan, 'sizes'],
  ['wardrobe', wardrobePlan, 'sections'],
]) {
  for (const layout of Object.keys(layouts[kind])) {
    test(`${layout} сохраняет длину ряда на границах ширины каждого корпуса`, () => {
      session.kind = kind;
      selectedLayout[kind] = layout;
      const settings = freshSettings();
      for (const [name, row] of Object.entries(plan(settings).rows)) {
        const original = row.widths.slice();
        for (const index of row.ids.keys()) {
          for (const width of row.range(index)) {
            const next = plan({ ...settings, [key]: row.resize(index, width) }).rows[name];
            assert.equal(next.widths[index], width, row.ids[index]);
            assert.equal(sum(next.widths), sum(original), name);
            // Отмена использует старые массивы. Даже при перераспределении
            // нескольких миллиметров исходные ширины должны остаться прежними.
            assert.deepEqual(row.widths, original);
          }
        }
      }
    });

    test(`${layout} отменяет и повторяет движение ползунка за один шаг`, () => {
      session.kind = kind;
      selectedLayout[kind] = layout;
      const options = freshSettings();
      state[kind] = options;
      const start = options.shift;
      const slider = {};
      for (const delta of [10, 20, 30]) {
        remember(slider);
        options.shift = start - delta;
      }
      assert.equal(timeline().undo.length, 1);
      assert.ok(restore('undo'));
      assert.equal(options.shift, start);
      assert.ok(restore('redo'));
      assert.equal(options.shift, start - 30);
    });
  }
}
