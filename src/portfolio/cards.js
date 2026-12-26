import { $, $$, icon } from '../dom.js';
import { projects } from './projects.js';

const repo = 'https://github.com/MaldorianR200/';

const imagePath = p => p.type === '3d' ? 'assets/posters/' + p.id + '.webp' : 'assets/images/' + p.id + '.jpg';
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
const detail = $('#case');

// Разметку собираем из локального каталога. Перед подключением внешнего
// источника потребуется экранировать текст и проверять адреса ссылок.
export function initCards(openScene) {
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
        openScene(p.id);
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
}
