import { $, $$ } from '../dom.js';
import { session, state, saved, selectedLayout, layouts, defaults, freshSettings,
  framing, editingSections, currentPlan } from './session.js';
import { large, model, reset, sizePanel, shift, dimensions } from './elements.js';
import { timeline, remember, restore } from './history.js';
import { bindModules } from './modules.js';
import { bindCamera } from './camera.js';
import { bindGestures } from './gestures.js';

const poster = $('#poster');
let canvas = $('#model canvas');
let loading, frame, noticeTimer, loadFailed = false;
const cancelRender = () => cancelAnimationFrame(frame);

// Обработчики получают команды редактора при подключении. Они не импортируют
// контроллер, поэтому порядок загрузки модулей не зависит от циклических ссылок.
const camera = bindCamera({ interact, syncHint });
const modules = bindModules({
  interact, edit, cancelRender, syncControls, notice, setCamera: camera.setCamera, rotate: camera.rotate,
});
const { selection, faceSection, syncSizes, syncItems, moduleList } = modules;
const resetGestures = bindGestures(camera, modules, {
  interact, renderSoon, moveObject, paintPart, togglePart, notice,
});

function stepHistory(direction) {
  if (!restore(direction)) return;
  cancelRender();
  // Отмена могла вернуть деталь в другую секцию или удалить выбранный корпус.
  // Проверяем выделение до того, как панель запросит поля старого модуля.
  interact(() => {
    if (framing.module && !currentPlan().modules[framing.module]) {
      framing.module = Object.keys(currentPlan().modules)[0];
      framing.item = null;
    }
    if (editingSections() && framing.item) {
      const plan = session.viewer.wardrobePlan(state.wardrobe);
      const section = Object.values(plan.modules).find(m => m.items.some(i => i.id === framing.item));
      if (!section) framing.item = null;
      else if (section.id !== framing.module) {
        const current = plan.modules[framing.module];
        if (section.key !== current.key || section.turned !== current.turned) faceSection(section.id);
        framing.module = section.id;
      }
    }
    session.viewer.rebuild();
    syncControls();
  });
}
for (const direction of ['undo', 'redo']) $('#' + direction).onclick = () => stepHistory(direction);
large.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  if (e.target.type === 'number') return;
  const key = e.key.toLowerCase();
  if (!['z', 'y', 'я', 'н'].includes(key)) return;
  e.preventDefault();
  stepHistory(e.shiftKey || key === 'y' || key === 'н' ? 'redo' : 'undo');
});

// Пока виден постер, доступны только сохранённые настройки. После загрузки
// модели запрашиваем план и уточняем допустимые размеры и состав секций.
function syncControls() {
  const kitchen = session.kind === 'kitchen';
  const options = state[session.kind];
  $('#scene-title').textContent = layouts[session.kind][options.layout][0];
  $('#layouts').setAttribute('aria-label', kitchen ? 'Планировка кухни' : 'Тип шкафа');
  for (const b of $$('[data-layout]')) {
    b.hidden = !layouts[session.kind][b.dataset.layout];
    b.setAttribute('aria-pressed', String(b.dataset.layout === options.layout));
  }
  $('#wardrobe-options').hidden = kitchen;
  const sections = editingSections();
  large.classList.toggle('sections', sections);
  $('#section-tools').hidden = !sections;
  $('#row-tools').hidden = !framing.module;
  $('#restore-unit').hidden = true;
  $('#item-options').hidden = !sections;
  $('#kitchen-size summary span').textContent = kitchen ? 'Модули и размеры кухни' : 'Секции и наполнение';
  $('#kitchen-size .choices').hidden = !kitchen;
  moduleList.setAttribute('aria-label', kitchen ? 'Модуль кухни' : 'Секция шкафа');
  $('#measure').setAttribute('aria-checked', String(framing.measure));
  $('#module-done').hidden = !framing.module;
  const plan = kitchen && session.active ? session.viewer.kitchenPlan(options) : null;
  if (plan) syncSizes(plan);
  const wardrobe = !kitchen && session.active ? session.viewer.wardrobePlan(options) : null;
  if (wardrobe) {
    $('#width').min = Math.ceil(wardrobe.minWidth / 10) * 10;
    $('#depth').max = Math.floor(wardrobe.maxDepth / 10) * 10;
    $('#height').min = Math.ceil(wardrobe.minHeight / 10) * 10;
    if (sections) {
      syncItems(wardrobe, wardrobe.modules[framing.module]);
      syncSizes(wardrobe);
    }
    $('[data-part=drawer]').disabled = !Object.values(wardrobe.modules).some(m => m.items.some(i => i.type === 'drawer'));
  } else $('[data-part=drawer]').disabled = !!plan && !Object.values(plan.modules)
    .some(m => m.variant === 'drawers' || m.variant === 'hob');
  $('.part-actions').hidden = sections;
  shift.closest('label').hidden = sections || plan?.hasBowl === false;
  $('#worktop-options').hidden = !kitchen;
  $('#undo').disabled = !timeline().undo.length;
  $('#redo').disabled = !timeline().redo.length;
  $('#splash-option').hidden = !kitchen;
  const combined = wardrobe?.modules.main1;
  $('#drawer-option').hidden = sections || combined?.variant !== 'combined';
  if (combined) $('#drawer-option h3').textContent = 'Ящики в секции ' + (combined.index + 1);
  if (kitchen) $('#backsplash').value = options.backsplash;
  for (const b of $$('[data-drawers]'))
    b.setAttribute('aria-pressed', String(+b.dataset.drawers === options.drawers));
  $('[data-finish="mixed"]').hidden = !kitchen || session.painting;
  large.classList.toggle('painting', session.painting);
  $('#paint-done').hidden = !session.painting;
  syncHint();
  $('#paint-hint').hidden = !session.painting;
  $('#clear-accents').hidden = !Object.keys(options.accents).length;
  for (const b of $$('[data-paint]'))
    b.setAttribute('aria-pressed', String((b.dataset.paint === 'one') === session.painting));
  $('#object-label').textContent = kitchen ? 'Сдвинуть чашу' : 'Сдвинуть пуф';
  // Пока план ещё не загружен, берём границы исходной планировки.
  // После загрузки их определяют размеры острова или промежуток между плитой и мойкой.
  const onIsland = options.layout === 'island';
  shift.min = kitchen ? plan?.minShift ?? (onIsland ? -420 : -440) : -1550;
  shift.max = kitchen ? plan?.maxShift ?? (onIsland ? 1090 : 540) : 820;
  for (const input of [shift, ...dimensions]) {
    if (input !== shift && kitchen) continue;
    input.value = options[input.id];
    const mm = input === shift ? options.shift - defaults().shift : options[input.id];
    const label = input !== shift ? mm + ' мм' : mm === 0 ? 'На месте'
      : Math.abs(mm) + ' мм ' + (mm < 0 ? 'влево' : 'вправо');
    $('output[for="' + input.id + '"]').value = label;
    input.setAttribute('aria-valuetext', label);
  }
  for (const key of ['finish', 'worktop']) {
    for (const b of $$('[data-' + key + ']')) {
      const selected = b.dataset[key] === (session.painting && key === 'finish' ? session.brush : options[key]);
      b.setAttribute('aria-pressed', String(selected));
      if (selected) $('#' + key + '-name').textContent = b.title;
    }
  }
  for (const button of $$('[data-part]')) {
    const type = button.dataset.part;
    button.hidden = type === 'door' && options.layout === 'walkin';
    const open = session.active && session.viewer.isOpen(type);
    if (type === 'door' && options.layout === 'sliding') {
      button.textContent = open ? 'Сдвинуть двери' : 'Раздвинуть двери';
      continue;
    }
    button.textContent = type === 'door'
      ? (open ? 'Закрыть дверцы' : 'Открыть дверцы')
      : (open ? 'Задвинуть ящики' : 'Выдвинуть ящики');
  }
}

// При смене планировки сбрасываем незавершённые жесты и ракурс. Изменённую
// модель рисуем сразу, поскольку статичное превью показывает исходный вариант.
export function selectScene(id) {
  if (session.kind !== id || editingSections()) sizePanel.open = false;
  framing.item = framing.drop = null;
  session.kind = id;
  framing.module = null;
  $('#measurements').hidden = true;
  state[session.kind] = saved[session.kind][selectedLayout[session.kind]] ??= freshSettings();
  timeline().group = null;
  session.painting = false;
  $('#scene-notice').hidden = true;
  cancelRender();
  resetGestures();
  camera.setCamera('default');
  session.active = false;
  canvas.hidden = reset.hidden = true;
  poster.hidden = false;
  const [title, file] = layouts[session.kind][state[session.kind].layout];
  poster.src = 'assets/posters/' + file + '.webp';
  poster.alt = title;
  for (const b of $$('[data-scene]')) b.setAttribute('aria-pressed', String(b.dataset.scene === session.kind));
  $('#controls').scrollTop = 0;
  syncControls();
  model.style.cursor = session.unavailable ? 'default' : '';
  const action = state[session.kind].layout === 'walkin'
    ? 'Нажмите на ящик.'
    : state[session.kind].layout === 'sliding'
      ? 'Нажмите на центральные двери.'
      : 'Нажмите на дверцу или ящик.';
  const zoomHint = matchMedia('(pointer: coarse)').matches
    ? 'Меняйте масштаб двумя пальцами.' : 'Меняйте масштаб колёсиком мыши.';
  const hint = action + ' Потяните фон для поворота. ' + zoomHint;
  model.dataset.hint = hint;
  syncHint();
  model.setAttribute('aria-label', $('#scene-title').textContent + (session.unavailable ? '' :
    '. Стрелки поворачивают сцену, плюс и минус меняют масштаб. ' + hint));
  const changed = state[session.kind].open.size || Object.keys(state[session.kind].accents).length ||
    Object.entries(defaults()).some(([k, v]) => state[session.kind][k] !== v);
  if (!session.unavailable && (large.open || changed)) interact();
}
function syncHint() {
  if (session.unavailable || !model.dataset.hint) return;
  const pan = matchMedia('(pointer: coarse)').matches
    ? 'Сдвигайте увеличенную сцену двумя пальцами.'
    : 'Удерживайте Shift и перетаскивайте увеличенную сцену мышью.';
  const text = loadFailed ? 'Модель не загрузилась. Нажмите «Настроить» ещё раз.' :
    editingSections() ? 'Выберите секцию. Потяните деталь, чтобы переместить её.' :
    framing.module ? 'Перетащите модуль в пределах ряда. Потяните фон, чтобы повернуть сцену.' :
    session.painting ? 'Нажмите на дверцу или ящик, чтобы изменить отделку.' :
    framing.scale > 1 ? pan : model.dataset.hint;
  if ($('.hint span').textContent !== text) $('.hint span').textContent = text;
}
function notice(text) {
  const label = $('#scene-notice');
  label.textContent = text;
  label.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { label.hidden = true; }, 2000);
}
function fallback() {
  session.unavailable = true;
  large.classList.add('static');
  selectScene(session.kind);
  model.style.cursor = 'default';
  model.removeAttribute('tabindex');
  $('#enlarge').lastChild.textContent = 'Увеличить';
  $('.hint').textContent = 'Показано изображение модели. 3D недоступно.';
}
// Одновременные действия ждут один запрос. При сетевой ошибке удаляем
// неудачный script и освобождаем loading для следующей попытки.
function load() {
  if (!loading)
    loading = new Promise((resolve, reject) => {
      loadFailed = false;
      syncHint();
      const script = document.createElement('script');
      script.src = 'assets/js/viewer.js?v=10';
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        loading = null;
        reject(new Error('Viewer download failed'));
      };
      document.head.append(script);
    });
  return loading;
}
const width = () => Math.min(model.clientWidth * Math.min(2, devicePixelRatio), 1500);
function useSoftwareRenderer() {
  // Браузер закрепляет тип контекста за canvas даже после потери WebGL.
  // Для Canvas 2D создаём новый элемент с теми же атрибутами.
  const replacement = canvas.cloneNode(false);
  canvas.replaceWith(replacement);
  canvas = replacement;
  session.viewer?.dispose();
  session.viewer = window.createViewer(canvas, true, framing);
  session.active = false;
}
function displayModel() {
  session.viewer.size(width());
  session.viewer.select(session.kind, state[session.kind]);
  session.active = true;
  canvas.hidden = false;
  poster.hidden = true;
  syncControls();
}
async function interact(action) {
  if (session.unavailable) return;
  const options = state[session.kind];
  try {
    await load();
    // Пока шла загрузка, пользователь мог выбрать другую планировку.
    // В таком случае старое действие уже не относится к видимой модели.
    if (session.unavailable || options !== state[session.kind]) return;
    if (!session.active) {
      try {
        session.viewer ??= window.createViewer(canvas, false, framing);
        displayModel();
      } catch (error) {
        if (session.viewer?.software) throw error;
        useSoftwareRenderer();
        displayModel();
      }
    }
    action?.();
  } catch (error) {
    console.warn('3D:', error);
    if (!loading) {
      loadFailed = true;
      syncHint();
      if (large.open) large.close();
      return;
    }
    fallback();
  }
}

// За один кадр ползунок может прислать несколько значений. Состояние уже
// обновлено, поэтому оставляем только последнюю задачу отрисовки.
function renderSoon(action) {
  cancelRender();
  frame = requestAnimationFrame(() => interact(action));
}
function togglePart(name) {
  remember();
  session.viewer.toggle(name);
  syncControls();
}
for (const b of $$('[data-part]')) b.onclick = () => interact(() => togglePart(b.dataset.part));
function edit(key, value, group) {
  const options = state[session.kind];
  const clear = key === 'finish' && Object.keys(options.accents).length;
  if (!clear && options[key] === value) return;
  remember(group);
  if (clear) options.accents = {};
  options[key] = value;
  if (key === 'sizes') {
    const plan = session.viewer.kitchenPlan(options);
    options.shift = Math.max(plan.minShift, Math.min(plan.maxShift, options.shift));
  }
  syncControls();
  renderSoon(() => {
    session.viewer.rebuild();
    syncControls();
  });
}
for (const b of $$('[data-paint]')) b.onclick = () => {
  session.painting = b.dataset.paint === 'one';
  if (session.painting && framing.module) selection(null);
  model.style.cursor = '';
  syncControls();
};
$('#paint-done').onclick = () => $('[data-paint=all]').click();
large.addEventListener('cancel', e => {
  if (framing.module) {
    e.preventDefault();
    selection(null);
  }
  if (session.painting) {
    e.preventDefault();
    $('#paint-done').click();
  }
});
for (const b of $$('[data-finish]')) b.onclick = () => {
  if (!session.painting) return edit('finish', b.dataset.finish);
  session.brush = b.dataset.finish;
  syncControls();
};
function paintPart(name) {
  const accents = { ...state[session.kind].accents };
  if (accents[name] === session.brush) delete accents[name];
  else accents[name] = session.brush;
  edit('accents', accents);
}
$('#clear-accents').onclick = () => edit('accents', {});
for (const b of $$('[data-worktop]')) b.onclick = () => edit('worktop', b.dataset.worktop);
for (const b of $$('[data-drawers]')) b.onclick = () => edit('drawers', +b.dataset.drawers);
$('#backsplash').onchange = e => edit('backsplash', e.target.value);
for (const input of dimensions) input.oninput = () => edit(input.id, input.valueAsNumber, input);
for (const input of [...dimensions, shift]) input.onchange = () => { timeline().group = null; };
function moveObject(x, group) {
  shift.value = Math.round(x / 10) * 10;
  if (shift.valueAsNumber === state[session.kind].shift) return;
  remember(group);
  state[session.kind].shift = shift.valueAsNumber;
  syncControls();
  if (session.active) session.viewer.move();
  else interact();
}
shift.oninput = () => moveObject(shift.valueAsNumber, shift);
$('#restore-scene').onclick = () => {
  remember();
  Object.assign(state[session.kind], freshSettings());
  selectScene(session.kind);
};

// На время экспорта увеличиваем разрешение. Возвращаем исходный размер
// даже при ошибке чтения пикселей, иначе следующий кадр окажется слишком большим.
$('#snapshot').onclick = () => interact(() => {
  const download = document.createElement('a');
  download.download = 'DevHub-' + state[session.kind].layout + '.png';
  try {
    session.viewer.size(1500, true);
    session.viewer.draw();
    download.href = session.viewer.png();
    download.click();
  } catch {
    notice('Не удалось сохранить снимок');
  } finally {
    session.viewer.size(width());
    session.viewer.draw();
  }
});
canvas.addEventListener('webglcontextlost', () => {
  if (session.unavailable || session.viewer?.software) return;
  try {
    const visible = session.active;
    useSoftwareRenderer();
    if (visible) displayModel();
  } catch (error) {
    console.warn('Canvas 2D:', error);
    fallback();
  }
});
new ResizeObserver(() => {
  if (session.active) {
    session.viewer.size(width());
    session.viewer.draw();
  }
}).observe(model);
for (const b of $$('[data-scene]')) b.onclick = () => selectScene(b.dataset.scene);
for (const b of $$('[data-layout]')) b.onclick = () => {
  if (selectedLayout[session.kind] === b.dataset.layout) return;
  selectedLayout[session.kind] = b.dataset.layout;
  selectScene(session.kind);
};
export function enlarge() {
  if (!loading && !session.unavailable) selectScene(session.kind);
  // Перемещаем существующую сцену, чтобы сохранить контекст и обработчики.
  large.append($('#showroom'));
  large.showModal();
  large.scrollTop = 0;
  $('#controls').scrollTop = 0;
  interact();
}
$('#enlarge').onclick = enlarge;
large.onclose = () => {
  session.painting = false;
  framing.module = null;
  framing.measure = false;
  framing.item = null;
  if (session.active) session.viewer.draw();
  sizePanel.open = false;
  model.style.cursor = '';
  $('#home').append($('#showroom'));
  syncControls();
};

// При возврате из кэша навигации браузер восстанавливает эту же страницу.
// В таком случае сцена ещё понадобится вместе с текстурами и контекстом.
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) session.viewer?.dispose();
});
