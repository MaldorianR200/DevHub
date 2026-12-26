'use strict';
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const repo = 'https://github.com/MaldorianR200/';
const projects = [
  {
    id: 'kitchen',
    name: 'Форма',
    type: '3d',
    alt: 'Демонстрационная модель кухни с островом',
    intro: '3D-конструктор кухни с планом комнаты и расчётом стоимости.',
    body: [
      'Пользователь задаёт размеры комнаты, размещает окна и двери, затем расставляет модули на плане или в 3D. В сцене можно открыть дверцы и ящики, поменять фасады и выбрать материал для отдельной части столешницы.',
      'Angular и Three.js показывают одну кухню в двух видах. Сервер на Java и Spring Boot хранит версии проекта в PostgreSQL и пересчитывает смету после изменений.',
    ],
    tags: ['Three.js', 'Angular', 'Java', 'PostgreSQL'],
  },
  {
    id: 'wardrobe',
    name: '3D-конфигураторы',
    calculator: 'https://sandi.test.sitenn.pro/admin/calculator',
    type: '3d',
    alt: 'Демонстрационная модель шкафа с открытыми секциями',
    intro: 'Проектирование шкафов в браузере с подбором материалов и расчётом стоимости.',
    body: [
      'В редакторе можно разделить шкаф на секции, добавить полки, штанги и ящики. Сцену можно повернуть и рассмотреть шкаф в комнате.',
      'Материалы, фурнитуру и цены конструктор берёт из справочников. По готовому проекту можно получить спецификацию деталей и договор с чертежом в PDF.',
    ],
    tags: ['Three.js', 'Angular', 'NgRx', 'Spring Boot'],
  },
  {
    id: 'lesson',
    name: 'LessonKit',
    type: 'web',
    alt: 'Главная страница LessonKit с примером онлайн-урока',
    intro: 'Платформа для репетиторов с расписанием, видеосвязью и общей доской.',
    body: [
      'Преподаватель планирует занятие и заранее готовит материалы на доске. Ученик заходит по ссылке. Во время урока до восьми участников могут говорить и рисовать вместе.',
      'После урока ученик отправляет числовые ответы с телефона. Преподаватель видит результат по каждому вопросу и отмечает оплату занятия в журнале.',
    ],
    tags: ['Angular', 'TypeScript', 'Java', 'Spring Boot'],
  },
  {
    id: 'atom',
    name: 'AtomWorld',
    type: 'web',
    alt: 'Стартовый экран игры «Покори атомный мир»',
    intro: 'Интерактивная игра об атомной энергетике для школьников 8–9 классов.',
    body: [
      'На пяти станциях игрок собирает атом гелия, разбирается в устройстве АЭС, сортирует отходы, изучает очистку воды и знакомится с профессиями атомной отрасли.',
      'Игра работает в браузере. Прогресс сохраняется в localStorage, звуки воспроизводятся через Web Audio API. В конце маршрута можно распечатать именной диплом.',
    ],
    tags: ['JavaScript', 'Web Audio API', 'Vite'],
    repo: 'AtomWorld',
    demo: true,
  },
  {
    id: 'rowing',
    name: 'Adaptive Rowing LMS',
    type: 'web',
    alt: 'Стартовая страница курса по адаптивной академической гребле',
    intro: 'Учебный прототип курса по адаптивной академической гребле.',
    body: [
      'Спортсмен читает материалы по безопасности и проходит тест из пяти заданий. Тренер и ассистент могут посмотреть учебный маршрут и примеры результатов.',
      'В интерфейсе можно изменить контраст, размер текста и уменьшить анимацию. Данные остаются в текущем браузере. Серверной авторизации и синхронизации между устройствами нет.',
    ],
    tags: ['Angular', 'TypeScript', 'localStorage'],
    repo: 'AdaptiveRowingLMS',
    demo: true,
  },
];
const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const imagePath = (p) => 'assets/' + p.id + (p.type === '3d' ? '.webp' : '.jpg');
const cover = (p, lazy = false) =>
  '<div class="cover ' +
  (p.type === '3d' ? 'room ' + p.id : '') +
  '"><img ' +
  (lazy ? 'loading="lazy" ' : '') +
  'src="' +
  imagePath(p) +
  '" alt="' +
  p.alt +
  '"></div>';
const tags = (p) =>
  '<div class="tags">' + p.tags.map((tag) => '<span>' + tag + '</span>').join('') + '</div>';
const link = (url, text, cls) =>
  '<a target="_blank" rel="noopener noreferrer" class="btn ' +
  cls +
  '" href="' +
  url +
  '">' +
  text +
  icon('up-right') +
  '</a>';
const detail = $('#case'),
  large = $('#large');
function openProject(p) {
  const copy = p.body.map((text) => '<p>' + text + '</p>').join('');
  const note =
    p.type === '3d'
      ? '<p><small>В демонстрационной сцене нажмите на дверцу или ящик. Расчёт стоимости доступен в самом конструкторе.</small></p>'
      : '';
  const actions =
    p.type === '3d'
      ? '<button class="btn primary" id="demo">Рассмотреть в 3D ' + icon('expand') + '</button>' +
        (p.calculator ? link(p.calculator, 'Открыть демо', 'outline') : '')
      : (p.demo ? link('https://maldorianr200.github.io/' + p.repo + '/', 'Открыть демо', 'primary') : '') +
        (p.repo ? link(repo + p.repo, 'GitHub', 'outline') : '');
  $('#content').innerHTML =
    cover(p) +
    '<div class="case-copy"><h2 id="case-title">' +
    p.name +
    '</h2>' +
    tags(p) +
    copy +
    note +
    (actions ? '<div class="buttons">' + actions + '</div>' : '') +
    '</div>';
  if ($('#demo'))
    $('#demo').onclick = () => {
      detail.close();
      selectScene(p.id);
      enlarge();
    };
  detail.showModal();
  detail.scrollTop = 0;
}
for (const p of projects) {
  const card = document.createElement('button');
  card.className = 'card';
  card.dataset.type = p.type;
  card.setAttribute('aria-haspopup', 'dialog');
  card.innerHTML =
    cover(p, true) + '<h3>' + p.name + icon('up-right') + '</h3><p>' + p.intro + '</p>' + tags(p);
  card.onclick = () => openProject(p);
  $('.cards').append(card);
}
for (const button of $$('[data-filter]'))
  button.onclick = () => {
    const filter = button.dataset.filter;
    for (const b of $$('[data-filter]')) b.setAttribute('aria-pressed', String(b === button));
    for (const c of $$('.card')) c.hidden = filter !== 'all' && filter !== c.dataset.type;
  };
for (const dialog of $$('dialog')) {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      dialog.close();
  };
}
const theme = $('#theme');
function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  theme.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
  theme.innerHTML = icon(dark ? 'sun' : 'moon');
}
try {
  setTheme(localStorage.getItem('sz-theme') === 'dark');
} catch {}
theme.onclick = () => {
  const dark = !document.documentElement.classList.contains('dark');
  setTheme(dark);
  try {
    localStorage.setItem('sz-theme', dark ? 'dark' : 'light');
  } catch {}
};
function menu(open) {
  $('#navigation').classList.toggle('open', open);
  $('#toggle').setAttribute('aria-expanded', String(open));
  $('#toggle').innerHTML = icon(open ? 'close' : 'menu');
}
$('#toggle').onclick = () => menu(!$('#navigation').classList.contains('open'));
document.addEventListener('click', (e) => {
  if (!e.composedPath().includes($('#toggle')) && $('#navigation').classList.contains('open')) menu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') menu(false);
});

// All rendering modes share the same geometry and camera.
const model = $('#model'),
  poster = $('#poster'),
  reset = $('#reset');
let canvas = $('canvas');
const layouts = {
  kitchen: {
    linear: ['Прямая кухня', 'linear'],
    lshape: ['Угловая кухня', 'lshape'],
    ushape: ['П-образная кухня', 'ushape'],
    island: ['Кухня с островом', 'kitchen'],
  },
  wardrobe: {
    straight: ['Прямой шкаф', 'wardrobe'],
    corner: ['Угловой шкаф', 'corner'],
    sliding: ['Шкаф-купе', 'sliding'],
    walkin: ['Гардеробная', 'walkin'],
  },
};
const selectedLayout = { kitchen: 'island', wardrobe: 'straight' };
const saved = { kitchen: {}, wardrobe: {} };
const state = {};
function defaults() {
  if (kind === 'wardrobe') return { width: 3650, height: 2700, depth: 800, finish: 'graphite', shift: 800, drawers: 3, sections: null };
  return { finish: 'mixed', worktop: 'white', backsplash: 'light', sizes: null,
    shift: selectedLayout.kitchen === 'island' ? 650 : 40 };
}
const shift = $('#shift');
const dimensions = $$('#wardrobe-options input');
let kind, viewer, loading, unavailable = false, active = false, drag, frame;
const framing = { scale: 1, x: 0, y: 0, view: 'default', measure: false, module: null };
const minZoom = 0.6, maxZoom = 3.5;
const touches = new Map();
let zoomFrame, noticeTimer, painting = false, brush = 'sage', loadFailed = false;
function freshSettings() {
  return { ...defaults(), layout: selectedLayout[kind], open: new Set(), accents: {} };
}
// Each layout has its own history. Camera changes never replace a furniture edit.
const histories = new WeakMap();
function timeline() {
  const options = state[kind];
  if (!histories.has(options)) histories.set(options, { undo: [], redo: [], group: null });
  return histories.get(options);
}
function snapshot() {
  const options = state[kind];
  return { ...options, open: new Set(options.open), accents: { ...options.accents } };
}
function remember(group = null) {
  const log = timeline();
  if (group && log.group === group) return;
  log.group = group;
  log.undo.push(snapshot());
  if (log.undo.length > 40) log.undo.shift();
  log.redo.length = 0;
}
function stepHistory(direction) {
  const log = timeline();
  if (!log[direction].length) return;
  cancelAnimationFrame(frame);
  log.group = null;
  log[direction === 'undo' ? 'redo' : 'undo'].push(snapshot());
  Object.assign(state[kind], log[direction].pop());
  interact(() => {
    if (framing.module && !currentPlan().modules[framing.module]) {
      framing.module = Object.keys(currentPlan().modules)[0];
      framing.item = null;
    }
    if (editingSections() && framing.item) {
      const plan = viewer.wardrobePlan(state.wardrobe);
      const section = Object.values(plan.modules).find(m => m.items.some(i => i.id === framing.item));
      if (!section) framing.item = null;
      else if (section.id !== framing.module) {
        const current = plan.modules[framing.module];
        if (section.key !== current.key || section.turned !== current.turned) faceSection(section.id);
        framing.module = section.id;
      }
    }
    viewer.rebuild();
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
const sizePanel = $('#kitchen-size'), moduleList = $('#module-list'), sizeRows = $('#size-rows');
const itemList = $('#item-list'), transfer = $('#transfer');
const itemNumber = $('#item-mm'), itemSlider = $('#item-slider');
const itemNames = { shelf: 'Полка', drawer: 'Ящик', rail: 'Штанга' };
const editingSections = () => kind === 'wardrobe' && !!framing.module;
function currentPlan() {
  return kind === 'kitchen' ? viewer.kitchenPlan(state.kitchen) : viewer.wardrobePlan(state.wardrobe);
}
function syncRow(plan, selected) {
  const kitchen = kind === 'kitchen';
  const s = state[kind].sizes ?? {};
  const restore = $('#restore-unit');
  restore.hidden = !kitchen || !(s.noBlock || s.noTower);
  restore.textContent = s.noBlock ? '+ Вернуть остров' : '+ Вернуть пенал';
  if (!selected) return;
  const row = plan.rows[selected.key];
  const title = kitchen ? 'Удалить модуль' : 'Удалить секцию';
  $('#remove-unit').title = title;
  $('#remove-unit').setAttribute('aria-label', title);
  $('#remove-unit').disabled = !!row && row.ids.length <= row.minCount;
  $('#add-unit').hidden = !row;
  $('#add-unit').textContent = kitchen ? '+ Модуль' : '+ Секция';
  const center = selected.fields.center;
  $('#unit-prev').disabled = row ? selected.index === 0 : center ? center.value === center.min : !s.towerRight;
  $('#unit-next').disabled = row ? selected.index === row.ids.length - 1 : center ? center.value === center.max : !!s.towerRight;
  $('#module-hint').textContent = !kitchen
    ? 'Перетащите корпус за заднюю стенку. Полки, ящики и штанги можно двигать отдельно.'
    : row ? 'Перетащите модуль на место другого в этом ряду. Новый модуль появится после выбранного.'
    : center ? 'Перетащите остров вдоль кухни или сдвиньте его стрелками.'
    : 'Перетащите пенал на другой край кухни или нажмите стрелку.';
}
function arrange(action, target, origin = framing.module) {
  const plan = currentPlan(), m = plan.modules[origin];
  const options = state[kind];
  const key = kind === 'kitchen' ? 'sizes' : 'sections';
  const s = options[key] ?? {};
  let selected = origin, data;
  if (action === 'restore') {
    if (s.noTower && plan.spanMin + (s.tower ?? 748) > plan.fields.width.value)
      return notice('Для пенала не хватает места. Увеличьте ширину кухни.');
    selected = s.noTower ? 'tall' : 'block';
    data = { ...s, noBlock: false, noTower: false };
  } else if (m?.key) {
    const row = plan.rows[m.key];
    if (action === 'step') target = row.ids[m.index + target];
    const result = row.arrange(origin, action, target);
    if (!result) {
      if (action === 'add') notice('В ряду не хватает места для ещё одного корпуса');
      return;
    }
    ({ selected, data } = result);
  } else if (action === 'remove') {
    data = { ...s, [origin === 'tall' ? 'noTower' : 'noBlock']: true };
    selected = plan.rows.base.ids[0];
  } else if (origin === 'block') {
    const center = m.fields.center;
    data = plan.change('block', 'center', center.value + (action === 'step' ? 100 * target : target));
    if (Math.round(data.center - plan.overall.min[0] * 1000) === center.value) return;
  } else if (origin === 'tall') {
    if ((target > 0) === !!s.towerRight) return;
    data = { ...s, towerRight: target > 0 };
  } else return;
  cancelAnimationFrame(frame);
  remember();
  options[key] = data;
  framing.module = selected;
  framing.item = null;
  if (kind === 'kitchen') {
    const next = currentPlan();
    if (origin === 'block' && selected === 'block') {
      options.shift += next.modules.block.fields.center.value - m.fields.center.value;
    }
    options.shift = Math.max(next.minShift, Math.min(next.maxShift, options.shift));
  }
  viewer.rebuild();
  syncControls();
}
$('#restore-unit').onclick = () => arrange('restore');
$('#add-unit').onclick = () => arrange('add');
$('#remove-unit').onclick = () => arrange('remove');
$('#unit-prev').onclick = () => arrange('step', -1);
$('#unit-next').onclick = () => arrange('step', 1);
// A browser can suppress the synthetic click immediately after a touch
// drag. Handle clean taps here, leaving scrolling and multi-touch alone.
const rowTools = $('#row-tools');
let rowTap;
rowTools.addEventListener('touchstart', event => {
  const button = event.target.closest('button');
  rowTap = button && event.touches.length === 1 ? { button, start: event.touches[0] } : null;
}, { passive: true });
rowTools.addEventListener('touchend', event => {
  const tap = rowTap;
  rowTap = null;
  if (!tap || !event.cancelable || event.touches.length) return;
  event.preventDefault();
  const end = event.changedTouches[0];
  if (Math.hypot(end.clientX - tap.start.clientX, end.clientY - tap.start.clientY) < 10 &&
      tap.button.contains(document.elementFromPoint(end.clientX, end.clientY))) tap.button.click();
}, { passive: false });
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
  const plan = viewer.wardrobePlan(state.wardrobe);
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
    const vertical = source === destination && state.wardrobe.sections?.[source]?.items;
    state.wardrobe.sections = next;
    if (vertical) viewer.reposition();
    else viewer.rebuild();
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
  viewer.focusSection(id);
  rotate(0, 0);
}
function selection(id, item = null) {
  const wasEditing = editingSections();
  if (kind === 'wardrobe') {
    if (!id) sizePanel.open = false;
    if (id && !framing.module) faceSection(id);
    framing.item = item;
  }
  framing.module = id;
  if (id) {
    painting = false;
    if (!wasEditing) framing.measure = true;
  }
  syncControls();
  if (active) viewer.draw();
}
function measure(show) {
  framing.measure = show;
  if (!show && kind === 'kitchen') framing.module = null;
  syncControls();
  if (active) viewer.draw();
  else interact();
}
$('#measure').onclick = () => measure(!framing.measure);
sizePanel.ontoggle = () => {
  if (!large.open) return;
  if (kind === 'wardrobe') {
    if (!sizePanel.open) selection(null);
    else interact(() => { if (sizePanel.open && kind === 'wardrobe') selection(currentPlan().modules.main1 ? 'main1' : currentPlan().rows.main.ids[0]); });
    return;
  }
  if (sizePanel.open) measure(true);
  else if (framing.module) selection(null);
};
$('#size-one').onclick = () => selection(moduleList.value || currentPlan().rows.base.ids[0]);
$('#size-all').onclick = $('#module-done').onclick = () => selection(null);
moduleList.onchange = () => {
  if (kind === 'wardrobe') faceSection(moduleList.value);
  selection(moduleList.value);
};
function resizeModule(input) {
  if (!active || !Number.isFinite(input.valueAsNumber)) return;
  const id = framing.module, key = input.dataset.size;
  const plan = kind === 'kitchen' ? viewer.kitchenPlan(state.kitchen) : viewer.wardrobePlan(state.wardrobe);
  const field = (plan.modules[id]?.fields ?? plan.fields)[key];
  const next = Math.min(field.max, Math.max(field.min, Math.round(input.valueAsNumber)));
  if (next !== input.valueAsNumber) notice('Допустимый размер от ' + field.min + ' до ' + field.max + ' мм');
  if (next !== field.value) {
    edit(kind === 'kitchen' ? 'sizes' : 'sections', plan.change(id, key, next), input.type === 'range' ? input : null);
  }
  input.value = next;
}
function syncSizes(plan) {
  const id = framing.module, selected = plan.modules[id];
  $('#size-all').setAttribute('aria-pressed', String(!selected));
  $('#size-one').setAttribute('aria-pressed', String(!!selected));
  $('#module-options').hidden = !selected;
  const layout = state[kind].layout;
  syncRow(plan, selected);
  const signature = layout + '-' + Object.keys(plan.modules).join(',');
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
  $('#size-note').textContent = kind === 'wardrobe'
    ? 'Длина ряда сохраняется. Соседние секции подстраиваются автоматически.'
    : selected && id !== 'block'
    ? 'При изменении ширины соседние модули подстраиваются под длину ряда.'
    : 'Введите размер в миллиметрах или передвиньте ползунок.';
}
function syncControls() {
  const kitchen = kind === 'kitchen';
  const options = state[kind];
  $('#scene-title').textContent = layouts[kind][options.layout][0];
  $('#layouts').setAttribute('aria-label', kitchen ? 'Планировка кухни' : 'Тип шкафа');
  for (const b of $$('[data-layout]')) {
    b.hidden = !layouts[kind][b.dataset.layout];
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
  const plan = kitchen && active ? viewer.kitchenPlan(options) : null;
  if (plan) syncSizes(plan);
  const wardrobe = !kitchen && active ? viewer.wardrobePlan(options) : null;
  if (wardrobe) {
    $('#width').min = Math.ceil(wardrobe.minWidth / 10) * 10;
    $('#depth').max = Math.floor(wardrobe.maxDepth / 10) * 10;
    $('#height').min = Math.ceil(wardrobe.minHeight / 10) * 10;
    if (sections) {
      syncItems(wardrobe, wardrobe.modules[framing.module]);
      syncSizes(wardrobe);
    }
    $('[data-part=drawer]').disabled = !Object.values(wardrobe.modules).some(m => m.items.some(i => i.type === 'drawer'));
  } else $('[data-part=drawer]').disabled = false;
  $('.part-actions').hidden = sections;
  shift.closest('label').hidden = sections;
  $('#worktop-options').hidden = !kitchen;
  $('#undo').disabled = !timeline().undo.length;
  $('#redo').disabled = !timeline().redo.length;
  $('#splash-option').hidden = !kitchen;
  $('#drawer-option').hidden = kitchen || sections || !!options.sections?.main1?.items || (wardrobe && !wardrobe.modules.main1);
  if (kitchen) $('#backsplash').value = options.backsplash;
  for (const b of $$('[data-drawers]'))
    b.setAttribute('aria-pressed', String(+b.dataset.drawers === options.drawers));
  $('[data-finish="mixed"]').hidden = !kitchen || painting;
  large.classList.toggle('painting', painting);
  $('#paint-done').hidden = !painting;
  syncHint();
  $('#paint-hint').hidden = !painting;
  $('#clear-accents').hidden = !Object.keys(options.accents).length;
  for (const b of $$('[data-paint]'))
    b.setAttribute('aria-pressed', String((b.dataset.paint === 'one') === painting));
  $('#object-label').textContent = kitchen ? 'Сдвинуть чашу' : 'Сдвинуть пуф';
  // On a wall worktop the bowl stays between the hob and the sink.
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
      const selected = b.dataset[key] === (painting && key === 'finish' ? brush : options[key]);
      b.setAttribute('aria-pressed', String(selected));
      if (selected) $('#' + key + '-name').textContent = b.title;
    }
  }
  for (const button of $$('[data-part]')) {
    const type = button.dataset.part;
    button.hidden = type === 'door' && options.layout === 'walkin';
    const open = active && viewer.isOpen(type);
    if (type === 'door' && options.layout === 'sliding') {
      button.textContent = open ? 'Сдвинуть двери' : 'Раздвинуть двери';
      continue;
    }
    button.textContent = type === 'door'
      ? (open ? 'Закрыть дверцы' : 'Открыть дверцы')
      : (open ? 'Задвинуть ящики' : 'Выдвинуть ящики');
  }
}
function selectScene(id) {
  if (kind !== id || editingSections()) sizePanel.open = false;
  framing.item = framing.drop = null;
  kind = id;
  framing.module = null;
  $('#measurements').hidden = true;
  state[kind] = saved[kind][selectedLayout[kind]] ??= freshSettings();
  timeline().group = null;
  painting = false;
  $('#scene-notice').hidden = true;
  cancelAnimationFrame(frame);
  drag = null;
  touches.clear();
  setCamera('default');
  active = false;
  canvas.hidden = reset.hidden = true;
  poster.hidden = false;
  const [title, file] = layouts[kind][state[kind].layout];
  poster.src = 'assets/' + file + '.webp';
  poster.alt = title;
  for (const b of $$('[data-scene]')) b.setAttribute('aria-pressed', String(b.dataset.scene === kind));
  $('#controls').scrollTop = 0;
  syncControls();
  model.style.cursor = unavailable ? 'default' : '';
  const action = state[kind].layout === 'walkin'
    ? 'Нажмите на ящик.'
    : state[kind].layout === 'sliding'
      ? 'Нажмите на центральные двери.'
      : 'Нажмите на дверцу или ящик.';
  const zoomHint = matchMedia('(pointer: coarse)').matches
    ? 'Меняйте масштаб двумя пальцами.' : 'Меняйте масштаб колёсиком мыши.';
  const hint = action + ' Потяните фон для поворота. ' + zoomHint;
  model.dataset.hint = hint;
  syncHint();
  model.setAttribute('aria-label', $('#scene-title').textContent + (unavailable ? '' :
    '. Стрелки поворачивают сцену, плюс и минус меняют масштаб. ' + hint));
  const changed = state[kind].open.size || Object.keys(state[kind].accents).length ||
    Object.entries(defaults()).some(([k, v]) => state[kind][k] !== v);
  if (!unavailable && (large.open || changed)) interact();
}
function syncHint() {
  if (unavailable || !model.dataset.hint) return;
  const pan = matchMedia('(pointer: coarse)').matches
    ? 'Сдвигайте увеличенную сцену двумя пальцами.'
    : 'Удерживайте Shift и перетаскивайте увеличенную сцену мышью.';
  const text = loadFailed ? 'Модель не загрузилась. Нажмите «Настроить» ещё раз.' :
    editingSections() ? 'Выберите секцию. Потяните деталь, чтобы переместить её.' :
    framing.module ? 'Перетащите модуль в пределах ряда. Потяните фон, чтобы повернуть сцену.' :
    painting ? 'Нажмите на дверцу или ящик, чтобы изменить отделку.' :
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
  unavailable = true;
  large.classList.add('static');
  selectScene(kind);
  model.style.cursor = 'default';
  model.removeAttribute('tabindex');
  $('#enlarge').lastChild.textContent = 'Увеличить';
  $('.hint').textContent = 'Показано изображение модели. 3D недоступно.';
}
function load() {
  if (!loading)
    loading = new Promise((resolve, reject) => {
      loadFailed = false;
      syncHint();
      const script = document.createElement('script');
      script.src = 'assets/viewer.js?v=7';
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
  // A WebGL canvas cannot switch context types, even after context loss.
  const replacement = canvas.cloneNode(false);
  canvas.replaceWith(replacement);
  canvas = replacement;
  viewer?.dispose();
  viewer = window.createViewer(canvas, true, framing);
  active = false;
}
function displayModel() {
  viewer.size(width());
  viewer.select(kind, state[kind]);
  active = true;
  canvas.hidden = false;
  poster.hidden = true;
  syncControls();
}
async function interact(action) {
  if (unavailable) return;
  const options = state[kind];
  try {
    await load();
    if (unavailable || options !== state[kind]) return;
    if (!active) {
      try {
        viewer ??= window.createViewer(canvas, false, framing);
        displayModel();
      } catch (error) {
        if (viewer?.software) throw error;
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
function renderSoon(action) {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => interact(action));
}
function togglePart(name) {
  remember();
  viewer.toggle(name);
  syncControls();
}
for (const b of $$('[data-part]')) b.onclick = () => interact(() => togglePart(b.dataset.part));
function edit(key, value, group) {
  const options = state[kind];
  const clear = key === 'finish' && Object.keys(options.accents).length;
  if (!clear && options[key] === value) return;
  remember(group);
  if (clear) options.accents = {};
  options[key] = value;
  if (key === 'sizes') {
    const plan = viewer.kitchenPlan(options);
    options.shift = Math.max(plan.minShift, Math.min(plan.maxShift, options.shift));
  }
  syncControls();
  renderSoon(() => {
    viewer.rebuild();
    syncControls();
  });
}
for (const b of $$('[data-paint]')) b.onclick = () => {
  painting = b.dataset.paint === 'one';
  if (painting && framing.module) selection(null);
  model.style.cursor = '';
  syncControls();
};
$('#paint-done').onclick = () => $('[data-paint=all]').click();
large.addEventListener('cancel', e => {
  if (framing.module) {
    e.preventDefault();
    selection(null);
  }
  if (painting) {
    e.preventDefault();
    $('#paint-done').click();
  }
});
for (const b of $$('[data-finish]')) b.onclick = () => {
  if (!painting) return edit('finish', b.dataset.finish);
  brush = b.dataset.finish;
  syncControls();
};
function paintPart(name) {
  const accents = { ...state[kind].accents };
  if (accents[name] === brush) delete accents[name];
  else accents[name] = brush;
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
  if (shift.valueAsNumber === state[kind].shift) return;
  remember(group);
  state[kind].shift = shift.valueAsNumber;
  syncControls();
  if (active) viewer.move();
  else interact();
}
shift.oninput = () => moveObject(shift.valueAsNumber, shift);
$('#restore-scene').onclick = () => {
  remember();
  Object.assign(state[kind], freshSettings());
  selectScene(kind);
};
function rotate(x, y) {
  framing.view = 'custom';
  $('#view').value = '';
  $('#view-name').textContent = 'Ракурс';
  viewer.rotate(x, y);
  reset.hidden = false;
}
function setCamera(view) {
  resetZoom();
  framing.view = view;
  $('#view').value = view;
  $('#view-name').textContent = $('#view').selectedOptions[0].textContent;
  reset.hidden = view === 'default';
}
function resetView(view = 'default') {
  setCamera(view);
  if (!active) return;
  viewer.reset();
  viewer.draw();
}
$('#view').onchange = e => resetView(e.target.value);
$('#zoom-in').onclick = () => zoomBy(1.2, [0, 0]);
$('#zoom-out').onclick = () => zoomBy(1 / 1.2, [0, 0]);
$('#zoom-value').onclick = () => zoomBy(1 / framing.scale, [0, 0]);
$('#snapshot').onclick = () => interact(() => {
  const download = document.createElement('a');
  download.download = 'DevHub-' + state[kind].layout + '.png';
  try {
    viewer.size(1500, true);
    viewer.draw();
    download.href = viewer.png();
    download.click();
  } catch {
    notice('Не удалось сохранить снимок');
  } finally {
    viewer.size(width());
    viewer.draw();
  }
});
function syncZoom() {
  syncHint();
  $('#zoom-in').disabled = framing.scale >= maxZoom;
  $('#zoom-out').disabled = framing.scale <= minZoom;
  $('#zoom-value').textContent = Math.round(framing.scale * 100) + '%';
}
function point(e) {
  const rect = model.getBoundingClientRect();
  return [2 * (e.clientX - rect.left) / rect.width - 1, 1 - 2 * (e.clientY - rect.top) / rect.height];
}
function resetZoom() {
  cancelAnimationFrame(zoomFrame);
  zoomFrame = null;
  Object.assign(framing, { scale: 1, x: 0, y: 0 });
  syncZoom();
}
function zoomBy(factor, from, to = from) {
  const scale = Math.max(minZoom, Math.min(maxZoom, framing.scale * factor));
  const ratio = scale / framing.scale;
  // Keep the point beneath the cursor or the middle of the pinch in place.
  // At the default scale the whole scene fits again, with no residual pan.
  const limit = Math.abs(scale - 1);
  const bound = value => Math.max(-limit, Math.min(limit, value));
  framing.x = bound(to[0] + (framing.x - from[0]) * ratio);
  framing.y = bound(to[1] + (framing.y - from[1]) * ratio);
  framing.scale = scale;
  syncZoom();
  reset.hidden = false;
  if (zoomFrame != null) return;
  zoomFrame = requestAnimationFrame(() => {
    zoomFrame = null;
    if (active) viewer.draw();
    else interact();
  });
}
model.addEventListener('wheel', e => {
  if (unavailable || !e.deltaY || e.ctrlKey || e.metaKey) return;
  // At either limit the next wheel step can scroll the portfolio again.
  if (!large.open && framing.scale === (e.deltaY > 0 ? minZoom : maxZoom)) return;
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? model.clientHeight : 1;
  zoomBy(Math.exp(-e.deltaY * unit * 0.0016), point(e));
}, { passive: false });
function pinch() {
  const [a, b] = touches.values();
  return {
    distance: Math.max(4, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    center: point({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }),
  };
}
// Let a single finger scroll the homepage. Reserve two fingers for the model.
model.addEventListener('touchstart', e => {
  if (!unavailable && e.targetTouches.length > 1 && e.cancelable) e.preventDefault();
}, { passive: false });
model.addEventListener('pointerdown', e => {
  if (unavailable || (e.button !== 0 && e.button !== 1)) return;
  const pan = e.button === 1 || e.shiftKey;
  if (pan) e.preventDefault();
  const touch = e.pointerType === 'touch';
  if ((drag || touches.size) && !(touch && touches.size)) return;
  model.setPointerCapture(e.pointerId);
  if (touch) {
    touches.set(e.pointerId, e);
    if (touches.size > 1) {
      if (drag) drag.cancelled = true;
      framing.drop = null;
      drag = null;
      return;
    }
  }
  const start = point(e);
  drag = { id: e.pointerId, pan, start, prev: start, x: e.clientX, y: e.clientY,
    shift: state[kind].shift, group: Symbol() };
  const gesture = drag;
  interact(() => {
    if (editingSections()) gesture.hit = viewer.sectionAt(...start);
    else gesture.part = viewer.pick(...start);
    if (framing.module && !gesture.hit?.item && !pan)
      gesture.unit = gesture.hit?.id ?? viewer.moduleAt(...start);
  });
});
model.addEventListener('pointermove', e => {
  if (unavailable) return;
  if (touches.has(e.pointerId)) {
    const before = touches.size === 2 && pinch();
    touches.set(e.pointerId, e);
    if (before) {
      const after = pinch();
      zoomBy(after.distance / before.distance, before.center, after.center);
      return;
    }
  }
  if (!drag) {
    if (active && e.pointerType === 'mouse') {
      if (editingSections()) {
        const hit = viewer.sectionAt(...point(e));
        model.style.cursor = hit?.item ? 'move' : hit ? 'pointer' : '';
        return;
      }
      if (framing.module) {
        model.style.cursor = viewer.moduleAt(...point(e)) ? 'move' : '';
        return;
      }
      const type = viewer.pick(...point(e))?.userData.type;
      model.style.cursor = type === 'move' ? 'ew-resize' : type ? (painting ? 'crosshair' : 'pointer') : '';
    }
    return;
  }
  if (drag.id !== e.pointerId) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
  drag.moved = true;
  const gesture = drag;
  const current = point(e);
  renderSoon(() => {
    if (gesture.cancelled) return;
    if (gesture.pan) {
      zoomBy(1, gesture.prev, current);
      gesture.prev = current;
    } else if (gesture.unit) {
      if (framing.module !== gesture.unit || framing.item) selection(gesture.unit);
      const target = viewer.dropTarget(gesture.unit, gesture.start, current);
      framing.drop = target === gesture.unit ? null : target;
      viewer.draw();
    } else if (editingSections() && gesture.hit?.item) {
      const target = viewer.sectionAt(...current, true);
      if (!target) return;
      if (!gesture.selected) {
        selection(gesture.hit.id, gesture.hit.item.id);
        gesture.selected = true;
      }
      const y = target.height + gesture.hit.item.y - gesture.hit.height;
      updateItem({ destination: target.id, y, group: gesture.group, dragging: true });
    } else if (!framing.module && gesture.part?.userData.type === 'move') {
      const distance = viewer.displacement(current[0] - gesture.start[0], current[1] - gesture.start[1]);
      moveObject(gesture.shift + distance, gesture.group);
    } else {
      rotate((gesture.prev[0] - current[0]) * 1.5, (gesture.prev[1] - current[1]) * 1.2);
      gesture.prev = current;
    }
  });
});
model.addEventListener('pointerup', e => {
  touches.delete(e.pointerId);
  if (drag?.id !== e.pointerId) return;
  const gesture = drag;
  drag = null;
  if (gesture.moved && gesture.unit && framing.module) {
    gesture.cancelled = true;
    const target = viewer.dropTarget(gesture.unit, gesture.start, point(e));
    framing.drop = null;
    if (target && target !== gesture.unit) arrange('move', target, gesture.unit);
    viewer.draw();
    return;
  }
  if (!gesture.moved && !gesture.pan) interact(() => {
    if (editingSections()) {
      const hit = gesture.hit;
      if (hit) selection(hit.id, hit.item?.id);
      else notice('Нажмите на секцию шкафа');
    } else if (framing.module) {
      const id = viewer.moduleAt(...gesture.start);
      if (id) selection(id);
      else notice('Нажмите на модуль кухни');
    } else if (gesture.part && gesture.part.userData.type !== 'move') {
      if (painting) paintPart(gesture.part.name);
      else togglePart(gesture.part.name);
    } else if (painting) notice('Выберите дверцу или ящик');
  });
});
function cancelPointer(e) {
  touches.delete(e.pointerId);
  if (drag?.id === e.pointerId) {
    drag.cancelled = true;
    drag = null;
    if (framing.drop) {
      framing.drop = null;
      viewer.draw();
    }
  }
}
model.addEventListener('pointercancel', cancelPointer);
model.addEventListener('lostpointercapture', cancelPointer);
model.addEventListener('keydown', e => {
  if (unavailable || e.ctrlKey || e.metaKey) return;
  if (editingSections() && framing.item && e.key === 'Delete') {
    e.preventDefault();
    updateItem({ remove: true });
    return;
  }
  if (['+', '=', '-'].includes(e.key)) {
    e.preventDefault();
    zoomBy(e.key === '-' ? 1 / 1.2 : 1.2, [0, 0]);
    return;
  }
  const step = { ArrowRight: [-0.16, 0], ArrowLeft: [0.16, 0], ArrowUp: [0, 0.13], ArrowDown: [0, -0.13] }[e.key];
  if (step || e.key === 'Home') e.preventDefault();
  if (step) interact(() => rotate(...step));
  if (e.key === 'Home') resetView();
});
canvas.addEventListener('webglcontextlost', () => {
  if (unavailable || viewer?.software) return;
  try {
    const visible = active;
    useSoftwareRenderer();
    if (visible) displayModel();
  } catch (error) {
    console.warn('Canvas 2D:', error);
    fallback();
  }
});
new ResizeObserver(() => {
  if (active) {
    viewer.size(width());
    viewer.draw();
  }
}).observe(model);
for (const b of $$('[data-scene]')) b.onclick = () => selectScene(b.dataset.scene);
for (const b of $$('[data-layout]')) b.onclick = () => {
  if (selectedLayout[kind] === b.dataset.layout) return;
  selectedLayout[kind] = b.dataset.layout;
  selectScene(kind);
};
reset.onclick = () => {
  resetView();
  model.focus({ preventScroll: true });
};
function enlarge() {
  if (!loading && !unavailable) selectScene(kind);
  large.append($('#showroom'));
  large.showModal();
  large.scrollTop = 0;
  $('#controls').scrollTop = 0;
  interact();
}
$('#enlarge').onclick = enlarge;
large.onclose = () => {
  painting = false;
  framing.module = null;
  framing.measure = false;
  framing.item = null;
  if (active) viewer.draw();
  sizePanel.open = false;
  model.style.cursor = '';
  $('#home').append($('#showroom'));
  syncControls();
};
selectScene('kitchen');
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) viewer?.dispose();
});
