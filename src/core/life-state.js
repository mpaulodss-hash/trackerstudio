import {normalizeBoard,boardImageChars} from '../features/life-board.js';
import {normalizeFinance} from '../features/life-finance.js';
import {normalizeCycle} from '../features/life-cycle.js';
import {normalizeWeather,weatherImageChars} from '../features/life-weather.js';
import {normalizeReading,normalizeGoals} from '../features/life-personal.js';
import {normalizeAssets,assetImageChars} from '../features/life-assets.js';

export const LIFE_NORMALIZERS=Object.freeze({board:normalizeBoard,finance:normalizeFinance,cycle:normalizeCycle,weather:normalizeWeather,reading:normalizeReading,goals:normalizeGoals,assets:normalizeAssets});
export function normalizeLife(raw={}) {
  return Object.fromEntries(Object.entries(LIFE_NORMALIZERS).map(([key,normalize])=>[key,normalize(raw?.[key])]));
}
export function lifeImageChars(raw) {return boardImageChars(raw?.board)+assetImageChars(raw?.assets)+weatherImageChars(raw?.weather);}
