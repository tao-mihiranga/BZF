// ---------------------------------------------------------------------------
// UI: screens, HUD, announcements, character select, markers, touch controls.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { CHARACTERS } from './config.js';
import { clamp, formatTime } from './utils.js';

const $ = (id) => document.getElementById(id);
let lastSharedTap = -Infinity;

// Bind one logical tap to pointer/touch input and the later compatibility
// click. In particular, do not let a button tap also activate its parent screen.
export function bindTap(el, fn) {
  const supportsPointer = typeof window !== 'undefined' && typeof window.PointerEvent === 'function';
  let lastActivation = -Infinity;
  let suppressNextClick = false;
  let pointer = null;
  let touch = null;

  const consume = (e) => {
    if (e.cancelable !== false && e.preventDefault) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
  };
  const activate = (e) => {
    lastActivation = Date.now();
    lastSharedTap = lastActivation;
    consume(e);
    fn(e);
  };
  const suppressClick = (e) => {
    suppressNextClick = false;
    consume(e);
  };

  if (supportsPointer) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (e.stopPropagation) e.stopPropagation();
    });
    el.addEventListener('pointerup', (e) => {
      if (!pointer || pointer.id !== e.pointerId) return;
      const start = pointer;
      pointer = null;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 14) {
        suppressNextClick = true;
        return;
      }
      activate(e);
    });
    el.addEventListener('pointercancel', () => {
      pointer = null;
      suppressNextClick = true;
    });
  } else {
    el.addEventListener('touchstart', (e) => {
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      touch = { id: t.identifier, x: t.clientX, y: t.clientY };
      if (e.stopPropagation) e.stopPropagation();
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (!touch) return;
      for (const t of e.changedTouches || []) {
        if (t.identifier === touch.id && Math.hypot(t.clientX - touch.x, t.clientY - touch.y) > 14) {
          touch = null;
          suppressNextClick = true;
        }
      }
    }, { passive: true });
    el.addEventListener('touchend', (e) => {
      if (!touch) return;
      let ended = null;
      for (const t of e.changedTouches || []) {
        if (t.identifier === touch.id) ended = t;
      }
      if (!ended) return;
      const moved = Math.hypot(ended.clientX - touch.x, ended.clientY - touch.y) > 14;
      touch = null;
      if (moved) { suppressNextClick = true; return; }
      activate(e);
    }, { passive: false });
    el.addEventListener('touchcancel', () => {
      touch = null;
      suppressNextClick = true;
    });
  }

  el.addEventListener('click', (e) => {
    // Pointerup/touchend and the synthesized click are one physical action.
    // Mouse-like clicks share timing across parent/child handlers because a
    // screen change can retarget the click. Keyboard clicks retain their own
    // immediate accessibility path.
    const now = Date.now();
    const recent = e.detail === 0
      ? now - lastActivation < 500
      : now - lastSharedTap < 500;
    if (suppressNextClick || recent) {
      suppressClick(e);
      return;
    }
    activate(e);
  });
}

export class UI {
  constructor() {
    this.els = {
      hud: $('hud'), timer: $('timer'),
      hpL: $('hp-l'), hpR: $('hp-r'), ghostL: $('ghost-l'), ghostR: $('ghost-r'),
      meterL: $('meter-l'), meterR: $('meter-r'),
      meterLabelL: $('meter-label-l'), meterLabelR: $('meter-label-r'),
      nameL: $('name-l'), nameR: $('name-r'),
      pipsL: $('pips-l'), pipsR: $('pips-r'),
      comboL: $('combo-l'), comboR: $('combo-r'),
      announce: $('announce'), announceMain: $('announce-main'), announceSub: $('announce-sub'),
      markerL: $('marker-l'), markerR: $('marker-r'),
      controls: $('controls'), joystick: $('joystick'), knob: $('joy-knob'),
      flash: $('flash'),
      screens: {
        loading: $('screen-loading'), title: $('screen-title'), select: $('screen-select'),
        vs: $('screen-vs'), end: $('screen-end'), pause: $('screen-pause'),
      },
      vsL: $('vs-l'), vsR: $('vs-r'),
      endTitle: $('end-title'), endSub: $('end-sub'),
      rotateHint: $('rotate-hint'),
    };
    this.cb = {};
    this._announceT = null;
    this._ghostL = 1; this._ghostR = 1;
    this.selected = null;
    this._v = new THREE.Vector3();
  }

  init(cb) {
    this.cb = cb;
    const tap = (id, fn) => {
      const el = $(id);
      if (el) bindTap(el, fn);
    };

    tap('btn-start', () => cb.onStart());
    tap('screen-title', () => cb.onStart());
    tap('btn-fight', () => { if (this.selected) cb.onFight(this.selected); });
    tap('btn-back-title', () => cb.onMenu());
    tap('screen-vs', () => cb.onSkipVS());
    tap('btn-continue', () => cb.onSkipVS());
    tap('btn-rematch', () => cb.onRematch());
    tap('btn-change', () => cb.onSelectScreen());
    tap('btn-menu', () => cb.onMenu());
    tap('btn-pause', () => cb.onPause());
    tap('btn-resume', () => cb.onResume());
    tap('btn-restart', () => cb.onRestart());
    tap('btn-quit', () => cb.onQuit());
    tap('btn-mute-title', () => cb.onMuteToggle());
    tap('btn-mute-pause', () => cb.onMuteToggle());

    // character cards
    for (const id of Object.keys(CHARACTERS)) {
      const c = CHARACTERS[id];
      const card = $('card-' + id);
      card.style.setProperty('--themecol', '#' + c.colors.top.toString(16).padStart(6, '0'));
      card.innerHTML = `
        <div class="card-icon">${c.icon}</div>
        <div class="card-name">${c.name}</div>
        <div class="card-style">${c.style}</div>
        <div class="card-tag">${c.tagline}</div>
        <div class="card-stats">
          ${this._statBar('POWER', c.stats.power)}
          ${this._statBar('SPEED', c.stats.speed)}
          ${this._statBar('RANGE', c.stats.range)}
        </div>
        <div class="card-special">★ ${c.specialName}<span>${c.specialSub}</span></div>
        <div class="card-desc">${c.desc}</div>
        <div class="card-cta">SELECT</div>`;
      tap('card-' + id, () => {
        this.select(id);
        cb.onSelect(id);
      });
    }

    // rotate hint (portrait phones)
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      const small = Math.min(window.innerWidth, window.innerHeight) < 700;
      this.els.rotateHint.classList.toggle('show', portrait && small && this._hintOn !== false);
    };
    window.addEventListener('resize', checkOrientation);
    this._checkOrientation = checkOrientation;
    this.dismissHint = () => { this._hintOn = false; this.els.rotateHint.classList.remove('show'); };
    checkOrientation();
  }

  _statBar(label, v) {
    let bars = '';
    for (let i = 0; i < 5; i++) bars += `<i class="${i < v ? 'on' : ''}"></i>`;
    return `<div class="stat"><span>${label}</span><b>${bars}</b></div>`;
  }

  select(id) {
    this.selected = id;
    for (const cid of Object.keys(CHARACTERS)) {
      $('card-' + cid).classList.toggle('selected', cid === id);
    }
    $('btn-fight').classList.add('ready');
  }

  show(name) {
    for (const k in this.els.screens) {
      this.els.screens[k].classList.toggle('visible', k === name);
    }
    if (name && name !== 'title' && name !== 'loading') this.dismissHint();
  }

  showControls(on) {
    this.els.controls.classList.toggle('visible', on);
  }

  setMuteIcon(muted) {
    $('btn-mute-title').textContent = muted ? '🔇' : '🔊';
    $('btn-mute-pause').textContent = muted ? '🔇' : '🔊';
  }

  // ------------------------------------------------------------------- HUD
  setNames(l, r) {
    this.els.nameL.textContent = l;
    this.els.nameR.textContent = r;
  }

  setPips(l, r) {
    const render = (el, n) => {
      const items = el.querySelectorAll('i');
      items.forEach((it, i) => it.classList.toggle('won', i < n));
    };
    render(this.els.pipsL, l);
    render(this.els.pipsR, r);
  }

  updateHUD(f1, f2, timeLeft) {
    const h1 = clamp(f1.hp / 100, 0, 1), h2 = clamp(f2.hp / 100, 0, 1);
    this.els.hpL.style.transform = `scaleX(${h1})`;
    this.els.hpR.style.transform = `scaleX(${h2})`;
    this._ghostL = Math.max(h1, this._ghostL - 0.008);
    this._ghostR = Math.max(h2, this._ghostR - 0.008);
    if (this._ghostL < h1) this._ghostL = h1;
    if (this._ghostR < h2) this._ghostR = h2;
    this.els.ghostL.style.transform = `scaleX(${this._ghostL})`;
    this.els.ghostR.style.transform = `scaleX(${this._ghostR})`;
    this.els.meterL.style.transform = `scaleX(${clamp(f1.meter / 100, 0, 1)})`;
    this.els.meterR.style.transform = `scaleX(${clamp(f2.meter / 100, 0, 1)})`;
    this.els.meterL.parentElement.classList.toggle('full', f1.meter >= 60);
    this.els.meterR.parentElement.classList.toggle('full', f2.meter >= 60);
    this.els.timer.textContent = formatTime(timeLeft);
    this.els.timer.classList.toggle('low', timeLeft <= 10);
  }

  resetGhosts() { this._ghostL = 1; this._ghostR = 1; }

  combo(side, n) {
    const el = side === 'l' ? this.els.comboL : this.els.comboR;
    if (n < 2) { el.classList.remove('show'); return; }
    el.textContent = `${n} HITS!`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  // -------------------------------------------------------------- announce
  announce(main, sub = '', cls = '', hold = 900) {
    const a = this.els.announce;
    this.els.announceMain.textContent = main;
    this.els.announceMain.className = cls;
    this.els.announceSub.textContent = sub;
    a.classList.remove('show');
    void a.offsetWidth;
    a.classList.add('show');
    if (this._announceT) clearTimeout(this._announceT);
    if (hold > 0) this._announceT = setTimeout(() => a.classList.remove('show'), hold);
  }

  clearAnnounce() {
    if (this._announceT) clearTimeout(this._announceT);
    this.els.announce.classList.remove('show');
  }

  // --------------------------------------------------------------- markers
  updateMarker(el, worldPos, label, camera) {
    this._v.copy(worldPos);
    this._v.y += 2.15;
    this._v.project(camera);
    if (this._v.z > 1 || this._v.z < -1) { el.style.display = 'none'; return; }
    const x = (this._v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-this._v.y * 0.5 + 0.5) * window.innerHeight;
    el.style.display = 'block';
    el.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  hideMarkers() {
    this.els.markerL.style.display = 'none';
    this.els.markerR.style.display = 'none';
  }

  // ------------------------------------------------------------------- VS
  showVS(p1, p2) {
    const fill = (el, c, align) => {
      el.innerHTML = `
        <div class="vs-name">${c.name}</div>
        <div class="vs-style">${c.style}</div>
        <div class="vs-special">★ ${c.specialName}</div>
        <div class="vs-icon" style="color:#${c.colors.accent.toString(16).padStart(6, '0')}">${c.icon}</div>`;
      el.style.setProperty('--themecol', '#' + c.colors.top.toString(16).padStart(6, '0'));
    };
    fill(this.els.vsL, CHARACTERS[p1], 'left');
    fill(this.els.vsR, CHARACTERS[p2], 'right');
    this.show('vs');
  }

  showEnd(winnerId, p1wins, p2wins) {
    const c = CHARACTERS[winnerId];
    this.els.endTitle.innerHTML = `<span style="color:#${c.colors.accent.toString(16).padStart(6, '0')}">${c.name}</span> WINS`;
    this.els.endSub.textContent = `${c.style} · ${p1wins} — ${p2wins}`;
    this.show('end');
  }
}
