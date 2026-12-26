// В каждой паре указаны заголовок сцены и имя превью без расширения.
export const layouts = {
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

// При смене планировки редактор возвращается к её настройкам из saved.
// В state храним ссылки на последние выбранные кухню и шкаф. При закрытии
// диалога они сохраняются в памяти вкладки до перезагрузки страницы.
export const selectedLayout = { kitchen: 'island', wardrobe: 'straight' };
export const saved = { kitchen: {}, wardrobe: {} };
export const state = {};
export function defaults() {
  if (session.kind === 'wardrobe') {
    const walkIn = selectedLayout.wardrobe === 'walkin';
    return { width: 3650, height: 2700, depth: walkIn ? 680 : 800,
      finish: walkIn ? 'linen' : 'graphite', shift: walkIn ? 0 : 800, drawers: 3, sections: null };
  }
  return { finish: 'mixed', worktop: 'white', backsplash: 'light', sizes: null,
    shift: selectedLayout.kitchen === 'island' ? 650 : 40 };
}

// Положение камеры и режим редактирования не входят в историю мебели.
// Объект framing передаём по ссылке обоим способам отрисовки.
export const session = {
  kind: null, viewer: null, active: false, unavailable: false,
  painting: false, brush: 'sage',
};
export const framing = { scale: 1, x: 0, y: 0, view: 'default', measure: false, module: null };

export function freshSettings() {
  return { ...defaults(), layout: selectedLayout[session.kind], open: new Set(), accents: {} };
}
export const editingSections = () => session.kind === 'wardrobe' && !!framing.module;
export function currentPlan() {
  return session.kind === 'kitchen' ? session.viewer.kitchenPlan(state.kitchen) : session.viewer.wardrobePlan(state.wardrobe);
}
