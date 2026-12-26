import './portfolio/navigation.js';
import './portfolio/rain.js';
import { initCards } from './portfolio/cards.js';
import { selectScene, enlarge } from './editor/controller.js';

// Редактор и карточки используют один экземпляр сцены. Three.js загружается
// отдельно, когда пользователь впервые взаимодействует с моделью.
selectScene('kitchen');
initCards(id => {
  selectScene(id);
  enlarge();
});

// Браузерные проверки читают состояние через один объект DevHub.
export { session, state, framing, currentPlan } from './editor/session.js';
