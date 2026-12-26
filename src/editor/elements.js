import { $, $$ } from '../dom.js';

// При открытии диалога весь showroom переезжает вместе с элементами управления.
// Сам canvas может смениться при потере WebGL, поэтому здесь его не сохраняем.
export const large = $('#large');
export const model = $('#model');
export const reset = $('#reset');
export const sizePanel = $('#kitchen-size');
export const shift = $('#shift');
export const dimensions = $$('#wardrobe-options input');
