import { $, $$, icon } from '../dom.js';

// Клик на подложке приходит в сам dialog. Координаты позволяют отличить его
// от клика по пустому месту внутри окна, в том числе по внутренним отступам.
for (const dialog of $$('dialog')) {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      dialog.close();
  };
}

// Если браузер запретил доступ к localStorage, тему всё равно можно
// переключать до следующей загрузки страницы.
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
