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
    name: 'САНДИ',
    type: '3d',
    alt: 'Демонстрационная модель шкафа с открытыми секциями',
    intro: 'Конструктор шкафов для мебельной фабрики. Покупатель выбирает наполнение и сразу видит цену.',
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
      ? '<p><small>В портфолио можно поворачивать демонстрационную модель. Менять мебель и рассчитывать цену можно в самом конструкторе.</small></p>'
      : '';
  const actions =
    p.type === '3d'
      ? '<button class="btn primary" id="demo">Рассмотреть в 3D ' + icon('expand') + '</button>'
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

// The prerender and WebGL viewer share the same geometry and camera.
const model = $('#model'),
  canvas = $('canvas'),
  poster = $('#poster'),
  reset = $('#reset');
let kind = 'kitchen',
  viewer,
  loading,
  unavailable = false,
  active = false,
  drag,
  frame,
  dx = 0,
  dy = 0;
function showPoster() {
  cancelAnimationFrame(frame);
  frame = 0;
  dx = dy = 0;
  active = false;
  canvas.hidden = reset.hidden = true;
  poster.hidden = false;
}
function selectScene(id) {
  kind = id;
  showPoster();
  const p = projects.find((p) => p.id === kind);
  poster.src = imagePath(p);
  poster.alt = p.alt;
  for (const b of $$('[data-scene]')) b.setAttribute('aria-pressed', String(b.dataset.scene === kind));
  model.setAttribute(
    'aria-label',
    (kind === 'kitchen' ? 'Кухня' : 'Шкаф') +
      (unavailable ? '' : '. Для поворота используйте стрелки или перетаскивание'),
  );
}
function fallback() {
  unavailable = true;
  showPoster();
  selectScene(kind);
  model.style.cursor = 'default';
  model.removeAttribute('tabindex');
  $('.hint').textContent = 'Показано изображение модели. 3D недоступно.';
}
function load() {
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/viewer.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  return loading;
}
const width = () => Math.min(model.clientWidth * Math.min(2, devicePixelRatio), 1500);
async function turn(x, y) {
  if (unavailable) return;
  dx += x;
  dy += y;
  if (frame) return;
  frame = requestAnimationFrame(async () => {
    try {
      await load();
      if (!frame) return;
      if (!active) {
        viewer ??= window.createViewer(canvas);
        viewer.size(width());
        viewer.select(kind);
        active = true;
      }
      viewer.rotate(dx, dy);
      dx = dy = frame = 0;
      canvas.hidden = reset.hidden = false;
      poster.hidden = true;
    } catch {
      fallback();
    }
  });
}
model.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || unavailable) return;
  model.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  load().catch(fallback);
});
model.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const factor = 3 / model.clientWidth;
  turn((drag.x - e.clientX) * factor, (e.clientY - drag.y) * factor);
  drag.x = e.clientX;
  drag.y = e.clientY;
});
model.addEventListener('lostpointercapture', () => (drag = null));
model.addEventListener('keydown', (e) => {
  const step = { ArrowRight: [-0.16, 0], ArrowLeft: [0.16, 0], ArrowUp: [0, 0.13], ArrowDown: [0, -0.13] }[
    e.key
  ];
  if (step) {
    e.preventDefault();
    turn(...step);
  }
  if (e.key === 'Home') showPoster();
});
canvas.addEventListener('webglcontextlost', fallback);
new ResizeObserver(() => {
  if (active) {
    viewer.size(width());
    viewer.draw();
  }
}).observe(model);
for (const b of $$('[data-scene]')) b.onclick = () => selectScene(b.dataset.scene);
reset.onclick = () => {
  showPoster();
  model.focus({ preventScroll: true });
};
function enlarge() {
  large.append($('#showroom'));
  large.showModal();
}
$('#enlarge').onclick = enlarge;
large.onclose = () => $('#home').append($('#showroom'));
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) viewer?.dispose();
});
