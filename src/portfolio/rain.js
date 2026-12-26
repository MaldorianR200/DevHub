import { $, icon } from '../dom.js';

const rain = $('#rain');
const toggle = $('#rain-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function createStream() {
  const stream = document.createElement('span');
  const length = 10 + Math.floor(Math.random() * 16);
  const duration = 9 + Math.random() * 11;
  const digit = () => Math.floor(Math.random() * 10);
  stream.dataset.trail = Array.from({ length }, digit).join('\n');
  stream.dataset.tip = digit();
  stream.style.animationDuration = duration + 's';
  stream.style.animationDelay = -Math.random() * duration + 's';
  stream.style.opacity = 0.5 + Math.random() * 0.5;
  return stream;
}

function fitStreams() {
  const count = Math.min(120, Math.ceil(rain.clientWidth / 20));
  while (rain.childElementCount < count) rain.append(createStream());
  while (rain.childElementCount > count) rain.lastElementChild.remove();
}

function setPaused(paused) {
  rain.classList.toggle('paused', paused);
  toggle.title = paused ? 'Включить анимацию фона' : 'Остановить анимацию фона';
  toggle.setAttribute('aria-label', toggle.title);
  toggle.innerHTML = icon(paused ? 'play' : 'pause');
}

fitStreams();
window.addEventListener('resize', fitStreams);
setPaused(reducedMotion.matches);
reducedMotion.addEventListener('change', e => setPaused(e.matches));
toggle.onclick = () => setPaused(!rain.classList.contains('paused'));
toggle.hidden = false;
