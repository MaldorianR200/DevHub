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

test('Боковые шкафы оставляют открытыми все секции заднего ряда гардеробной', () => {
  const settings = { layout: 'walkin', width: 3650, height: 2700, depth: 680 };
  const original = wardrobePlan(settings);
  const added = original.configure('main0', 'add', 'storage');
  for (const sections of [null, added.data]) {
    const { minWidth } = wardrobePlan({ ...settings, sections });
    for (const width of [minWidth, 3650, 3800]) for (const depth of [450, 680, 800]) {
      const { rows, modules, overall } = wardrobePlan({ ...settings, sections, width, depth });
      const left = Math.max(...rows.left.ids.map(id => modules[id].max[0]));
      const right = Math.min(...rows.right.ids.map(id => modules[id].min[0]));
      assert.equal(Math.round((overall.max[0] - overall.min[0]) * 1000), width);
      for (const id of rows.main.ids) {
        const m = modules[id];
        assert.ok(m.width >= 320);
        assert.ok(m.min[0] > left && m.max[0] < right, id);
      }
    }
  }
});

test('Крайние секции гардеробной сохраняют направление ряда при вставке и перестановке', () => {
  const plan = sections => wardrobePlan({ layout: 'walkin', width: 3650, height: 2700, depth: 800, sections });
  const original = plan();
  const added = original.configure('right2', 'add', 'storage');
  const next = plan(added.data);
  const moved = plan(next.rows.right.arrange(added.selected, 'move', 'right0').data);
  for (const { rows, modules } of [original, next, moved]) {
    for (const row of [rows.left, rows.right]) {
      const end = modules[row.ids.at(-1)];
      assert.equal(end.width, row.widths.at(-1));
      assert.equal(end.depth, 800);
      assert.equal(Math.round((end.max[2] - end.min[2]) * 1000), end.width);
    }
  }
  assert.equal(moved.modules[added.selected].variant, 'storage');
  assert.deepEqual(moved.modules[added.selected].items, next.modules[added.selected].items);
  assert.equal(sum(moved.rows.right.widths), sum(original.rows.right.widths));
  let current = original;
  let result;
  while ((result = current.configure('right0', 'add', 'shelves'))) current = plan(result.data);
  assert.equal(current.configure('right0', 'add', 'rails'), null);
});

const dimensions = m => [(m.fields.width ?? m.fields.tower).value, m.fields.height.value, m.fields.depth.value];
const contents = m => m.items.map(({ type, y, h }) => [type, y, h]);

test('Копия сохраняет размеры, тип и отделку в каждом кухонном ряду', () => {
  for (const layout of Object.keys(layouts.kitchen)) {
    const initial = kitchenPlan({ layout, sizes: { length: 3800 } });
    for (const m of Object.values(initial.modules)) {
      if (!m.key) continue;
      const accents = { ['door-' + m.id + '-0']: 'sage', ['drawer-' + m.id + '-2']: 'oak' };
      const sizes = { length: 3800, [m.id]: { height: m.fields.height.min, depth: m.fields.depth.min } };
      const p = kitchenPlan({ layout, sizes, accents });
      const source = p.modules[m.id];
      const copy = p.duplicate(m.id);
      if (m.fixed) { assert.equal(copy, null); continue; }
      assert.ok(copy, layout + ' ' + m.id);
      const next = kitchenPlan({ layout, sizes: copy.data });
      const target = next.modules[copy.selected];
      assert.equal(target.index, m.index + 1);
      assert.equal(target.variant, source.variant);
      assert.equal(target.style, source.style);
      assert.deepEqual(dimensions(target), dimensions(source));
      assert.deepEqual(dimensions(next.modules[m.id]), dimensions(source));
      assert.equal(sum(next.rows[m.key].widths), sum(p.rows[m.key].widths));
      assert.equal(copy.accents['drawer-' + target.id + '-2'], 'oak');
      assert.equal(copy.accents['door-' + target.id + '-0'], 'sage');
      assert.equal(Object.keys(accents).length, 2);
    }
  }
});

test('Копия секции сохраняет перенесённый ящик и его отделку, детали независимы', () => {
  const settings = { layout: 'straight', width: 3600, height: 2600, depth: 770 };
  const plan = sections => wardrobePlan({ ...settings, sections });
  const start = plan({ main0: { height: 2260, cross: 530 } });
  const drawer = start.modules.main1.items[0];
  const sections = start.update('main1', drawer, 'main0', 470);
  const accents = { 'door-main0': 'sage', ['drawer-' + drawer.id]: 'walnut' };
  const before = wardrobePlan({ ...settings, sections, accents });
  const copy = before.duplicate('main0');
  const next = plan(copy.data);
  const m = next.modules[copy.selected];
  assert.equal(m.hinged, true);
  assert.deepEqual(dimensions(m), [900, 2260, 530]);
  assert.deepEqual(contents(m), contents(before.modules.main0));
  const ids = Object.values(next.modules).flatMap(unit => unit.items.map(i => i.id));
  assert.equal(ids.length, new Set(ids).size);
  assert.equal(copy.accents['door-' + m.id], 'sage');
  const cloned = m.items.find(i => i.type === 'drawer');
  assert.equal(copy.accents['drawer-' + cloned.id], 'walnut');
  const removed = plan(next.update(m.id, cloned, null));
  assert.deepEqual(removed.modules.main0.items, before.modules.main0.items);
  assert.equal(removed.modules[m.id].items.length, m.items.length - 1);
  assert.equal(sections.counter, undefined);
});

test('Копия типовой секции запоминает число ящиков и меняет тип независимо', () => {
  for (const layout of Object.keys(layouts.wardrobe)) {
    const settings = { layout, width: 3600, height: 2600, depth: 600, drawers: 4 };
    const p = wardrobePlan(settings);
    const copy = p.duplicate('main1');
    const next = wardrobePlan({ ...settings, sections: copy.data, drawers: 2 });
    const m = next.modules[copy.selected];
    assert.deepEqual(contents(m), contents(p.modules.main1));
    assert.equal(m.variant, 'combined');
    const changed = wardrobePlan({ ...settings, sections: next.configure(m.id, 'replace', 'rails').data });
    assert.deepEqual(changed.modules.main1.items, p.modules.main1.items);
    assert.equal(changed.modules[m.id].variant, 'rails');
  }
});

test('Пеналы и острова после копирования не пересекаются при изменении ширины кухни', () => {
  for (const [layout, id, sizes] of [['linear', 'tall', { tall: { tower: 802, variant: 'pantry' } }],
    ['island', 'block', { block: { width: 1650, depth: 920, height: 910 } }]]) {
    const plan = sizes => kitchenPlan({ layout, sizes });
    const source = plan(sizes);
    const copy = source.duplicate(id);
    const next = plan(copy.data);
    const target = next.modules[copy.selected];
    assert.deepEqual(dimensions(target), dimensions(source.modules[id]));
    assert.equal(target.variant, source.modules[id].variant);
    const small = plan(next.change(null, 'width', next.fields.width.min));
    assert.ok(small.modules[id].max[0] <= small.modules[copy.selected].min[0]);
    const removed = plan(small.arrangeSeparate(id, 'remove').data);
    assert.ok(removed.modules[copy.selected]);
    assert.equal(removed.modules[id], undefined);
    const last = plan(removed.arrangeSeparate(copy.selected, 'remove').data);
    assert.ok(plan(last.arrangeSeparate(null, 'restore').data).modules[copy.selected]);
  }
});

test('Если места мало, копия не создаётся и исходный корпус не сужается', () => {
  assert.equal(kitchenPlan({ layout: 'island' }).duplicate('block'), null);
  assert.equal(kitchenPlan({ layout: 'lshape' }).duplicate('left0'), null);
  const p = kitchenPlan({ layout: 'linear', sizes: { width: 3600 } });
  assert.equal(p.duplicate('tall'), null);
  assert.equal(p.duplicate('base0'), null);
  const wardrobe = wardrobePlan({ layout: 'straight', width: 2400, height: 2200, depth: 660 });
  const sections = wardrobe.change('main1', 'width', 1200);
  const w = wardrobePlan({ layout: 'straight', width: 2400, height: 2200, depth: 660, sections });
  assert.equal(w.duplicate('main1'), null);
  assert.equal(w.modules.main1.width, 1200);
});
