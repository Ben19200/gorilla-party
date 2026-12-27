// What the player chose, remembered on this device.
import { FURS, CAPS } from './gorilla.js';
const KEY = 'gorilla-party', def = { name: '', cap: 0, coat: 0, turn: 30, volume: 1, code: '' };
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private window */ }
export const TURNS = [30, 45, 90, 0]; // 0 turns smoothly
export const cleanName = s => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
export const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
const int = (v, n, d) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
// Anything arriving from another player goes through here before it is used
export const cleanLook = l => ({ name: cleanName(l?.name) || 'Gorilla', color: CAPS[int(l?.cap, CAPS.length, 0)], coat: int(l?.coat, FURS.length, 0) });
export const settings = { ...def, ...saved }; settings.name = cleanName(settings.name) || 'Gorilla' + (100 + Math.floor(Math.random() * 900)); settings.cap = int(settings.cap, CAPS.length, 0); settings.coat = int(settings.coat, FURS.length, 0); if (!TURNS.includes(settings.turn)) settings.turn = 30; settings.code = cleanCode(settings.code); settings.volume = Math.max(0, Math.min(2, +settings.volume || 1));
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* nothing to do */ } };
save();
export const myLook = () => ({ name: settings.name, cap: settings.cap, coat: settings.coat });
