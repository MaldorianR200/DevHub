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

test('Тип тумбы сохраняется при перестановке, удалении соседа и изменении ширины', () => {
  const settings = { layout: 'linear' };
  const p = kitchenPlan(settings);
  const added = p.configure('base1', 'add', 'oven');
  const id = added.selected;
  const read = sizes => kitchenPlan({ ...settings, sizes });
  const next = read(added.data);
  assert.equal(next.rows.base.ids[2], id);
  assert.equal(next.modules[id].variant, 'oven');
  assert.ok(next.modules[id].fields.width.value >= 600);
  assert.ok(!p.modules[id]);
  const moved = read(next.rows.base.arrange(id, 'move', 'base3').data);
  const removed = read(moved.rows.base.arrange('base1', 'remove').data);
  const resized = read(removed.change(id, 'width', 650));
  assert.equal(resized.modules[id].variant, 'oven');
  assert.equal(resized.modules[id].fields.width.value, 650);
  assert.equal(sum(resized.rows.base.widths), sum(p.rows.base.widths));
  assert.equal(next.modules[id].index, 2);
});

test('Замена типа сохраняет размеры и учитывает минимальную ширину техники', () => {
  const read = sizes => kitchenPlan({ layout: 'lshape', sizes });
  const params = { base2: { depth: 600, height: 730 } };
  const start = read(params);
  const narrow = read(start.change('base2', 'width', 400));
  const oven = read(narrow.configure('base2', 'replace', 'oven').data);
  assert.equal(oven.modules.base2.fields.width.value, 600);
  assert.equal(oven.modules.base2.fields.depth.value, 600);
  assert.equal(oven.modules.base2.fields.height.value, 730);
  const sink = read(oven.configure('base2', 'replace', 'sink').data);
  assert.equal(sink.modules.base2.onCounter, true);
  assert.deepEqual(sink.modules.base2.max, oven.modules.base2.max);
  assert.equal(narrow.modules.base2.variant, 'drawers');
  assert.equal(oven.configure('upper1', 'replace', 'sink'), null);
  const tight = read({ width: start.fields.width.min });
  assert.equal(tight.configure('base1', 'add', 'dishwasher'), null);
  const filled = read(tight.configure('base1', 'replace', 'oven').data);
  assert.equal(filled.configure('base2', 'replace', 'oven'), null);
});

test('Угловая вставка остаётся на месте при добавлении тумбы', () => {
  const plan = kitchenPlan({ layout: 'ushape' });
  assert.equal(plan.configure('base5', 'replace', 'open'), null);
  const added = plan.configure('base5', 'add', 'shelves');
  const next = kitchenPlan({ layout: 'ushape', sizes: added.data });
  assert.equal(next.rows.base.ids.at(-1), 'base5');
  assert.equal(next.rows.base.ids.at(-2), added.selected);
  assert.equal(next.modules[added.selected].variant, 'shelves');
});

test('Все варианты наполнения помещаются в низкую и высокую секции без пересечений', () => {
  for (const layout of Object.keys(layouts.wardrobe)) {
    const settings = { layout, width: 3650, height: 2800, depth: 800 };
    const plan = wardrobePlan(settings);
    for (const m of Object.values(plan.modules)) {
      for (const variant of m.variants) {
        const result = plan.configure(m.id, 'replace', variant);
        const configured = wardrobePlan({ ...settings, sections: result.data });
        for (const height of [1200, 2800]) {
          const sections = configured.change(m.id, 'height', height);
          const next = wardrobePlan({ ...settings, sections }).modules[m.id];
          assert.equal(next.variant, variant);
          assert.equal(next.height, height);
          assert.equal(next.depth, m.depth);
          assert.equal(next.width, m.width);
          let floor = 90;
          for (const item of next.items) {
            assert.ok(item.y - item.h / 2 - 3 >= floor, variant);
            floor = item.y + item.h / 2 + 3;
          }
          assert.ok(floor <= height - 40);
        }
      }
    }
  }
});

test('Смена типа не дублирует ящик, перенесённый в соседнюю секцию', () => {
  const plan = sections => wardrobePlan({ layout: 'straight', width: 3600, height: 2400, depth: 620, sections });
  const before = plan();
  const drawer = before.modules.main1.items[0];
  const moved = plan(before.update('main1', drawer, 'main2', 1100));
  assert.equal(moved.modules.main1.variant, 'custom');
  assert.equal(moved.modules.main2.variant, 'custom');
  const restored = plan(moved.configure('main1', 'replace', 'combined').data);
  const ids = Object.values(restored.modules).flatMap(m => m.items.map(i => i.id));
  assert.equal(ids.length, new Set(ids).size);
  assert.deepEqual(restored.modules.main2.items, moved.modules.main2.items);
  assert.ok(restored.modules.main2.items.some(i => i.id === drawer.id));
  assert.equal(moved.modules.main1.variant, 'custom');
  assert.equal(restored.configure('main1', 'replace', 'oven'), null);
});

test('Тип сохраняется при вставке секции и развороте торца гардеробной', () => {
  const plan = sections => wardrobePlan({ layout: 'walkin', width: 3650, height: 2700, depth: 800, sections });
  const original = plan();
  const added = original.configure('right2', 'add', 'storage');
  const next = plan(added.data);
  assert.equal(next.modules[added.selected].turned, true);
  const moved = plan(next.rows.right.arrange(added.selected, 'move', 'right0').data);
  assert.equal(moved.modules[added.selected].turned, false);
  assert.equal(moved.modules[added.selected].variant, 'storage');
  assert.deepEqual(moved.modules[added.selected].items, next.modules[added.selected].items);
  assert.equal(sum(moved.rows.right.widths), sum(original.rows.right.widths));
  let current = original;
  let result;
  while ((result = current.configure('right0', 'add', 'shelves'))) current = plan(result.data);
  assert.equal(current.configure('right0', 'add', 'rails'), null);
});
