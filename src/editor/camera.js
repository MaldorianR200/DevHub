import { $ } from '../dom.js';
import { session, framing } from './session.js';
import { model, large, reset } from './elements.js';

export function bindCamera({ interact, syncHint }) {
  let zoomFrame;
  const minZoom = 0.6, maxZoom = 3.5;
  function rotate(x, y) {
    framing.view = 'custom';
    $('#view').value = '';
    $('#view-name').textContent = 'Ракурс';
    session.viewer.rotate(x, y);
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
    if (!session.active) return;
    session.viewer.reset();
    session.viewer.draw();
  }
  $('#view').onchange = e => resetView(e.target.value);
  $('#zoom-in').onclick = () => zoomBy(1.2, [0, 0]);
  $('#zoom-out').onclick = () => zoomBy(1 / 1.2, [0, 0]);
  $('#zoom-value').onclick = () => zoomBy(1 / framing.scale, [0, 0]);
  function syncZoom() {
    syncHint();
    $('#zoom-in').disabled = framing.scale >= maxZoom;
    $('#zoom-out').disabled = framing.scale <= minZoom;
    $('#zoom-value').textContent = Math.round(framing.scale * 100) + '%';
  }
  // Переводим координаты окна в диапазон [-1, 1]. В Three.js ось Y направлена вверх.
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
    // Сохраняем точку под курсором или между пальцами. При масштабе 100 %
    // предел сдвига равен нулю, и сцена возвращается в центр.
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
      if (session.active) session.viewer.draw();
      else interact();
    });
  }
  model.addEventListener('wheel', e => {
    if (session.unavailable || !e.deltaY || e.ctrlKey || e.metaKey) return;
    // На границе масштаба возвращаем прокрутку странице, пока диалог закрыт.
    if (!large.open && framing.scale === (e.deltaY > 0 ? minZoom : maxZoom)) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? model.clientHeight : 1;
    zoomBy(Math.exp(-e.deltaY * unit * 0.0016), point(e));
  }, { passive: false });
  reset.onclick = () => {
    resetView();
    model.focus({ preventScroll: true });
  };

  return { point, rotate, setCamera, resetView, zoomBy };
}
