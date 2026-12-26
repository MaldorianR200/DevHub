import { $ } from '../dom.js';
import { session, framing, state, editingSections } from './session.js';
import { model } from './elements.js';

function bindToolbarTaps(toolbar) {
  // После перетаскивания браузер иногда пропускает click. Считаем касание
  // нажатием, если палец остался на той же кнопке и прошёл меньше 10 пикселей.
  let pendingTap;
  toolbar.addEventListener('touchstart', event => {
    const button = event.target.closest('button');
    pendingTap = button && event.touches.length === 1 ? { button, start: event.touches[0] } : null;
  }, { passive: true });
  toolbar.addEventListener('touchend', event => {
    const tap = pendingTap;
    pendingTap = null;
    if (!tap || !event.cancelable || event.touches.length) return;
    event.preventDefault();
    const end = event.changedTouches[0];
    if (Math.hypot(end.clientX - tap.start.clientX, end.clientY - tap.start.clientY) < 10 &&
        tap.button.contains(document.elementFromPoint(end.clientX, end.clientY))) tap.button.click();
  }, { passive: false });
  toolbar.addEventListener('touchcancel', () => { pendingTap = null; });
}

export function bindGestures(camera, modules, {
  interact, renderSoon, moveObject, paintPart, togglePart, notice,
}) {
  const { point, rotate, resetView, zoomBy } = camera;
  const { arrange, selection, updateItem } = modules;
  bindToolbarTaps($('#large .history'));
  bindToolbarTaps($('#row-tools'));
  let drag;
  const touches = new Map();

  function pinch() {
    const [a, b] = touches.values();
    return {
      distance: Math.max(4, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
      center: point({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }),
    };
  }
  // Одним пальцем можно прокручивать страницу. При втором касании отменяем
  // перетаскивание, чтобы жест масштабирования не сдвинул деталь мебели.
  model.addEventListener('touchstart', e => {
    if (!session.unavailable && e.targetTouches.length > 1 && e.cancelable) e.preventDefault();
  }, { passive: false });
  model.addEventListener('pointerdown', e => {
    if (session.unavailable || (e.button !== 0 && e.button !== 1)) return;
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
      shift: state[session.kind].shift, group: Symbol() };
    const gesture = drag;
    interact(() => {
      if (editingSections()) gesture.hit = session.viewer.sectionAt(...start);
      else gesture.part = session.viewer.pick(...start);
      if (framing.module && !gesture.hit?.item && !pan)
        gesture.unit = gesture.hit?.id ?? session.viewer.moduleAt(...start);
    });
  });
  model.addEventListener('pointermove', e => {
    if (session.unavailable) return;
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
      if (session.active && e.pointerType === 'mouse') {
        if (editingSections()) {
          const hit = session.viewer.sectionAt(...point(e));
          model.style.cursor = hit?.item ? 'move' : hit ? 'pointer' : '';
          return;
        }
        if (framing.module) {
          model.style.cursor = session.viewer.moduleAt(...point(e)) ? 'move' : '';
          return;
        }
        const type = session.viewer.pick(...point(e))?.userData.type;
        model.style.cursor = type === 'move' ? 'ew-resize' : type ? (session.painting ? 'crosshair' : 'pointer') : '';
      }
      return;
    }
    if (drag.id !== e.pointerId) return;
    // Небольшое смещение при нажатии не должно поворачивать сцену.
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
        const target = session.viewer.dropTarget(gesture.unit, gesture.start, current);
        framing.drop = target === gesture.unit ? null : target;
        session.viewer.draw();
      } else if (editingSections() && gesture.hit?.item) {
        const target = session.viewer.sectionAt(...current, true);
        if (!target) return;
        if (!gesture.selected) {
          selection(gesture.hit.id, gesture.hit.item.id);
          gesture.selected = true;
        }
        const y = target.height + gesture.hit.item.y - gesture.hit.height;
        updateItem({ destination: target.id, y, group: gesture.group, dragging: true });
      } else if (!framing.module && gesture.part?.userData.type === 'move') {
        const distance = session.viewer.displacement(current[0] - gesture.start[0], current[1] - gesture.start[1]);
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
    // До отпускания указателя менялась только подсветка. Фиксируем перестановку
    // один раз и запрещаем отложенному кадру снова показать подсказку.
    if (gesture.moved && gesture.unit && framing.module) {
      gesture.cancelled = true;
      const target = session.viewer.dropTarget(gesture.unit, gesture.start, point(e));
      framing.drop = null;
      if (target && target !== gesture.unit) arrange('move', target, gesture.unit);
      session.viewer.draw();
      return;
    }
    if (!gesture.moved && !gesture.pan) interact(() => {
      if (editingSections()) {
        const hit = gesture.hit;
        if (hit) selection(hit.id, hit.item?.id);
        else notice('Нажмите на секцию шкафа');
      } else if (framing.module) {
        const id = session.viewer.moduleAt(...gesture.start);
        if (id) selection(id);
        else notice('Нажмите на модуль кухни');
      } else if (gesture.part && gesture.part.userData.type !== 'move') {
        if (session.painting) paintPart(gesture.part.name);
        else togglePart(gesture.part.name);
      } else if (session.painting) notice('Выберите дверцу или ящик');
    });
  });
  function cancelPointer(e) {
    touches.delete(e.pointerId);
    if (drag?.id === e.pointerId) {
      drag.cancelled = true;
      drag = null;
      if (framing.drop) {
        framing.drop = null;
        session.viewer.draw();
      }
    }
  }
  model.addEventListener('pointercancel', cancelPointer);
  model.addEventListener('lostpointercapture', cancelPointer);
  model.addEventListener('keydown', e => {
    if (session.unavailable || e.ctrlKey || e.metaKey) return;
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

  return function resetGestures() {
    drag = null;
    touches.clear();
  };
}
