import { $ } from '../dom.js';
import { kitchenTypes } from '../plans/kitchen.js';

// Схемы фасадов показывают разницу между открытыми полками,
// распашными дверцами и встроенной техникой ещё до выбора.
const icons = {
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

export function chooseKitchenType(plan, id, action, apply) {
  const picker = $('#type-picker');
  const m = plan.modules[id];
  const replace = action === 'replace';
  $('#type-title').textContent = replace ? 'Изменить тип' : 'Добавить модуль';
  $('#type-target').textContent = replace ? m.title : m.fixed
    ? 'Перед угловой вставкой' : 'После модуля «' + m.title + '»';
  let limited = false;
  const buttons = m.variants.map(variant => {
    const button = document.createElement('button');
    button.dataset.variant = variant;
    const current = replace && m.variant === variant;
    const result = plan.configure(id, action, variant);
    const index = m.index + Number(!replace && !m.fixed);
    const width = result && m.key ? result.data[m.key][index] : m.fields.tower?.value;
    const info = current ? 'Выбран' : !result ? 'Нет места' :
      replace && width === (m.fields.width ?? m.fields.tower).value ? 'Размер сохранится' : 'Ширина ' + width + ' мм';
    const top = m.variants.includes('pantry') ? 4 : 13;
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 48 48"><rect x="6" y="' + top +
      '" width="36" height="' + (43 - top) + '" rx="2"/><path d="' + icons[variant] +
      '"/></svg><span>' + kitchenTypes[variant].label + '</span><small>' + info + '</small>';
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
  $('#type-limit').hidden = !limited;
  picker.showModal();
  picker.scrollTop = 0;
}
