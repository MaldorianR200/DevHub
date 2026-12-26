import { $ } from '../dom.js';
import { kitchenTypes } from '../plans/kitchen.js';
import { wardrobeTypes } from '../plans/wardrobe.js';

// Схемы фасадов показывают разницу между открытыми полками,
// распашными дверцами и встроенной техникой ещё до выбора.
const kitchenIcons = {
  drawers: 'M6 23h36M6 33h36M20 18h8M20 28h8M20 38h8',
  shelves: 'M36 24v8M11 23h19M11 33h19',
  double: 'M24 13v30M19 23v9M29 23v9',
  open: 'M6 23h36M6 33h36M12 22v-5h6v5m6 0v-5h5v5M15 28h18m-16 3h14',
  sink: 'M24 13v30M19 19v6M29 19v6M15 10h18M24 10V6a4 4 0 0 1 8 0v1',
  hob: 'M12 8h10m4 0h10M6 27h36M20 20h8M20 33h8',
  oven: 'M6 21h36M12 17h2m20 0h2M12 26h24v12H12zM17 29h14',
  dishwasher: 'M6 21h36M12 17h2m3 0h2m10 0h7M17 25h14M6 39h36',
  pantry: 'M6 16h36M24 16v27M19 23v9M29 23v9',
  ovens: 'M6 14h36M6 34h36M12 17h24v6H12zM12 26h24v5H12z',
};

// На схемах секций видны и полки за дверцами, и уровни штанг.
const rail = y => 'M11 ' + y + 'h26M22 ' + y + 'a2 2 0 1 1 2 2v2l-8 5h16l-8-5';
const sectionIcons = {
  shelves: 'M11 10h26M11 17h26M11 24h26M11 31h26M11 38h26',
  drawers: 'M11 19h26M11 25h26M11 31h26M11 37h26M22 22h4M22 28h4M22 34h4M22 40h4',
  rails: rail(9) + rail(27),
  hanging: 'M11 11h26' + rail(16),
  storage: 'M11 11h26M11 20h26M11 29h26M11 36h26M22 32.5h4M22 39.5h4',
  combined: 'M11 10h26' + rail(14) + 'M11 28h26M11 33h26M11 38h26M22 30.5h4M22 35.5h4M22 40.5h4',
};

export function chooseType(kind, plan, id, action, apply) {
  const picker = $('#type-picker');
  const m = plan.modules[id];
  const replace = action === 'replace';
  const wardrobe = kind === 'wardrobe';
  const types = wardrobe ? wardrobeTypes : kitchenTypes;
  const icons = wardrobe ? sectionIcons : kitchenIcons;
  $('#type-title').textContent = replace ? 'Изменить тип' : wardrobe ? 'Добавить секцию' : 'Добавить модуль';
  const side = m.side < 0 ? ' слева' : m.side > 0 ? ' справа' : '';
  $('#type-target').textContent = replace ? m.title
    : wardrobe ? 'После секции ' + (m.index + 1) + side
    : m.fixed ? 'Перед угловой вставкой' : 'После модуля «' + m.title + '»';
  $('#type-warning').hidden = !wardrobe || !replace;
  let limited = false;
  const buttons = m.variants.map(variant => {
    const button = document.createElement('button');
    button.dataset.variant = variant;
    const current = replace && m.variant === variant;
    const result = plan.configure(id, action, variant);
    const index = m.index + Number(!replace && !m.fixed);
    const width = result?.data[m.key]?.[index] ?? m.fields.tower?.value;
    const info = current ? 'Выбран' : !result ? 'Нет места' : wardrobe ? types[variant].description :
      replace && width === (m.fields.width ?? m.fields.tower).value ? 'Размер сохранится' : 'Ширина ' + width + ' мм';
    const top = wardrobe || m.variants.includes('pantry') ? 4 : 13;
    const inset = wardrobe ? 11 : 6;
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 48 48"><rect x="' + inset + '" y="' + top +
      '" width="' + (48 - inset * 2) + '" height="' + (43 - top) + '" rx="2"/><path d="' + icons[variant] +
      '"/></svg><span>' + types[variant].label + '</span><small>' + info + '</small>';
    button.disabled = current || !result;
    if (current) button.setAttribute('aria-current', 'true');
    if (!result) limited = true;
    button.onclick = () => {
      picker.close();
      apply(result);
    };
    return button;
  });
  $('#type-grid').replaceChildren(...buttons);
  const limit = $('#type-limit');
  limit.hidden = !limited;
  if (limited) limit.textContent = !wardrobe
    ? 'Для недоступных вариантов в ряду не хватает места. Увеличьте длину ряда или удалите соседний модуль.'
    : m.side ? 'В боковом ряду нет места. Уменьшите глубину шкафа или удалите одну из секций в этом ряду.'
    : 'В ряду нет места. Увеличьте ширину шкафа или удалите одну из секций в этом ряду.';
  picker.showModal();
  picker.scrollTop = 0;
}
