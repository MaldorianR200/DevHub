// Скрипт подключён с defer. К моменту запуска разметка уже доступна.
// $$ возвращает снимок списка, который не меняется при обновлении DOM.
export const $ = (selector) => document.querySelector(selector);
export const $$ = (selector) => [...document.querySelectorAll(selector)];
export const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
