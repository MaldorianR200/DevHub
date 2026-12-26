import { chooseType } from './type-picker.js';
import { $, $$ } from '../dom.js';
import { session, state, framing, currentPlan, editingSections } from './session.js';
import { large, sizePanel } from './elements.js';
import { remember, timeline } from './history.js';

// Панель работает с планом текущей сцены. Границы полей, свободное место
// и допустимые перестановки вычисляет тот же план, по которому строится 3D.
export function bindModules({ interact, edit, cancelRender, syncControls, notice, setCamera, rotate }) {
  const moduleList = $('#module-list'), sizeRows = $('#size-rows');
  const itemList = $('#item-list'), transfer = $('#transfer');
  const itemNumber = $('#item-mm'), itemSlider = $('#item-slider');
  const itemNames = { shelf: 'Полка', drawer: 'Ящик', rail: 'Штанга' };
  function syncRow(plan, selected) {
    const kitchen = session.kind === 'kitchen';
    const s = state[session.kind].sizes ?? {};
    const restore = $('#restore-unit');
    restore.hidden = !kitchen || !(s.noBlock || s.noTower);
    restore.textContent = s.noBlock ? '+ Вернуть остров' : '+ Вернуть пенал';
    $('#change-unit').hidden = !selected?.variants || selected.fixed;
    $('#change-unit span').textContent = kitchen ? 'Изменить тип модуля' : 'Изменить тип секции';
    if (!selected) return;
    const row = plan.rows[selected.key];
    const title = kitchen ? 'Удалить модуль' : 'Удалить секцию';
    $('#remove-unit').title = title;
    $('#remove-unit').setAttribute('aria-label', title);
    $('#remove-unit').disabled = selected.fixed || (!!row && row.ids.length <= row.minCount);
    $('#add-unit').hidden = !row;
    $('#add-unit').textContent = kitchen ? '+ Модуль' : '+ Секция';
    const duplicate = $('#duplicate-unit');
    duplicate.hidden = !!selected.fixed || (selected.fields.center && plan.blocks.length > 1);
    duplicate.title = kitchen ? 'Дублировать модуль' : 'Дублировать секцию';
    duplicate.setAttribute('aria-label', duplicate.title);
    const center = selected.fields.center;
    $('#unit-prev').disabled = row ? selected.fixed || selected.index === 0 : center ? center.value === center.min : selected.index === 0;
    $('#unit-next').disabled = row ? selected.index >= row.ids.length - 1 - Number(row.fixedEnd) : center ? center.value === center.max : selected.last;
    $('#module-hint').textContent = !kitchen
      ? 'Перетащите корпус за заднюю стенку. Полки, ящики и штанги можно двигать отдельно.'
      : selected.fixed ? 'Угол занят стыком столешниц. Новый модуль встанет перед углом.'
      : row ? 'Перетащите модуль на место другого в этом ряду. Новый модуль появится после выбранного.'
      : center ? 'Перетащите остров вдоль кухни или сдвиньте его стрелками.'
      : 'Перетащите пенал на другой край кухни или нажмите стрелку.';
  }
  function arrange(action, target, origin = framing.module, configured) {
    const plan = currentPlan(), m = plan.modules[origin];
    const options = state[session.kind];
    const key = session.kind === 'kitchen' ? 'sizes' : 'sections';
    let selected = origin, data;
    let accents;
    if (configured) {
      ({ selected, data } = configured);
    } else if (action === 'duplicate') {
      const result = plan.duplicate(origin);
      if (!result) {
        if (m.fields.center) return notice(plan.islandLimit < m.fields.width.min
          ? 'Для двух островов не хватает места. Увеличьте ширину кухни.'
          : 'Для копии не хватает места. Уменьшите ширину острова до ' + plan.islandLimit + ' мм.');
        return notice('Для копии не хватает места. Уменьшите ширину или освободите место в ряду.');
      }
      ({ selected, data, accents } = result);
    } else if (action === 'restore' || !m?.key) {
      const result = plan.arrangeSeparate(origin, action, target);
      if (!result) {
        if (action === 'restore') notice('Для пенала не хватает места. Увеличьте ширину кухни.');
        return;
      }
      ({ selected, data } = result);
    } else {
      const row = plan.rows[m.key];
      if (action === 'step') target = row.ids[m.index + target];
      const result = row.arrange(origin, action, target);
      if (!result) return;
      ({ selected, data } = result);
    }
    cancelRender();
    remember();
    options[key] = data;
    if (accents) options.accents = accents;
    framing.module = selected;
    framing.item = null;
    if (session.kind === 'kitchen') {
      const next = currentPlan();
      const first = plan.blocks[0];
      if (first && next.blocks[0] === first) {
        options.shift += next.modules[first].fields.center.value - plan.modules[first].fields.center.value;
      }
      options.shift = Math.max(next.minShift, Math.min(next.maxShift, options.shift));
    }
    session.viewer.rebuild();
    if (action === 'duplicate') {
      if (m.turned) faceSection(selected);
      notice(session.kind === 'kitchen' ? 'Модуль скопирован' : 'Секция скопирована');
    }
    syncControls();
  }
  $('#restore-unit').onclick = () => arrange('restore');
  function choose(action) {
    const id = framing.module;
    chooseType(session.kind, currentPlan(), id, action, result => arrange(action, null, id, result));
  }
  $('#add-unit').onclick = () => choose('add');
  $('#change-unit').onclick = () => choose('replace');
  $('#duplicate-unit').onclick = () => arrange('duplicate');
  $('#remove-unit').onclick = () => arrange('remove');
  $('#unit-prev').onclick = () => arrange('step', -1);
  $('#unit-next').onclick = () => arrange('step', 1);

  function syncItems(plan, section) {
    const item = section.items.find(i => i.id === framing.item);
    itemList.replaceChildren(new Option('Выберите деталь', ''),
      ...section.items.map(i => new Option(itemNames[i.type] + ' · ' + i.y + ' мм', i.id)));
    itemList.value = item?.id ?? '';
    $('#remove-item').disabled = !item;
    $('#item-position').hidden = !item;
    if (item) {
      transfer.replaceChildren(new Option('Перенести в другую секцию…', ''),
        ...Object.values(plan.modules).filter(m => m !== section).map(m => new Option(m.title, m.id)));
      for (const input of [itemNumber, itemSlider]) {
        input.min = 93 + item.h / 2;
        input.max = section.height - 43 - item.h / 2;
        input.value = item.y;
      }
    }
  }
  function updateItem({ add, remove, destination = framing.module, y, group, dragging }) {
    const plan = session.viewer.wardrobePlan(state.wardrobe);
    const source = add ? null : framing.module;
    const item = add ? plan.create(add) : plan.modules[source].items.find(i => i.id === framing.item);
    if (!item) return;
    const next = plan.update(source, item, remove ? null : destination, y);
    if (!next) {
      if (add || destination !== source) notice('В секции не хватает места');
      if (!dragging) syncControls();
      return;
    }
    if (destination !== framing.module && !dragging) faceSection(destination);
    framing.module = destination;
    framing.item = remove ? null : item.id;
    if (dragging) {
      remember(group);
      // При первом изменении убираем декор типовой секции. Дальше достаточно
      // сдвинуть деталь по высоте, пока она остаётся в том же корпусе.
      const vertical = source === destination && state.wardrobe.sections?.[source]?.items;
      state.wardrobe.sections = next;
      if (vertical) session.viewer.reposition();
      else session.viewer.rebuild();
      syncControls();
    } else edit('sections', next, group);
  }
  for (const button of $$('[data-add]')) button.onclick = () => updateItem({ add: button.dataset.add });
  $('#remove-item').onclick = () => updateItem({ remove: true });
  itemList.onchange = () => selection(framing.module, itemList.value);
  transfer.onchange = () => { if (transfer.value) updateItem({ destination: transfer.value, y: +itemSlider.value }); };
  itemSlider.oninput = () => updateItem({ y: +itemSlider.value, group: itemSlider });
  itemSlider.onchange = () => { timeline().group = null; };
  itemNumber.onchange = () => itemNumber.value === '' ? syncControls() : updateItem({ y: +itemNumber.value });
  itemNumber.onkeydown = e => {
    if (e.key === 'Enter') itemNumber.blur();
    if (e.key === 'Escape') { e.preventDefault(); itemNumber.value = itemSlider.value; itemNumber.blur(); }
  };
  function faceSection(id) {
    setCamera('default');
    session.viewer.focusSection(id);
    rotate(0, 0);
  }
  function selection(id, item = null) {
    const wasEditing = editingSections();
    if (session.kind === 'wardrobe') {
      if (!id) sizePanel.open = false;
      if (id && !framing.module) faceSection(id);
      framing.item = item;
    }
    framing.module = id;
    if (id) {
      session.painting = false;
      if (!wasEditing) framing.measure = true;
    }
    syncControls();
    if (session.active) session.viewer.draw();
  }
  function measure(show) {
    framing.measure = show;
    if (!show && session.kind === 'kitchen') framing.module = null;
    syncControls();
    if (session.active) session.viewer.draw();
    else interact();
  }
  $('#measure').onclick = () => measure(!framing.measure);
  sizePanel.ontoggle = () => {
    if (!large.open) return;
    if (session.kind === 'wardrobe') {
      if (!sizePanel.open) selection(null);
      else interact(() => {
        if (!sizePanel.open || session.kind !== 'wardrobe') return;
        // По умолчанию открываем секцию с ящиками. Если её уже удалили,
        // выбираем первый оставшийся корпус у задней стенки.
        const plan = currentPlan();
        selection(plan.modules.main1 ? 'main1' : plan.rows.main.ids[0]);
      });
      return;
    }
    if (sizePanel.open) measure(true);
    else if (framing.module) selection(null);
  };
  $('#size-one').onclick = () => selection(moduleList.value || currentPlan().rows.base.ids[0]);
  $('#size-all').onclick = $('#module-done').onclick = () => selection(null);
  moduleList.onchange = () => {
    if (session.kind === 'wardrobe') faceSection(moduleList.value);
    else {
      const turn = session.viewer.turnToFront(moduleList.value);
      if (turn) rotate(turn, 0);
    }
    selection(moduleList.value);
  };
  function resizeModule(input) {
    if (!session.active || !Number.isFinite(input.valueAsNumber)) return;
    const id = framing.module, key = input.dataset.size;
    const plan = currentPlan();
    const field = (plan.modules[id]?.fields ?? plan.fields)[key];
    const next = Math.min(field.max, Math.max(field.min, Math.round(input.valueAsNumber)));
    if (next !== input.valueAsNumber) notice('Допустимый размер от ' + field.min + ' до ' + field.max + ' мм');
    if (next !== field.value) {
      edit(session.kind === 'kitchen' ? 'sizes' : 'sections', plan.change(id, key, next), input.type === 'range' ? input : null);
    }
    input.value = next;
  }
  function syncSizes(plan) {
    const id = framing.module, selected = plan.modules[id];
    $('#size-all').setAttribute('aria-pressed', String(!selected));
    $('#size-one').setAttribute('aria-pressed', String(!!selected));
    $('#module-options').hidden = !selected;
    const layout = state[session.kind].layout;
    syncRow(plan, selected);
    // При перестановке меняется порядок пунктов. Обычное изменение ширины
    // сохраняет список, фокус и незавершённый ввод в числовом поле.
    const signature = layout + '-' + Object.entries(plan.modules).map(([id, m]) => id + ':' + m.title).join(',');
    if (moduleList.dataset.plan !== signature) {
      moduleList.dataset.plan = signature;
      moduleList.replaceChildren(...Object.entries(plan.modules).map(([key, m]) => new Option(m.title, key)));
    }
    if (selected) moduleList.value = id;
    const fields = selected?.fields ?? plan.fields;
    const target = layout + '-' + (id ?? 'all');
    if (sizeRows.dataset.target !== target) {
      sizeRows.dataset.target = target;
      sizeRows.replaceChildren();
      for (const [key, f] of Object.entries(fields)) {
        const row = document.createElement('div');
        row.innerHTML = '<div class="size-row"><span></span><div class="mm">' +
          '<input type="number" inputmode="numeric" />мм</div></div><input type="range" />';
        row.querySelector('span').textContent = f.label;
        const [number, range] = row.querySelectorAll('input');
        for (const input of [number, range]) {
          input.dataset.size = key;
          input.setAttribute('aria-label', f.label + ', мм');
        }
        number.onchange = () => {
          if (number.value === '') number.value = range.value;
          else resizeModule(number);
        };
        number.onkeydown = e => {
          if (e.key === 'Enter') number.blur();
          if (e.key === 'Escape') {
            e.preventDefault();
            number.value = range.value;
            number.blur();
          }
        };
        range.oninput = () => resizeModule(range);
        range.onchange = () => { timeline().group = null; };
        sizeRows.append(row);
      }
    }
    for (const input of sizeRows.querySelectorAll('input')) {
      const f = fields[input.dataset.size];
      input.min = f.min;
      input.max = f.max;
      if (input !== document.activeElement || input.type === 'range') input.value = f.value;
    }
    $('#size-note').textContent = session.kind === 'wardrobe'
      ? 'Длина ряда сохраняется. Соседние секции подстраиваются автоматически.'
      : selected && !selected.fields.center
      ? 'При изменении ширины соседние модули подстраиваются под длину ряда.'
      : 'Введите размер в миллиметрах или передвиньте ползунок.';
  }

  return { arrange, selection, updateItem, faceSection, syncItems, syncSizes, moduleList };
}
