// The island computer for people on a screen: the same actions, as an ordinary form.
import { FURS, CAPS } from './gorilla.js';
import { settings, TURNS, cleanCode } from './settings.js';
import { turnName } from './computer.js';
const $ = id => document.getElementById(id), css = c => '#' + c.toString(16).padStart(6, '0'), CAPN = ['Red', 'Orange', 'Yellow', 'Lime', 'Green', 'Teal', 'Sky', 'Blue', 'Indigo', 'Purple', 'Pink', 'White', 'Grey', 'Black', 'Brown', 'Neon'];
export function setupForm(G, { framed, home }) {
  const el = $('form'), d = G.do, api = { isOpen: false, open, close, tick }; let back = null, clock = 0, key = '';
  function open() { if (G.vr) return; if (document.pointerLockElement) document.exitPointerLock(); back = document.activeElement; el.hidden = false; api.isOpen = true; dispatchEvent(new Event('blur')); $('f-name').value = settings.name; $('f-code').value ||= settings.code; key = ''; tick(1); $('f-close').focus(); }
  function close() { el.hidden = true; api.isOpen = false; (G.started ? $('view') : back)?.focus?.(); }
  const on = (id, f, ev = 'click') => $(id).addEventListener(ev, f), btn = (cls, label, f, style) => { const b = document.createElement('button'); b.className = cls; if (style) { b.style.setProperty('--c', style); b.setAttribute('aria-label', label); b.title = label; } else b.textContent = label; b.addEventListener('click', () => { f(); tick(1); }); return b; };
  on('open', open); on('cfg', open); on('f-close', close); el.addEventListener('pointerdown', e => { if (e.target === el) close(); }); el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); if (e.key === 'Tab') { const f = [...el.querySelectorAll('button,input')].filter(q => q.offsetParent && !q.disabled), i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } });
  const join = () => { G.audio.start(); d.join($('f-code').value); }; on('f-join', join); on('f-code', e => { if (e.key === 'Enter') join(); }, 'keydown'); on('f-public', () => { G.audio.start(); d.public(); }); on('f-leave', () => d.leave()); on('f-rand', () => { $('f-code').value = d.code(); });
  on('f-link', async () => { const c = cleanCode(G.net.room && !G.net.room.pub ? G.net.room.code : $('f-code').value); if (c.length < 4) { say('Type or make a code first.'); return; } const url = `${framed ? home : location.origin + location.pathname}#${c}`; try { await navigator.clipboard.writeText(url); say('Invite link copied.'); } catch { say(url); } });
  const name = () => say(d.name($('f-name').value) ? `You are now ${settings.name}.` : 'Names need a letter or number.'); on('f-save', name); on('f-name', e => { if (e.key === 'Enter') name(); }, 'keydown');
  on('f-mic', () => G.voice.toggle()); on('f-deaf', () => { G.voice.deaf = !G.voice.deaf; }); on('f-vol', e => d.volume(+e.target.value), 'input');
  CAPS.forEach((c, i) => $('f-caps').append(btn('', CAPN[i], () => d.cap(i), css(c)))); FURS.forEach((f, i) => $('f-furs').append(btn('', f.name, () => d.coat(i), css(f.tip)))); TURNS.forEach(t => $('f-turn').append(btn('b blue', turnName(t), () => d.turn(t))));
  let told = '', until = 0; function say(t) { told = t; until = performance.now() + 5000; tick(1); }
  const press = (id, i) => [...$(id).children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  function tick(dt) {
    if (!api.isOpen || (clock -= dt) > 0) return; clock = .25; const n = G.net, v = G.voice, people = G.actors.filter(a => a.human && !a.local), k = JSON.stringify([n.role, n.busy, n.note, n.room, v.on, v.deaf, v.note, v.level > .015, [...v.muted], people.map(a => [a.name, a.cast.color]), settings, performance.now() < until && told]); if (k === key) return; key = k;
    $('f-note').textContent = performance.now() < until ? told : n.busy ? n.note : n.on ? `You are in ${n.room.pub ? n.room.code : 'private server ' + n.room.code}${n.host ? ', and hosting it' : ''}.` : n.note || (framed ? `Online play and voice are blocked inside this page. Open ${home.replace('https://', '')} instead.` : 'You are playing on your own.');
    $('f-leave').hidden = !n.on; $('f-public').disabled = $('f-join').disabled = n.busy; $('f-mic').textContent = v.on ? 'Turn mic off' : 'Turn mic on'; $('f-deaf').textContent = v.deaf ? 'Hear everyone' : 'Mute everyone'; $('f-vol').value = settings.volume; $('f-voice').textContent = (v.note || 'Your mic is off until you turn it on. On public servers, strangers will hear you.') + (v.on && v.level > .015 ? ' We can hear you!' : '');
    press('f-caps', settings.cap); press('f-furs', settings.coat); press('f-turn', TURNS.indexOf(settings.turn));
    $('f-people').replaceChildren(...people.map(a => { const li = document.createElement('li'), s = document.createElement('span'); li.style.setProperty('--c', css(a.cast.color)); s.textContent = a.name; li.append(s, btn('b blue', v.muted.has(a.pid) ? 'Unmute' : 'Mute', () => d.mute(a))); if (n.host) li.append(btn('b red', 'Kick', () => n.kick(a))); return li; }));
  }
  const invite = cleanCode(location.hash); if (invite.length >= 4) { settings.code = invite; $('f-code').value = invite; setTimeout(() => { if (!G.started) open(); say(`You were invited to ${invite}. Press Join or open.`); }, 600); }
  return api;
}
