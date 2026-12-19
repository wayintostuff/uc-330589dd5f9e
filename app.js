// Umrah & Madinah companion — UI. Plain ES modules, no dependencies.
// All user text is rendered with textContent (never innerHTML).
import * as C from './js/counter.js';
import { Store, defaultProgress } from './js/store.js';
import { encodeExport, decodeImport, summarise, CATEGORIES, DEFAULT_EXPORT } from './js/codec.js';
import {
  findScreen, findSection, getRef, umrahSteps, itemVisible, screenVisible, arabicFor,
  themeList, personalListIds, expandItems,
} from './js/content.js';
import { t, tc, num, isAr, setLang, setContentAr } from './js/i18n.js';
import { PLACES, listMaps, getMap, prepareImage, addMap, updateMap, deleteMap, deleteAllMaps } from './js/maps-store.js';

// ---------------------------------------------------------------- state
const app = {
  content: null,
  store: null,
  progress: null,
  settings: null,
  duas: null,
  itinerary: null,
  route: 'home',
  busy: false,            // completion in progress / cooldown
  sw: { state: 'checking', detail: '', reg: null, waiting: null, userUpdate: false },
  wake: { sentinel: null, status: 'off' },
  persist: 'unknown',
  pendingImport: null,
  contentAr: null,
  quran: null,            // quran-duas.json (built from Tanzil; never edited by hand)
  quranById: new Map(),
};

// Words for each counter. Read through L() so they follow the language setting.
const LABEL = {
  tawaf: { unit: 'Round', unitLower: 'round', name: 'Tawaf', stepId: 'tawaf-rounds' },
  sai: { unit: 'Lap', unitLower: 'lap', name: "Sa'i", stepId: 'sai-laps' },
  voluntary: { unit: 'Round', unitLower: 'round', name: 'Extra tawaf', stepId: null },
};
function L(kind) {
  const x = LABEL[kind] || LABEL.tawaf;
  return { ...x, unit: t(x.unit), unitLower: t(x.unitLower), name: t(x.name) };
}

// ---------------------------------------------------------------- DOM helpers
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
const ar = (text, cls = 'ar') => h('p', { class: cls, lang: 'ar', dir: 'rtl' }, text);
const en = (text, cls = 'en') => h('p', { class: cls, lang: 'en', dir: 'ltr' }, text);
// Interface text that is already in the current language (from t()).
const trCls = (cls) => cls.split(' ').map((c) => (c === 'en' ? 'tr' : c)).join(' ');
const say = (text, cls = 'en') => (isAr() ? h('p', { class: trCls(cls), lang: 'ar', dir: 'rtl' }, text) : en(text, cls));
// English content text: the Arabic translation when the Arabic view is on and
// one exists, otherwise the English as written.
function cx(english, cls = 'en') {
  const a = tc(english);
  return a ? h('p', { class: trCls(cls), lang: 'ar', dir: 'rtl' }, a) : en(english, cls);
}
const cxs = (english) => tc(english) || english; // same, as a plain string
// A title in the current language (content keeps both).
const titleOf = (o) => (isAr() && o.title_ar ? o.title_ar : o.title_en);
// A list row label: English + Arabic, or Arabic only in the Arabic view.
function rowLabel(titleEn, titleAr, extra = []) {
  if (isAr()) return [h('span', { class: 'row-en row-main-ar', lang: 'ar', dir: 'rtl' }, titleAr || titleEn, ...extra)];
  return [h('span', { class: 'row-en' }, titleEn, ...extra), titleAr ? h('span', { class: 'row-ar', lang: 'ar', dir: 'rtl' }, titleAr) : null];
}
const btn = (label, onclick, cls = 'btn', extra = {}) => h('button', { type: 'button', class: cls, onclick, ...extra }, label);
const $ = (sel) => document.querySelector(sel);

// ---------------------------------------------------------------- persistence
function saveProgress() { return app.store.save('progress', app.progress); }
function saveSettings() { return app.store.save('settings', app.settings); }
function saveDuas() { return app.store.save('duas', app.duas); }
function saveItinerary() { return app.itinerary ? app.store.save('itinerary', app.itinerary) : app.store.remove('itinerary'); }

function showSaveError(ns, e) {
  const bar = $('#save-warning');
  bar.hidden = false;
  bar.textContent = t('Not saved: your last change ({ns}) could not be stored on this phone ({err}). Do not rely on the counter until this warning disappears.', { ns, err: e && e.message ? e.message : 'storage error' });
}
function clearSaveError() { const bar = $('#save-warning'); if (bar && !app.store.saveFailed) bar.hidden = true; }

// ---------------------------------------------------------------- settings application
function applySettings() {
  const root = document.documentElement;
  root.style.setProperty('--ar-scale', String(app.settings.arabicScale));
  if (app.settings.theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', app.settings.theme);
  setLang(app.settings.lang);
  root.lang = isAr() ? 'ar' : 'en';
  root.dir = isAr() ? 'rtl' : 'ltr';
  document.title = t('Umrah & Madinah companion');
  const back = $('#back-btn'); if (back) { back.textContent = isAr() ? `${t('Back')} ›` : `‹ ${t('Back')}`; back.setAttribute('aria-label', t('Back')); }
  const home = $('#home-link'); if (home) { home.textContent = t('Home'); home.setAttribute('aria-label', t('Home')); }
  const ub = $('#update-banner-text'); if (ub) ub.textContent = t('Update available.');
  const ubb = $('#update-banner-btn'); if (ubb) ubb.textContent = t('Details');
}

function setLanguage(v) {
  app.settings.lang = v === 'ar' ? 'ar' : 'en';
  applySettings();
  saveSettings();
  refresh();
}
function langSwitch(id) {
  const cur = isAr() ? 'ar' : 'en';
  return h('div', { class: 'segmented lang-switch', role: 'group', 'aria-label': 'Language / اللغة', id },
    ...[['en', 'English', 'en', 'ltr'], ['ar', 'العربية', 'ar', 'rtl']].map(([v, l, lang, dir]) =>
      btn(l, () => setLanguage(v), `btn seg${cur === v ? ' on' : ''}`, { 'aria-pressed': String(cur === v), lang, dir, id: `${id}-${v}` })));
}

// ---------------------------------------------------------------- routing
function parentRoute(route) {
  const [kind, id] = route.split('/');
  if (kind === 'screen') {
    for (const s of app.content.sections) if (s.screens.some((x) => x.id === id)) return `section/${s.id}`;
    if (app.content.daily.screens.some((x) => x.id === id)) return 'section/daily';
    if (id === app.content.farewell_tawaf?.id) return 'extra';
    return 'home';
  }
  if (kind === 'step') return 'section/umrah';
  if (kind === 'map') return 'maps';
  if (kind === 'counter') return id === 'voluntary' ? 'extra' : 'section/umrah';
  if (kind === 'qdua') return app.qduasBy === 'who' ? 'qduas/who' : 'qduas';
  return 'home';
}

function go(route, { replace = false } = {}) {
  const hash = `#/${route}`;
  if (replace) history.replaceState(null, '', hash);
  else if (location.hash !== hash) { location.hash = hash; return; } // hashchange renders
  render();
}

function routeFromHash() {
  const r = decodeURIComponent((location.hash || '').replace(/^#\/?/, ''));
  return r || null;
}

function isValidRoute(r) {
  if (!r) return false;
  const [kind, id] = r.split('/');
  if (['home', 'journey', 'duas', 'settings', 'extra', 'maps'].includes(kind)) return !id;
  if (kind === 'map') return /^m[a-z0-9]{4,40}$/.test(id || '');
  if (kind === 'section') return !!findSection(app.content, id);
  if (kind === 'screen' || kind === 'step') return !!findScreen(app.content, id);
  if (kind === 'counter') return ['tawaf', 'sai', 'voluntary'].includes(id);
  if (kind === 'qduas') return !id || id === 'who';
  if (kind === 'qdua') return app.quranById.has(id);
  return false;
}

// ---------------------------------------------------------------- rendering: shell
function render() {
  let r = routeFromHash();
  if (!isValidRoute(r)) r = 'home';
  app.route = r;
  if (app.progress.view.route !== r) { app.progress.view.route = r; saveProgress(); }

  const main = $('#main');
  releasePictures();
  main.replaceChildren();
  const [kind, id] = r.split('/');
  const back = $('#back-btn');
  back.hidden = kind === 'home';
  let title = t('Umrah & Madinah');
  let view;
  switch (kind) {
    case 'home': view = viewHome(); break;
    case 'journey': view = viewJourney(); title = t('My journey'); break;
    case 'section': view = viewSection(id); title = titleOf(findSection(app.content, id)); break;
    case 'screen': view = viewScreen(id); title = titleOf(findScreen(app.content, id)); break;
    case 'step': view = viewStep(id); title = t('Perform Umrah'); break;
    case 'counter': view = viewCounter(id); title = L(id).name; break;
    case 'extra': view = viewExtra(); title = t('Extra tawaf'); break;
    case 'duas': view = viewDuas(); title = t('My duas'); break;
    case 'qduas': view = viewQuranDuas(id); title = t('Duas from the Quran'); break;
    case 'qdua': view = viewQuranDua(id); title = t('Duas from the Quran'); break;
    case 'settings': view = viewSettings(); title = t('Settings'); break;
    case 'maps': view = viewMaps(); title = t('Maps & gates'); break;
    case 'map': view = viewMapPicture(id); title = t('My maps'); break;
    default: view = viewHome();
  }
  $('#title').textContent = title;
  main.append(view);
  document.body.dataset.route = kind;
  if (!render.keepScroll) window.scrollTo(0, 0);
  render.keepScroll = false;
}
// Re-render the current route without scrolling (used after in-place actions).
function refresh() { render.keepScroll = true; render(); }

// note is English content text (translated in the Arabic view when available).
function header(titleEn, titleAr, note) {
  if (isAr()) {
    return h('header', { class: 'page-head' },
      h('h1', { class: 'h-ar h-main-ar', lang: 'ar', dir: 'rtl' }, titleAr || titleEn),
      note ? cx(note, 'page-note') : null);
  }
  return h('header', { class: 'page-head' },
    h('h1', { class: 'h-en' }, titleEn),
    titleAr ? ar(titleAr, 'h-ar') : null,
    note ? en(note, 'page-note') : null);
}

// ---------------------------------------------------------------- items
function typeChip(type) {
  const label = app.content.type_labels[type] || type;
  return h('span', { class: `chip chip-${type}` }, cxs(label));
}

const NARRATED = new Set(['quran', 'hadith', 'athar']);

function renderItem(item, ctx = {}) {
  const g = app.settings.gender;
  if (!itemVisible(item, g)) return null;
  if (item.t === 'personal' && item.prompt) return renderPersonalPrompt(item, ctx);
  const text = item.ar ? arabicFor(item, g) : null;
  const chips = h('div', { class: 'chips' }, typeChip(item.t),
    item.repeat ? h('span', { class: 'chip chip-repeat', dir: 'auto' }, cxs(item.repeat)) : null,
    item.excerpt ? h('span', { class: 'chip' }, t('Excerpt')) : null,
    item.verify_quran ? h('span', { class: 'chip chip-verify' }, t('Quran wording: verify')) : null);
  // Female English meaning, only if the content supplies one (never invented).
  const enText = g === 'f' && item.gender_alt && typeof item.gender_alt.en_f === 'string' ? item.gender_alt.en_f : item.en;
  const art = h('article', { class: `item t-${item.t}` }, chips);
  const refP = (r) => h('p', { class: 'ref', dir: isAr() ? 'rtl' : 'ltr' }, cxs(r));
  if (text) {
    art.append(ar(text));
    if (item.evening_ar) art.append(h('p', { class: 'sub' }, t('Evening')), ar(item.evening_ar));
    const more = [];
    // The Arabic view shows the Arabic wording itself, so the English meaning is left out.
    if (enText && !isAr()) more.push(en(enText));
    if (item.note) more.push(cx(item.note, 'note'));
    if (item.ref) more.push(refP(item.ref));
    if (more.length) art.append(h('details', { class: 'more' }, h('summary', null, isAr() ? t('Reference') : t('Meaning and reference')), ...more));
  } else {
    if (enText) {
      const tr = tc(enText);
      // A Quran/hadith/athar item that has no Arabic wording in the content is
      // shown in Arabic only as a translated meaning, and says so.
      if (tr && NARRATED.has(item.t)) chips.append(h('span', { class: 'chip chip-meaning' }, t('Meaning, not the original wording')));
      art.append(cx(enText, 'en lead'));
    }
    if (item.note) art.append(cx(item.note, 'note'));
    if (item.ref) art.append(h('details', { class: 'more' }, h('summary', null, t('Reference')), refP(item.ref)));
  }
  return art;
}

// Included items (t: 'include') are shown in full where they stand. Every
// other item keeps its own index, so notes typed on a screen keep their key.
function renderItems(items, ctx) {
  const out = [];
  (items || []).forEach((it, i) => {
    if (it && it.t === 'include') {
      for (const x of expandItems(app.content, [it])) { const el = renderItem(x, { ...ctx, index: `inc-${it.screen}` }); if (el) out.push(el); }
      return;
    }
    const el = renderItem(it, { ...ctx, index: i });
    if (el) out.push(el);
  });
  return out;
}

// Personal prompt with N free-text fields (stored with personal duas, on this phone only).
function renderPersonalPrompt(item, ctx) {
  const key = `${ctx.screenId || 'screen'}-${ctx.index ?? 0}`;
  const values = app.duas.notes[key] || [];
  const fields = [];
  for (let i = 0; i < item.fields; i++) {
    const id = `note-${key}-${i}`;
    fields.push(h('label', { class: 'field', for: id },
      h('span', { class: 'field-label' }, `${num(i + 1)}.`),
      h('input', {
        id, type: 'text', dir: 'auto', autocomplete: 'off', value: values[i] || '', maxlength: 2000,
        'aria-label': `${cxs(item.prompt)} ${i + 1}`,
        oninput: (e) => {
          const arr = (app.duas.notes[key] || []).slice();
          while (arr.length < item.fields) arr.push('');
          arr[i] = e.target.value;
          app.duas.notes[key] = arr;
          saveDuas();
        },
      })));
  }
  return h('article', { class: 'item t-personal' },
    h('div', { class: 'chips' }, typeChip('personal'), h('span', { class: 'chip' }, t('Only on this phone'))),
    h('h3', { class: 'prompt', dir: 'auto' }, cxs(item.prompt)),
    item.suggest_ar ? h('div', { class: 'suggest' }, h('span', { class: 'sub' }, t('Suggestions:')),
      ...item.suggest_ar.map((s) => h('span', { class: 'chip chip-ar', lang: 'ar', dir: 'rtl' }, s))) : null,
    ...fields);
}

// ---------------------------------------------------------------- home
function nextUmrahStep() {
  const steps = umrahSteps(app.content);
  return steps.find((s) => !app.progress.umrah.stepsDone[s.id]) || null;
}
function routeForStep(step) {
  if (step.themes === 'tawaf') return 'counter/tawaf';
  if (step.themes === 'sai') return 'counter/sai';
  return `step/${step.id}`;
}
function counterSummary(c, kind) {
  const W = L(kind);
  if (c.completed >= 7) return t('All 7 {units} completed', { units: t(`${LABEL[kind].unitLower}s`) });
  const a = C.activeCircuit(c);
  return t('{Unit} {n} of 7 · {done} completed', { Unit: W.unit, n: a, done: c.completed }) + (c.paused ? t(' · paused') : '');
}

function viewHome() {
  const u = app.progress.umrah;
  const wrap = h('div', { class: 'home' });
  wrap.append(langSwitch('home-lang'));
  wrap.append(h('header', { class: 'home-head' },
    ar('لَبَّيْكَ اللَّهُمَّ عُمْرَةً', 'h-ar hero-ar'),
    h('h1', { class: 'h-en', dir: 'auto' }, t('Umrah & Madinah companion')),
    cx(app.content.trip, 'page-note')));

  // Next step card
  if (u.status === 'active') {
    const step = nextUmrahStep();
    if (step) {
      let detail = t('Step {n} of 11 · {title}', { n: step.step, title: titleOf(step) });
      if (step.themes) detail += ` · ${counterSummary(u[step.themes], step.themes)}`;
      wrap.append(h('section', { class: 'next-card', 'aria-label': t('Resume Umrah') },
        h('p', { class: 'next-kicker' }, t('Umrah in progress')),
        h('p', { class: 'next-detail' }, detail),
        btn(step.themes ? t('Resume Umrah') : t('Next step'), () => go(routeForStep(step)), 'btn btn-primary btn-big', { id: 'resume-umrah' })));
    } else {
      wrap.append(h('section', { class: 'next-card' }, h('p', { class: 'next-detail' }, t('All Umrah steps are marked done.')),
        btn(t('Review steps'), () => go('section/umrah'), 'btn')));
    }
  }
  if (C.inProgress(app.progress.voluntary) && app.progress.voluntary.completed < 7) {
    wrap.append(h('section', { class: 'next-card alt' },
      h('p', { class: 'next-kicker' }, t('Extra tawaf in progress')),
      h('p', { class: 'next-detail' }, counterSummary(app.progress.voluntary, 'voluntary')),
      btn(t('Resume extra tawaf'), () => go('counter/voluntary'), 'btn btn-primary')));
  }

  const tiles = [
    ['journey', 'My journey', 'رحلتي'],
    ['section/travel', 'Travel', 'السفر'],
    ['section/madinah', 'Madinah', 'المدينة'],
    ['section/umrah', 'Perform Umrah', 'العمرة'],
    ['extra', 'Extra tawaf', 'طواف التطوع'],
    ['section/daily', 'Daily adhkar', 'الأذكار'],
    ['qduas', 'Duas from the Quran', 'أدعية من القرآن'],
    ['maps', 'Maps & gates', 'الخرائط والأبواب'],
    ['duas', 'My duas', 'أدعيتي'],
    ['settings', 'Settings', 'الإعدادات'],
  ];
  // The tiles keep the same places in both languages (left-to-right grid), so
  // "bottom left" is the same tile on an English phone and an Arabic phone.
  wrap.append(h('nav', { class: 'tiles', dir: 'ltr', 'aria-label': t('Main navigation') },
    ...tiles.map(([r, te, ta]) => h('a', { class: 'tile', href: `#/${r}` },
      isAr() ? h('span', { class: 'tile-en tile-main-ar', lang: 'ar', dir: 'rtl' }, ta)
        : [h('span', { class: 'tile-en' }, te), h('span', { class: 'tile-ar', lang: 'ar', dir: 'rtl' }, ta)]))));
  wrap.append(statusLine());
  return wrap;
}

function statusLine() {
  return h('p', { class: 'status-line' },
    h('span', { class: `pill sw-${app.sw.state}`, id: 'sw-pill' }, swLabel()),
    ' ',
    h('span', { class: 'muted' }, t('Content {v} · religious review in progress', { v: app.content.version })),
    isAr() ? h('span', { class: 'muted block' }, t('The Arabic translation of the guidance is a draft under review.')) : null);
}
function swLabel() {
  const k = {
    checking: 'Checking offline status…',
    preparing: 'Preparing offline content…',
    ready: 'Offline ready',
    failed: 'Offline preparation failed',
    update: 'Update available',
    unsupported: 'Offline mode not supported in this browser',
  }[app.sw.state];
  return k ? t(k) : app.sw.state;
}

// ---------------------------------------------------------------- sections & screens
function viewSection(id) {
  if (id === 'umrah') return viewUmrahSection();
  const sec = findSection(app.content, id);
  const g = app.settings.gender;
  return h('div', null, header(sec.title_en, sec.title_ar, sec.note),
    h('ul', { class: 'list' }, ...sec.screens.filter((s) => screenVisible(s, g)).map((s) =>
      h('li', null, h('a', { class: 'row', href: `#/screen/${s.id}` }, ...rowLabel(s.title_en, s.title_ar))))));
}

function viewScreen(id) {
  const sc = findScreen(app.content, id);
  if (!screenVisible(sc, app.settings.gender)) {
    return h('div', null, header(sc.title_en, sc.title_ar), say(t('This screen is for the other gender setting. Change it in Settings to view it.')));
  }
  if (sc.themes) return viewThemesReference(sc);
  const place = Object.keys(GATE_SCREENS).find((p) => GATE_SCREENS[p] === sc.id);
  return h('div', null, header(sc.title_en, sc.title_ar, sc.note), ...renderItems(sc.items, { screenId: sc.id }),
    place ? [h('h2', { class: 'h2' }, t('My maps')), myMapsBlock(place)] : null);
}

// Read-only theme browser for reference (never touches counters).
function viewThemesReference(sc) {
  const kind = sc.themes;
  return h('div', null, header(sc.title_en, sc.title_ar, app.content.themes_note),
    say(t('Reference only. Counting happens in Perform Umrah.'), 'page-note'),
    ...themeList(app.content, kind).map((th) => h('details', { class: 'theme-ref' },
      h('summary', null, `${L(kind).unit} ${num(th.n)}${th.dir ? ` · ${cxs(th.dir)}` : ''} · ${titleOf(th)}`),
      renderTheme(th, kind))));
}

// ---------------------------------------------------------------- Umrah
function markUmrahActive() {
  if (app.progress.umrah.status === 'not_started') app.progress.umrah.status = 'active';
}

function viewUmrahSection() {
  const sec = findSection(app.content, 'umrah');
  const u = app.progress.umrah;
  const steps = umrahSteps(app.content);
  const next = nextUmrahStep();
  const g = app.settings.gender;
  const wrap = h('div', null, header(sec.title_en, sec.title_ar, sec.note));
  if (u.status === 'not_started') {
    wrap.append(btn(t('Start the Umrah guide at step 1'), () => { markUmrahActive(); u.currentStep = steps[0].id; saveProgress(); go(routeForStep(steps[0])); }, 'btn btn-primary btn-big', { id: 'start-umrah' }),
      say(t('Starting the guide does not mark any step done. You mark each step yourself.'), 'page-note'));
  } else if (next) {
    wrap.append(btn(t('Resume: step {n} · {title}', { n: next.step, title: titleOf(next) }), () => go(routeForStep(next)), 'btn btn-primary btn-big', { id: 'resume-umrah' }));
  } else {
    wrap.append(h('p', { class: 'done-banner' }, t('All steps marked done.')));
  }
  wrap.append(h('ol', { class: 'list steps' }, ...steps.map((s) => {
    const done = !!u.stepsDone[s.id];
    const isNext = next && next.id === s.id && u.status !== 'not_started';
    const extra = s.themes ? ` · ${num(u[s.themes].completed)}/${num(7)}` : '';
    const flags = [done ? h('span', { class: 'sr-only' }, t(' (done)')) : null, isNext ? h('span', { class: 'badge' }, t('Next')) : null];
    const [first, second] = rowLabel(`${s.title_en}${extra}`, `${s.title_ar}${extra}`, flags);
    return h('li', null, h('a', { class: `row step${done ? ' done' : ''}${isNext ? ' next' : ''}`, href: `#/${routeForStep(s)}` },
      h('span', { class: 'step-no', 'aria-hidden': 'true' }, done ? '✓' : num(s.step)), first, second));
  })));
  const others = sec.screens.filter((s) => !Number.isInteger(s.step) && screenVisible(s, g));
  if (others.length) {
    wrap.append(h('h2', { class: 'h2' }, t('Also')), h('ul', { class: 'list' }, ...others.map((s) =>
      h('li', null, h('a', { class: 'row', href: `#/screen/${s.id}` }, ...rowLabel(s.title_en, s.title_ar))))));
  }
  wrap.append(excludedBlock());
  return wrap;
}

function excludedBlock() {
  return h('details', { class: 'more excluded-block' }, h('summary', null, t('Not included, and why')),
    h('ul', { class: 'plain' }, ...(app.content.excluded || []).map((x) => h('li', { dir: 'auto' }, cxs(x)))));
}

function viewStep(id) {
  const steps = umrahSteps(app.content);
  const s = steps.find((x) => x.id === id);
  if (!s) return viewScreen(id);
  if (s.themes) { setTimeout(() => go(routeForStep(s), { replace: true })); return h('div'); }
  const u = app.progress.umrah;
  const idx = steps.indexOf(s);
  const done = u.stepsDone[s.id];
  const prev = steps[idx - 1];
  const nxt = steps[idx + 1];
  const isLast = !nxt;
  const wrap = h('div', null,
    h('p', { class: 'kicker' }, t('Step {n} of {total}', { n: s.step, total: steps.length })),
    header(s.title_en, s.title_ar, s.note),
    ...renderItems(s.items, { screenId: s.id }));
  const ctl = h('section', { class: 'step-ctl', 'aria-label': t('Step progress') });
  if (done) {
    ctl.append(h('p', { class: 'done-banner' }, t('✓ Step {n} marked done', { n: s.step })));
    if (nxt) ctl.append(btn(t('Next: step {n} · {title}', { n: nxt.step, title: titleOf(nxt) }), () => go(routeForStep(nxt)), 'btn btn-primary btn-big'));
    ctl.append(btn(t('Mark as not done'), async () => {
      if (!(await confirmDialog({ title: t('Mark as not done?'), body: t('Step {n} will be shown as not done. Nothing else changes.', { n: s.step }), ok: t('Mark not done') }))) return;
      delete u.stepsDone[s.id];
      if (u.status === 'complete') { u.status = 'active'; u.completedAt = null; }
      saveProgress(); refresh();
    }, 'btn btn-quiet'));
  } else {
    ctl.append(btn(isLast ? t('Mark hair done · Umrah complete') : t('Mark step {n} done', { n: s.step }), async () => {
      if (isLast && !(await confirmDialog({ title: t('Mark Umrah complete?'), body: t('Mark the final step done only after the hair has been shaved or shortened.'), ok: t('Yes, mark complete') }))) return;
      markUmrahActive();
      u.stepsDone[s.id] = new Date().toISOString();
      u.currentStep = nxt ? nxt.id : s.id;
      if (isLast) { u.status = 'complete'; u.completedAt = new Date().toISOString(); }
      saveProgress(); refresh();
    }, 'btn btn-primary btn-big', { id: 'mark-step' }));
    if (nxt) ctl.append(btn(t('Look ahead: step {n} (does not mark this step)', { n: nxt.step }), () => go(routeForStep(nxt)), 'btn btn-quiet'));
  }
  if (prev) ctl.append(btn(t('Back: step {n}', { n: prev.step }), () => go(routeForStep(prev)), 'btn btn-quiet'));
  wrap.append(ctl);
  return wrap;
}

// ---------------------------------------------------------------- counters
function counterOf(kind) { return kind === 'voluntary' ? app.progress.voluntary : app.progress.umrah[kind]; }
function setCounter(kind, c) {
  if (kind === 'voluntary') app.progress.voluntary = c;
  else { app.progress.umrah[kind] = c; markUmrahActive(); }
}
function themeKindFor(kind) {
  if (kind !== 'voluntary') return kind;
  const v = app.progress.view.volThemes;
  return ['tawaf', 'sai', 'none'].includes(v) ? v : 'tawaf';
}

// Has the user confirmed a later stage than this counter?
function laterStageConfirmed(kind) {
  if (kind === 'voluntary') return false;
  const steps = umrahSteps(app.content);
  const i = steps.findIndex((s) => s.id === LABEL[kind].stepId);
  return steps.slice(i).some((s) => app.progress.umrah.stepsDone[s.id]);
}

function viewCounter(kind) {
  const c = counterOf(kind);
  const W = L(kind);
  const active = C.activeCircuit(c);
  const blocked = C.completeBlockedReason(c);
  const tk = themeKindFor(kind);
  const themes = tk === 'none' ? [] : themeList(app.content, tk);
  const viewedTheme = themes.find((th) => th.n === c.viewed) || null;
  const g = app.settings.gender;
  const isTawaf = kind !== 'sai';
  const steps = umrahSteps(app.content);
  const step = steps.find((s) => s.id === W.stepId);
  const unitsDone = t(`${LABEL[kind].unitLower}s`);

  const wrap = h('div', { class: `counter counter-${kind}` });

  // --- header: active circuit (not the viewed theme)
  const headText = active ? t('{name} · {Unit} {n} of 7', { name: W.name, Unit: W.unit, n: active }) : t('{name} · all 7 {units} completed', { name: W.name, units: unitsDone });
  const dirRaw = kind === 'sai' && active ? themeList(app.content, 'sai').find((th) => th.n === active)?.dir : null;
  wrap.append(h('section', { class: `counter-head${c.paused ? ' is-paused' : ''}`, 'aria-live': 'polite' },
    step ? h('p', { class: 'kicker' }, t('Step {n} of 11', { n: step.step })) : (kind === 'voluntary' ? h('p', { class: 'kicker' }, t('Extra tawaf #{n} · separate from your Umrah', { n: c.round })) : null),
    h('h1', { class: 'active-circuit', id: 'active-circuit', dataset: { active: active ?? 'done', completed: c.completed } }, headText),
    dirRaw ? h('p', { class: 'direction', id: 'direction' }, cxs(dirRaw)) : null,
    h('p', { class: 'counter-sub', id: 'completed-count' }, t('Completed: {done} of 7', { done: c.completed }) + (c.paused ? t(' · PAUSED') : '')),
    dots(c, kind)));

  // --- previewing banner, directly under the header so it is always seen
  if (themes.length && active && c.viewed !== active) {
    wrap.append(h('section', { class: 'preview-banner', id: 'preview-banner', role: 'status' },
      say(t('Previewing {unit} {v}. Counter unchanged: {done} completed, active {unit} {n}.', { unit: W.unitLower, v: c.viewed, done: c.completed, n: active }), 'en'),
      btn(t('Return to active {unit} {n}', { unit: W.unitLower, n: active }), () => { setCounter(kind, C.returnToActive(counterOf(kind))); saveProgress(); refresh(); }, 'btn btn-primary btn-big', { id: 'return-active' })));
  }

  // --- paused panel
  if (c.paused) {
    const pauseItem = getRef(app.content, isTawaf ? 'tawafPause' : 'saiPause');
    wrap.append(h('section', { class: 'pause-panel', id: 'pause-panel', role: 'status' },
      h('h2', { class: 'h2' }, t('Paused for salah')),
      say(t('{Unit} {n} is not counted. Completed stays at {done}.', { Unit: W.unit, n: active, done: c.completed }), 'en lead'),
      pauseItem ? renderItem(pauseItem) : null));
  }

  // --- completion panel
  if (c.completed >= 7) {
    const panel = h('section', { class: 'complete-panel', id: 'complete-panel' },
      h('h2', { class: 'h2' }, t('All 7 {units} completed', { units: unitsDone })));
    if (kind === 'voluntary') {
      // The two rak'ahs after tawaf, shown here in full (no need to go elsewhere).
      panel.append(say(t('Pray two rak\'ahs when done:'), 'en'),
        h('div', { class: 'reminders', id: 'rakah-after-tawaf' }, renderItem(getRef(app.content, 'maqamVerse')), renderItem(getRef(app.content, 'maqamRakahs'))),
        btn(t('Start new voluntary tawaf'), async () => {
          if (!(await confirmDialog({ title: t('Start a new extra tawaf?'), body: t('The counter starts again at 0. Your Umrah record is not affected.'), ok: t('Start new') }))) return;
          app.progress.voluntary = C.startNewVoluntary(app.progress.voluntary);
          saveProgress(); refresh();
        }, 'btn btn-primary btn-big', { id: 'new-voluntary' }),
        btn(t('Back to Extra tawaf'), () => go('extra'), 'btn'));
    } else {
      const nextStep = steps[steps.indexOf(step) + 1];
      const confirmed = !!app.progress.umrah.stepsDone[step.id];
      panel.append(say(kind === 'tawaf'
        ? t('Tawaf counted. Your Umrah is not finished yet: the next steps are the two rak\'ahs, Zamzam and sa\'i.')
        : t('Sa\'i counted. Your Umrah is not finished yet: the last step is the hair.'), 'en'));
      panel.append(btn(t(confirmed ? 'Go to step {n} · {title}' : 'Continue to step {n} · {title}', { n: nextStep.step, title: titleOf(nextStep) }), () => {
        if (!confirmed) {
          app.progress.umrah.stepsDone[step.id] = new Date().toISOString();
          app.progress.umrah.currentStep = nextStep.id;
          saveProgress();
        }
        go(routeForStep(nextStep));
      }, 'btn btn-primary btn-big', { id: 'continue-btn' }));
    }
    wrap.append(panel);
  }

  // --- themes note
  wrap.append(cx(app.content.themes_note, 'themes-note'));

  // --- voluntary theme choice
  if (kind === 'voluntary') {
    wrap.append(h('div', { class: 'segmented', role: 'group', 'aria-label': t('Themes to show') },
      ...[['tawaf', 'Tawaf themes'], ['sai', "Sa'i themes"], ['none', 'None']].map(([v, l]) =>
        btn(t(l), () => { app.progress.view.volThemes = v; saveProgress(); refresh(); }, `btn seg${tk === v ? ' on' : ''}`, { 'aria-pressed': String(tk === v) }))));
  }

  // --- sunnah reminders for men (Umrah tawaf / sa'i only)
  if (kind === 'tawaf' && g === 'm' && active) {
    wrap.append(h('div', { class: 'reminders' }, renderItem(getRef(app.content, 'tawafIdtiba')),
      active <= 3 ? renderItem(getRef(app.content, 'tawafRamal')) : null));
  }
  if (kind === 'sai' && g === 'm' && active) wrap.append(h('div', { class: 'reminders' }, renderItem(getRef(app.content, 'saiGreenLights'))));

  // --- lower count guidance (tawaf only; not applied to sa'i)
  if (isTawaf) {
    wrap.append(h('details', { class: 'more doubt' }, h('summary', null, t('Unsure of the count?')),
      renderItem(getRef(app.content, 'tawafLowerCount')),
      say(t('The app never changes the count by itself. If you decide on a lower number, use “Undo last completed” below.'), 'note')));
  }

  // --- theme pager + previewing banner
  if (themes.length) {
    // ‹ › are mirrored by the browser in right-to-left text, so the same
    // characters point the right way in both languages.
    const [prevGlyph, nextGlyph] = ['‹', '›'];
    wrap.append(h('nav', { class: 'pager', 'aria-label': t('{Unit} themes', { Unit: W.unit }) },
      btn(prevGlyph, () => view(c.viewed - 1), 'btn pager-arrow', { 'aria-label': t('Previous {unit} theme', { unit: W.unitLower }), disabled: c.viewed <= 1 }),
      h('span', { class: 'pager-label', id: 'viewed-label' }, t('{Unit} {n} theme', { Unit: W.unit, n: c.viewed })),
      btn(nextGlyph, () => view(c.viewed + 1), 'btn pager-arrow', { 'aria-label': t('Next {unit} theme', { unit: W.unitLower }), disabled: c.viewed >= 7 })));
    if (viewedTheme) wrap.append(h('section', { class: 'theme', id: 'theme', dataset: { n: viewedTheme.n } }, renderTheme(viewedTheme, tk)));
  }

  // --- sticky footer: reminder + completion controls
  wrap.append(counterFooter(kind, c, active, blocked));
  return wrap;

  function view(n) { setCounter(kind, C.viewTheme(counterOf(kind), n)); saveProgress(); refresh(); }
}

function dots(c, kind) {
  const W = L(kind);
  const active = C.activeCircuit(c);
  return h('ol', { class: 'dots', 'aria-label': t('{Unit} progress', { Unit: W.unit }) }, ...[1, 2, 3, 4, 5, 6, 7].map((n) => {
    const state = n <= c.completed ? 'done' : n === active ? 'active' : 'todo';
    const viewed = n === c.viewed;
    const stateWord = t(state === 'done' ? 'completed' : state === 'active' ? 'active' : 'not yet');
    return h('li', null, btn(n <= c.completed ? '✓' : num(n), () => {
      setCounter(kind, C.viewTheme(counterOf(kind), n)); saveProgress(); refresh();
    }, `dot ${state}${viewed ? ' viewed' : ''}`, { 'aria-label': t('View {unit} {n} theme ({state})', { unit: W.unitLower, n, state: stateWord }), 'aria-current': viewed ? 'true' : null }));
  }));
}

function counterFooter(kind, c, active, blocked) {
  const W = L(kind);
  const isTawaf = kind !== 'sai';
  const reminder = getRef(app.content, isTawaf ? 'tawafFooter' : 'saiFooter');
  const foot = h('footer', { class: 'counter-foot', id: 'counter-foot' });
  if (reminder) {
    foot.append(h('details', { class: 'reminder' },
      h('summary', null, h('span', { class: 'rem-label' }, isTawaf ? t('Yemeni Corner → Black Stone') : t('On Safa and on Marwa')),
        h('span', { class: 'rem-ar', lang: 'ar', dir: 'rtl' }, arabicFor(reminder, app.settings.gender))),
      h('div', { class: 'rem-body' }, renderItem(reminder))));
  }
  const reasonText = {
    paused: t('Paused for salah. Resume to continue counting.'),
    previewing: t('Viewing another {unit}. Return to {unit} {n} to count it.', { unit: W.unitLower, n: active }),
    'all-done': t('All 7 {units} are complete.', { units: t(`${LABEL[kind].unitLower}s`) }),
  }[blocked];
  if (blocked === 'previewing') {
    foot.append(btn(t('Return to active {unit} {n}', { unit: W.unitLower, n: active }), () => { setCounter(kind, C.returnToActive(counterOf(kind))); saveProgress(); refresh(); }, 'btn btn-primary btn-big', { id: 'return-active-foot' }));
  }
  if (c.paused) {
    foot.append(btn(t('Resume {unit} {n}', { unit: W.unitLower, n: active }), () => { setCounter(kind, C.resume(counterOf(kind))); saveProgress(); refresh(); }, 'btn btn-primary btn-big', { id: 'resume-btn' }));
  }
  const saiDir = kind === 'sai' && active ? themeList(app.content, 'sai').find((th) => th.n === active)?.dir : null;
  const completeLabel = active
    ? t('Complete {unit} {n}', { unit: W.unitLower, n: active }) + (kind === 'sai' ? ` (${saiDir ? cxs(saiDir) : ''})` : '')
    : t('All 7 {units} completed', { units: t(`${LABEL[kind].unitLower}s`) });
  foot.append(h('button', {
    type: 'button', id: 'complete-btn', class: 'btn btn-complete btn-big',
    disabled: blocked !== null || app.busy, dataset: { circuit: active ?? '' },
    'aria-describedby': reasonText ? 'complete-reason' : null,
    onclick: (e) => onComplete(kind, e),
  }, app.busy ? t('Saved ✓') : completeLabel));
  if (reasonText) foot.append(h('p', { class: 'reason', id: 'complete-reason' }, reasonText));
  foot.append(h('div', { class: 'foot-row' },
    !c.paused && c.completed < 7 ? btn(t('Pause for salah'), () => { setCounter(kind, C.pause(counterOf(kind))); saveProgress(); refresh(); }, 'btn', { id: 'pause-btn' }) : null,
    btn(t('Undo last completed'), () => onUndo(kind), 'btn', { id: 'undo-btn', disabled: c.completed === 0 })));
  return foot;
}

function onComplete(kind, e) {
  if (app.busy) return;
  const n = Number(e.currentTarget.dataset.circuit);
  const c = counterOf(kind);
  if (!C.canComplete(c, n)) { refresh(); return; } // stale UI: just redraw
  app.busy = true;
  const next = C.completeCircuit(c, n);
  setCounter(kind, next);
  saveProgress();
  refresh();
  // Cooldown: the button shows "Saved ✓" and ignores taps so a double tap
  // cannot complete the next circuit too.
  setTimeout(() => { app.busy = false; if (app.route === `counter/${kind}`) refresh(); }, 900);
}

async function onUndo(kind) {
  const c = counterOf(kind);
  if (c.completed === 0) return;
  const W = L(kind);
  if (laterStageConfirmed(kind)) {
    const ok = await confirmDialog({
      title: t('Correct an earlier stage?'),
      body: t('You already continued past {name}. Undo will lower the {name} count from {a} to {b} and show this step as not done. Your other steps and counters stay as they are.', { name: W.name, a: c.completed, b: c.completed - 1 }),
      ok: t('Undo anyway'),
    });
    if (!ok) return;
    delete app.progress.umrah.stepsDone[LABEL[kind].stepId];
    if (app.progress.umrah.status === 'complete') { app.progress.umrah.status = 'active'; app.progress.umrah.completedAt = null; }
  }
  setCounter(kind, C.undoLast(counterOf(kind)));
  saveProgress();
  refresh();
}

function renderTheme(th, kind) {
  const W = L(kind);
  const frag = h('div', { class: 'theme-body' },
    h('p', { class: 'theme-kicker' }, t('{Unit} {n} theme', { Unit: W.unit, n: th.n }) + (th.dir ? ` · ${cxs(th.dir)}` : '')),
    ar(th.title_ar, 'theme-ar'),
    isAr() ? null : en(th.title_en, 'theme-en'),
    th.note ? cx(th.note, 'note') : null,
    h('h3', { class: 'h3' }, t('Core duas')),
    ...renderItems(th.core, {}));
  if (th.prompts_ar && th.prompts_ar.length) {
    frag.append(h('h3', { class: 'h3' }, t('Personal prompts')),
      h('ul', { class: 'prompts', lang: 'ar', dir: 'rtl' }, ...th.prompts_ar.map((p) => h('li', null, p))));
  }
  for (const id of personalListIds(th)) frag.append(personalListBlock(id));
  if (th.extra && th.extra.length) {
    frag.append(h('details', { class: 'more extra' },
      isAr() ? h('summary', { lang: 'ar', dir: 'rtl' }, 'أدعية إضافية') : h('summary', null, 'Additional duas — ', h('span', { lang: 'ar', dir: 'rtl' }, 'أدعية إضافية')),
      ...renderItems(th.extra, {})));
  }
  return frag;
}

function personalListBlock(id) {
  const schema = app.content.personal_lists_schema.lists.find((l) => l.id === id);
  if (!schema) return null;
  const entries = app.duas.lists[id] || [];
  return h('section', { class: 'plist' },
    isAr() ? h('h3', { class: 'h3', lang: 'ar', dir: 'rtl' }, `${t('My list:')} ${schema.label_ar}`) : h('h3', { class: 'h3' }, `My list: ${schema.label_en}`),
    isAr() ? null : ar(schema.label_ar, 'plist-ar'),
    entries.length
      ? h('ul', { class: 'plist-items' }, ...entries.map((e) => h('li', { dir: 'auto' },
        schema.fields.map((f) => e.values[f]).filter(Boolean).join(' — '))))
      : say(t('Your list is empty.'), 'note'),
    h('a', { class: 'link', href: '#/duas' }, t('Edit in My duas')));
}

// ---------------------------------------------------------------- extra tawaf
function viewExtra() {
  const x = app.content.extra_tawaf;
  const v = app.progress.voluntary;
  const f = app.content.farewell_tawaf;
  return h('div', null, header(x.title_en, x.title_ar),
    h('section', { class: 'next-card alt' },
      h('p', { class: 'next-kicker' }, t('Extra tawaf #{n}', { n: v.round })),
      h('p', { class: 'next-detail' }, counterSummary(v, 'voluntary')),
      btn(v.status === 'idle' ? t('Open extra tawaf counter') : t('Resume extra tawaf counter'), () => go('counter/voluntary'), 'btn btn-primary btn-big', { id: 'open-voluntary' })),
    ...renderItems(x.items, { screenId: x.id }),
    f ? h('a', { class: 'row', href: `#/screen/${f.id}` }, ...rowLabel(f.title_en, f.title_ar)) : null);
}

// ---------------------------------------------------------------- maps & gates
const GATE_SCREENS = { madinah: 'madinah-gates', makkah: 'haram-gates' };
const PLACE_LABEL = { makkah: 'Makkah', madinah: 'Madinah', other: 'Other' };

// Object URLs for pictures on screen; released when the screen changes.
const shownUrls = [];
function pictureUrl(blob) { const u = URL.createObjectURL(blob); shownUrls.push(u); return u; }
function releasePictures() { while (shownUrls.length) URL.revokeObjectURL(shownUrls.pop()); }

function viewMaps() {
  const wrap = h('div', null, header('Maps & gates', 'الخرائط والأبواب'));
  wrap.append(h('h2', { class: 'h2' }, t('Gates')),
    h('ul', { class: 'list' }, ...['makkah', 'madinah'].map((p) => {
      const sc = findScreen(app.content, GATE_SCREENS[p]);
      return sc ? h('li', null, h('a', { class: 'row', href: `#/screen/${sc.id}` }, ...rowLabel(sc.title_en, sc.title_ar))) : null;
    })));
  wrap.append(h('h2', { class: 'h2' }, t('My maps')), myMapsBlock(null));
  return wrap;
}

// Pictures of maps for one place (or all places when place is null), with an
// Add button, so a gates screen shows its own pictures without going elsewhere.
function myMapsBlock(place) {
  const box = h('section', { class: 'my-maps', id: place ? `my-maps-${place}` : 'my-maps' });
  box.append(say(t('Pictures you add stay on this phone only. They are not on the website and not in export codes: add them on each phone.'), 'note'));
  const grid = h('div', { class: 'map-grid', 'aria-live': 'polite' }, h('p', { class: 'muted' }, t('Loading pictures…')));
  box.append(grid, addMapForm(place));
  listMaps().then((maps) => {
    const mine = place ? maps.filter((m) => m.place === place) : maps;
    grid.replaceChildren();
    if (!mine.length) { grid.append(say(place ? t('No pictures for this place yet.') : t('No pictures yet.'), 'note')); return; }
    for (const p of (place ? [place] : PLACES)) {
      const group = mine.filter((m) => m.place === p);
      if (!group.length) continue;
      if (!place) grid.append(h('h3', { class: 'h3' }, t(PLACE_LABEL[p])));
      grid.append(h('ul', { class: 'thumbs' }, ...group.map((m, i) => h('li', null,
        h('a', { class: 'thumb', href: `#/map/${m.id}`, 'aria-label': t('Open picture: {name}', { name: mapName(m, i) }) },
          h('img', { src: pictureUrl(m.blob), alt: '', loading: 'lazy' }),
          h('span', { class: 'thumb-label', dir: 'auto' }, mapName(m, i)))))));
    }
  }).catch((e) => { grid.replaceChildren(h('p', { class: 'error', role: 'alert' }, t('Pictures could not be read: {err}', { err: e.message }))); });
  return box;
}
function mapName(m, i) { return m.title || `${t(PLACE_LABEL[m.place])} ${num(i + 1)}`; }

function addMapForm(place) {
  const id = `map-file-${place || 'any'}`;
  let chosen = place || 'makkah';
  const status = h('p', { class: 'muted', 'aria-live': 'polite' });
  const title = h('input', { type: 'text', id: `${id}-title`, dir: 'auto', maxlength: 200, autocomplete: 'off', placeholder: t('Name (optional), e.g. Gate 79 sign') });
  const file = h('input', { type: 'file', id, accept: 'image/*', class: 'file-input' });
  const placeSeg = place ? null : h('div', { class: 'segmented', role: 'group', 'aria-label': t('Place') },
    ...PLACES.map((p) => btn(t(PLACE_LABEL[p]), (e) => {
      chosen = p;
      e.currentTarget.parentElement.querySelectorAll('.seg').forEach((b) => { const on = b.dataset.place === p; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    }, `btn seg${chosen === p ? ' on' : ''}`, { 'aria-pressed': String(chosen === p), dataset: { place: p } })));
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    if (!f) return;
    status.textContent = t('Saving picture…');
    try {
      const img = await prepareImage(f);
      await addMap({ place: chosen, title: title.value.trim(), ...img });
      file.value = '';
      toast(t('Picture saved on this phone'));
      refresh();
    } catch (e) {
      file.value = '';
      status.textContent = t('Not saved: {err}', { err: e.message });
    }
  });
  return h('div', { class: 'add-map' }, placeSeg,
    h('label', { class: 'field', for: `${id}-title` }, h('span', { class: 'field-label' }, t('Name')), title),
    h('label', { class: 'btn btn-primary file-btn', for: id }, t('Take or choose a picture')), file, status);
}

function viewMapPicture(id) {
  const wrap = h('div', { class: 'map-view' });
  getMap(id).then((m) => {
    if (!m || !m.blob) { wrap.replaceChildren(say(t('This picture is not on this phone.'), 'en lead')); return; }
    let zoom = 1;
    const img = h('img', { src: pictureUrl(m.blob), alt: mapName(m, 0), class: 'map-img', id: 'map-img' });
    const frame = h('div', { class: 'map-frame', id: 'map-frame' }, img);
    const setZoom = (z) => { zoom = z; img.style.width = `${z * 100}%`; zl.textContent = `${num(z)}×`; };
    const zl = h('span', { class: 'size-val', id: 'zoom-level' }, `${num(1)}×`);
    const name = h('input', { type: 'text', id: 'map-title', dir: 'auto', maxlength: 200, autocomplete: 'off', value: m.title || '' });
    wrap.replaceChildren(
      h('h1', { class: isAr() ? 'h-ar h-main-ar' : 'h-en', dir: 'auto' }, mapName(m, 0)),
      h('p', { class: 'muted' }, t(PLACE_LABEL[m.place])),
      h('div', { class: 'size-row' },
        btn('−', () => setZoom(Math.max(1, zoom - 1)), 'btn', { 'aria-label': t('Zoom out'), id: 'zoom-out' }), zl,
        btn('+', () => setZoom(Math.min(4, zoom + 1)), 'btn', { 'aria-label': t('Zoom in'), id: 'zoom-in' })),
      frame,
      say(t('Pinch to zoom as well. Scroll the picture to move around.'), 'note'),
      h('label', { class: 'field', for: 'map-title' }, h('span', { class: 'field-label' }, t('Name')), name),
      h('div', { class: 'foot-row' },
        btn(t('Save name'), async () => { await updateMap(m.id, { title: name.value.trim() }); toast(t('Saved')); refresh(); }, 'btn', { id: 'map-rename' }),
        btn(t('Delete picture'), async () => {
          if (!(await confirmDialog({ title: t('Delete this picture?'), body: t('It is removed from this phone. This cannot be undone.'), ok: t('Delete'), danger: true }))) return;
          await deleteMap(m.id); toast(t('Picture deleted')); go(GATE_SCREENS[m.place] ? `screen/${GATE_SCREENS[m.place]}` : 'maps');
        }, 'btn btn-danger', { id: 'map-delete' })));
  }).catch((e) => wrap.replaceChildren(h('p', { class: 'error', role: 'alert' }, t('Pictures could not be read: {err}', { err: e.message }))));
  return wrap;
}

// ---------------------------------------------------------------- journey
function viewJourney() {
  const it = app.itinerary;
  const wrap = h('div', null, header('My journey', 'رحلتي'));
  if (!it) {
    wrap.append(say(t('Your bookings and day plan are not in the app. Import them on this phone from the private itinerary file (itinerary.private.json) or from an export code sent from the other phone.'), 'en lead'),
      say(t('Import inside the installed Home Screen app: it has its own storage, separate from Safari.'), 'note'));
    wrap.append(importBox({ defaultCats: ['itinerary', 'duas'] }));
    return wrap;
  }
  // The itinerary is your own data and is shown as you wrote it. Days and bookings fold:
  // today's day opens by itself (the first day before the trip), the rest open on a tap.
  const todayIdx = journeyTodayIndex(it.days);
  wrap.append(h('h2', { class: 'h2' }, t('Day by day')),
    say(t('Tap a day to open it.'), 'note'));
  it.days.forEach((d, i) => {
    const today = i === todayIdx.today;
    wrap.append(h('details', { class: today ? 'day day-card day-today' : 'day day-card', id: `day-${i + 1}`, open: i === todayIdx.open },
      h('summary', { dir: 'auto' },
        h('span', { class: 'day-name' }, d.day),
        d.city ? h('span', { class: 'muted day-city' }, d.city) : null,
        today ? h('span', { class: 'day-badge' }, t('Today')) : null),
      h('ul', { class: 'timeline' }, ...d.items.map(([tm, txt]) => h('li', null, h('span', { class: 'time', dir: 'ltr' }, tm), h('span', { class: 'what', dir: 'auto' }, txt))))));
  });
  wrap.append(h('h2', { class: 'h2' }, t('Bookings')),
    say(t('Tap a booking to see the details.'), 'note'),
    h('div', { class: 'bookings' }, ...it.bookings.map((b, i) => h('details', { class: 'booking-card', id: `booking-${i + 1}` },
      h('summary', { dir: 'auto' }, b.label),
      // Display only: " | " separates entries and " · " separates details; the stored text is unchanged.
      ...String(b.value).split(' | ').map((part) => h('p', { class: 'booking-part', dir: 'auto' },
        ...part.split(' · ').flatMap((line, j) => (j ? [h('br'), line] : [line]))))))));
  const mp = app.duas.lists.meeting_points || [];
  wrap.append(...[h('h2', { class: 'h2' }, t('Meeting points')),
    mp.length ? h('ul', { class: 'plist-items' }, ...mp.map((e) => h('li', { dir: 'auto' }, [e.values.place, e.values.when].filter(Boolean).join(' — ')))) : null,
    it.meeting_points_note ? h('p', { class: 'note', dir: 'auto' }, it.meeting_points_note) : null,
    h('a', { class: 'link', href: '#/duas' }, t('Edit meeting points in My duas'))].filter(Boolean));
  wrap.append(h('details', { class: 'more' }, h('summary', null, t('Replace or remove the itinerary')),
    importBox({ defaultCats: ['itinerary'] }),
    btn(t('Remove itinerary from this phone'), async () => {
      if (!(await confirmDialog({ title: t('Remove itinerary?'), body: t('Bookings and day plan will be deleted from this phone. Duas, settings and progress stay.'), ok: t('Remove'), danger: true }))) return;
      app.itinerary = null; saveItinerary(); refresh();
    }, 'btn btn-danger')));
  return wrap;
}

// Which day to open: the one whose label has today's date ("Tue 22 Dec"); before the
// trip, or if no label has a date, the first day. Labels are the user's own text.
function journeyTodayIndex(days, now = new Date()) {
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const when = (label) => {
    const m = /(\d{1,2})\s+([A-Za-z]{3})/.exec(String(label));
    const mo = m ? months.indexOf(m[2].toLowerCase()) : -1;
    return mo < 0 ? null : mo * 100 + Number(m[1]);
  };
  const key = now.getMonth() * 100 + now.getDate();
  const today = days.findIndex((d) => when(d.day) === key);
  return { today, open: today >= 0 ? today : 0 };
}

// ---------------------------------------------------------------- import / export UI
function importBox({ defaultCats }) {
  const box = h('section', { class: 'import-box' });
  const ta = h('textarea', { id: 'import-code', rows: 4, placeholder: t('Paste an export code or the itinerary JSON'), 'aria-label': t('Import code'), spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', dir: 'ltr' });
  const file = h('input', { type: 'file', id: 'import-file', accept: '.json,application/json,text/plain', class: 'file-input' });
  const out = h('div', { class: 'import-out', 'aria-live': 'polite' });
  const run = (text) => {
    out.replaceChildren();
    let res;
    try { res = decodeImport(text, app.content.personal_lists_schema.lists); } catch (e) {
      out.append(h('p', { class: 'error', role: 'alert' }, t('Not imported: {err} Nothing on this phone was changed.', { err: e.message })));
      return;
    }
    out.append(importPreview(res, defaultCats));
  };
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    if (!f) return;
    if (f.size > 2_000_000) { out.replaceChildren(h('p', { class: 'error' }, t('File too large.'))); return; }
    run(await f.text());
    file.value = '';
  });
  box.append(h('h3', { class: 'h3' }, t('Import')),
    h('label', { class: 'btn file-btn', for: 'import-file' }, t('Choose file…')), file,
    h('p', { class: 'muted' }, t('or paste a code:')), ta,
    btn(t('Check code'), () => run(ta.value), 'btn', { id: 'import-check' }),
    out);
  return box;
}

function existing(cat) {
  if (cat === 'duas') return Object.values(app.duas.lists).some((l) => l.length) || Object.values(app.duas.notes).some((a) => a.some(Boolean));
  if (cat === 'itinerary') return !!app.itinerary;
  if (cat === 'settings') return true;
  if (cat === 'progress') return app.progress.umrah.status !== 'not_started' || app.progress.voluntary.completed > 0 || app.progress.umrah.tawaf.completed > 0 || app.progress.umrah.sai.completed > 0;
  return false;
}

function importPreview(res, defaultCats) {
  const cats = Object.keys(res.categories);
  const checks = {};
  const box = h('div', { class: 'preview', id: 'import-preview' },
    h('h4', { class: 'h3' }, t('Preview')),
    res.exportedAt ? h('p', { class: 'muted' }, t('Exported {when}', { when: res.exportedAt.slice(0, 16).replace('T', ' ') })) : null);
  for (const c of cats) {
    const id = `imp-${c}`;
    const cb = h('input', { type: 'checkbox', id, checked: defaultCats.includes(c) && (c === 'duas' || c === 'itinerary') });
    checks[c] = cb;
    box.append(h('label', { class: 'check', for: id }, cb,
      h('span', null, h('strong', null, catName(c)), ' — ', h('span', { dir: 'auto' }, summarise(c, res.categories[c])),
        existing(c) ? h('span', { class: 'warn' }, t(' · will replace what is on this phone')) : null)));
  }
  box.append(say(t('Settings and worship progress are only imported if you tick them.'), 'note'),
    btn(t('Import selected'), async () => {
      const chosen = cats.filter((c) => checks[c].checked);
      if (!chosen.length) { toast(t('Nothing selected.')); return; }
      const over = chosen.filter(existing);
      if (over.length && !(await confirmDialog({ title: t('Replace data on this phone?'), body: t('This replaces: {list}. Other data stays unchanged.', { list: over.map(catName).join(isAr() ? '، ' : ', ') }), ok: t('Replace'), danger: true }))) return;
      const results = chosen.map((c) => {
        const data = structuredClone(res.categories[c]);
        if (c === 'duas') { app.duas = data; return [c, saveDuas()]; }
        if (c === 'itinerary') { app.itinerary = data; return [c, saveItinerary()]; }
        if (c === 'settings') { app.settings = data; applySettings(); setupWakeLock(); return [c, saveSettings()]; }
        if (c === 'progress') { const route = app.progress.view.route; app.progress = data; app.progress.view.route = route; return [c, saveProgress()]; }
        return [c, false];
      });
      const failed = results.filter(([, ok]) => !ok).map(([c]) => catName(c));
      const sep = isAr() ? '، ' : ', ';
      toast(failed.length ? t('Could not save: {list}', { list: failed.join(sep) }) : t('Imported: {list}', { list: chosen.map(catName).join(sep) }));
      refresh();
    }, 'btn btn-primary', { id: 'import-apply' }));
  return box;
}
function catName(c) { const k = { duas: 'Personal dua lists', itinerary: 'Private itinerary', settings: 'Settings', progress: 'Worship progress' }[c]; return k ? t(k) : c; }

function exportBox() {
  const box = h('section', { class: 'export-box' }, h('h3', { class: 'h3' }, t('Export')));
  const checks = {};
  for (const c of CATEGORIES) {
    const id = `exp-${c}`;
    checks[c] = h('input', { type: 'checkbox', id, checked: DEFAULT_EXPORT.includes(c) });
    box.append(h('label', { class: 'check', for: id }, checks[c], h('span', null, catName(c))));
  }
  const out = h('div', { class: 'export-out' });
  box.append(h('p', { class: 'warn-box' }, t('The code is not encrypted. Anyone who has it can read the names, duas and bookings in it. Send it only to your spouse\'s phone and delete the message afterwards.')),
    btn(t('Create export code'), () => {
      const cats = CATEGORIES.filter((c) => checks[c].checked);
      if (!cats.length) { toast(t('Select at least one category.')); return; }
      const code = encodeExport({ duas: app.duas, itinerary: app.itinerary, settings: app.settings, progress: app.progress }, cats);
      const ta = h('textarea', { id: 'export-code', rows: 5, readonly: true, 'aria-label': t('Export code'), spellcheck: 'false', dir: 'ltr' });
      ta.value = code;
      out.replaceChildren(ta, h('div', { class: 'foot-row' },
        btn(t('Copy'), async () => { try { await navigator.clipboard.writeText(code); toast(t('Copied')); } catch { ta.select(); toast(t('Select and copy the code')); } }, 'btn'),
        navigator.share ? btn(t('Share…'), () => navigator.share({ text: code }).catch(() => {}), 'btn') : null));
    }, 'btn btn-primary', { id: 'export-create' }), out);
  return box;
}

// ---------------------------------------------------------------- my duas
function viewDuas() {
  const wrap = h('div', null, header('My duas', 'أدعيتي', app.content.personal_lists_schema.note));
  wrap.append(savedQuranBlock());
  for (const l of app.content.personal_lists_schema.lists) wrap.append(listEditor(l));
  const noteKeys = Object.keys(app.duas.notes).filter((k) => app.duas.notes[k].some(Boolean));
  if (noteKeys.length) {
    wrap.append(h('h2', { class: 'h2' }, t('Notes written on other screens')));
    for (const k of noteKeys) {
      const screenId = k.replace(/-\d+$/, '');
      const sc = findScreen(app.content, screenId);
      wrap.append(h('a', { class: 'row', href: `#/${sc && Number.isInteger(sc.step) ? 'step' : 'screen'}/${screenId}` },
        h('span', { class: 'row-en', dir: 'auto' }, sc ? titleOf(sc) : k), h('span', { class: 'muted', dir: 'auto' }, app.duas.notes[k].filter(Boolean).join(' · '))));
    }
  }
  return wrap;
}

function listEditor(l) {
  const entries = app.duas.lists[l.id] || [];
  const sec = h('section', { class: 'list-editor', id: `list-${l.id}` },
    isAr() ? h('h2', { class: 'h2', lang: 'ar', dir: 'rtl' }, l.label_ar) : h('h2', { class: 'h2' }, l.label_en),
    isAr() ? null : ar(l.label_ar, 'plist-ar'));
  const ul = h('ul', { class: 'entries' });
  entries.forEach((e, i) => {
    ul.append(h('li', { class: 'entry' },
      h('span', { class: 'entry-text', dir: 'auto' }, l.fields.map((f) => e.values[f]).filter(Boolean).join(' — ') || t('(empty)')),
      btn(t('Edit'), () => openForm(e, i), 'btn btn-small', { 'aria-label': t('Edit entry {n}', { n: i + 1 }) }),
      btn(t('Delete'), async () => {
        if (!(await confirmDialog({ title: t('Delete this entry?'), body: l.fields.map((f) => e.values[f]).filter(Boolean).join(' — '), ok: t('Delete'), danger: true }))) return;
        app.duas.lists[l.id] = entries.filter((_, j) => j !== i);
        saveDuas(); refresh();
      }, 'btn btn-small', { 'aria-label': t('Delete entry {n}', { n: i + 1 }) })));
  });
  sec.append(ul);
  const formHost = h('div');
  sec.append(formHost, btn(t('Add'), () => openForm(null, -1), 'btn', { id: `add-${l.id}` }));
  return sec;

  function openForm(entry, index) {
    const inputs = {};
    const form = h('form', { class: 'entry-form', onsubmit: (ev) => {
      ev.preventDefault();
      const values = {};
      for (const f of l.fields) { const v = inputs[f].value.trim(); if (v) values[f] = v; }
      if (!Object.keys(values).length) { formHost.replaceChildren(); return; }
      const list = (app.duas.lists[l.id] || []).slice();
      if (index >= 0) list[index] = { id: entry.id, values };
      else list.push({ id: `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, values });
      app.duas.lists[l.id] = list;
      saveDuas(); refresh();
    } });
    for (const f of l.fields) {
      const id = `f-${l.id}-${f.replace(/\W+/g, '_')}`;
      let input;
      if (f === 'm/f') {
        input = h('select', { id }, h('option', { value: '' }, '—'), h('option', { value: 'm' }, t('male')), h('option', { value: 'f' }, t('female')));
      } else {
        input = h('input', { id, type: 'text', dir: 'auto', maxlength: 2000, autocomplete: 'off' });
      }
      input.value = entry ? entry.values[f] || '' : '';
      inputs[f] = input;
      // The stored key stays the English field name; only the label is translated.
      form.append(h('label', { class: 'field', for: id }, h('span', { class: 'field-label' }, cxs(f)), input));
    }
    form.append(h('div', { class: 'foot-row' }, h('button', { type: 'submit', class: 'btn btn-primary' }, t('Save')), btn(t('Cancel'), () => formHost.replaceChildren(), 'btn')));
    formHost.replaceChildren(form);
    form.querySelector('input,select').focus();
  }
}

// ---------------------------------------------------------------- duas from the Quran
// Every Arabic word shown or copied here is taken from quran-duas.json, which the
// release builds from the Tanzil file and checks byte for byte. Nothing is typed.
// A saved dua is stored as its card id only, so the saved, shown and copied text
// are always the same slice.
function noteLabel(l) {
  return ({
    'Who made it': t('Who made it'), 'The dua part': t('The dua part'), 'The words to say': t('The words to say'),
    Note: t('Note'), 'Note for personal use': t('Note for personal use'), Kind: t('Kind'),
    'Translation note': t('Translation note'), 'Left out': t('Left out'),
  })[l] || l;
}
const qTitle = (c) => (isAr() ? c.ar.title : c.title);
const qSpeaker = (c) => (isAr() ? c.ar.speaker : c.speaker);
const qSurah = (c) => (isAr() ? c.ar.surah : c.surah);
const qName = (x) => (isAr() ? x.nameAr : x.name);
const savedQuran = () => (Array.isArray(app.duas.quran) ? app.duas.quran : []);
const isSavedQuran = (id) => savedQuran().includes(id);
function setSavedQuran(id, on) {
  const list = savedQuran().filter((x) => x !== id);
  if (on) list.push(id);
  app.duas.quran = list;
  return saveDuas();
}
function partialCard(c) {
  return c.save.ar.some((s) => { const v = c.verses.find((x) => x.k === s.k); return s.start > 0 || s.end < v.ar.length; });
}
// The reference of the saved part, e.g. "Al-Baqarah 2:201" or "Al-A’raf 7:155–156".
function savedRef(c, part = c.save) {
  const ks = part.ar.map((s) => s.k);
  const [s1, a1] = ks[0].split(':');
  const last = ks[ks.length - 1].split(':')[1];
  return `${qSurah(c)} ${num(`${s1}:${a1}${last !== a1 ? `–${last}` : ''}`)}`;
}
// Arabic lines of a saved part. The basmala of Al-Falaq and An-Nas is its own line.
function partArabic(c, part) {
  const out = [];
  part.ar.forEach((s) => {
    if (c.basmalaEnd && s.start === 0 && s.k === c.verses[0].k) {
      out.push(s.text.slice(0, c.basmalaEnd), s.text.slice(c.basmalaEnd + 1));
    } else out.push(s.text);
  });
  return out;
}
function partEnglish(c, part) {
  const en = part.en.slice();
  if (c.basmalaEnd && part.ar[0].start === 0 && part.ar[0].k === c.verses[0].k) en.unshift(app.quran.basmalaEn);
  return en;
}
function copyText(c, part) {
  const lines = partArabic(c, part);
  const en = isAr() ? [] : ['', partEnglish(c, part).join(' … ')];
  return [...lines, ...en, '', `${qTitle(c)} · ${savedRef(c, part)}`].join('\n');
}
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = h('textarea', { readonly: true, class: 'offscreen' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

function quranMissing() {
  return h('div', null, header('Duas from the Quran', 'أدعية من القرآن'),
    say(t('The duas could not be loaded. Open the app once with an internet connection, then try again.'), 'page-note'));
}

function quranRow(c) {
  return h('li', null, h('a', { class: 'row qd-row', href: `#/qdua/${c.id}` },
    h('span', { class: 'row-en', dir: 'auto' }, `${num(c.n)} · ${qTitle(c)}`),
    h('span', { class: 'muted', dir: 'auto' }, savedRef(c))));
}

function viewQuranDuas(by) {
  if (!app.quran) return quranMissing();
  app.qduasBy = by === 'who' ? 'who' : 'need';
  const wrap = h('div', null, header('Duas from the Quran', 'أدعية من القرآن'),
    say(t('Each dua shows the words to say, with the full verse and who made the dua.'), 'page-note'));
  wrap.append(h('nav', { class: 'seg', 'aria-label': t('Show duas') },
    h('a', { class: `seg-btn${by === 'who' ? '' : ' on'}`, href: '#/qduas', 'aria-current': by === 'who' ? null : 'page' }, t('By need')),
    h('a', { class: `seg-btn${by === 'who' ? ' on' : ''}`, href: '#/qduas/who', 'aria-current': by === 'who' ? 'page' : null }, t('By who made the dua'))));
  const saved = savedQuran().map((id) => app.quranById.get(id)).filter(Boolean);
  if (saved.length) wrap.append(h('h2', { class: 'h2' }, t('Saved in My duas')), h('ul', { class: 'list' }, ...saved.map(quranRow)));
  if (by === 'who') {
    for (const s of app.quran.speakers) {
      wrap.append(h('h2', { class: 'h2', dir: 'auto' }, qName(s)),
        h('ul', { class: 'list' }, ...s.cards.map((id) => app.quranById.get(id)).filter(Boolean).map(quranRow)));
    }
  } else {
    for (const g of app.quran.groups) {
      wrap.append(h('h2', { class: 'h2', dir: 'auto' }, qName(g)),
        h('ul', { class: 'list' }, ...g.cards.map((id) => app.quranById.get(id)).filter(Boolean).map(quranRow)));
    }
  }
  const src = app.quran.sources;
  wrap.append(h('section', { class: 'qd-sources' },
    h('h2', { class: 'h2' }, t('Sources')),
    say(t('Arabic: Tanzil Quran Text (Uthmani, version 1.1), copied unchanged.')),
    h('p', { class: 'ref', dir: 'ltr', lang: 'en', 'data-en': true }, 'tanzil.net'),
    isAr() ? say(t('The copyright notices below are in English, as Tanzil publishes them.'), 'note') : null,
    say(t('English meaning: Saheeh International, from Tanzil, for non-commercial use.')),
    h('details', { class: 'more' }, h('summary', null, t('Tanzil copyright notice')),
      h('pre', { class: 'notice', dir: 'ltr', lang: 'en', 'data-en': true }, src.ar.notice),
      h('pre', { class: 'notice', dir: 'ltr', lang: 'en', 'data-en': true }, src.en.notice))));
  return wrap;
}

function quranPartBlock(c, part, { label, copyLabel, saveBtn = false }) {
  const box = h('section', { class: 'qd-box', 'aria-label': label });
  box.append(h('p', { class: 'qd-kicker' }, label));
  for (const line of partArabic(c, part)) box.append(ar(line, 'ar qd-ar'));
  if (!isAr()) box.append(en(partEnglish(c, part).join(' … '), 'en qd-en'));
  box.append(h('p', { class: 'ref', dir: 'auto' }, savedRef(c, part)));
  const row = h('div', { class: 'foot-row' });
  if (saveBtn) {
    const on = isSavedQuran(c.id);
    row.append(btn(on ? t('Remove from My duas') : t('Save to My duas'), () => {
      const ok = setSavedQuran(c.id, !on);
      toast(ok === false ? t('Could not save on this phone.') : on ? t('Removed from My duas') : t('Saved in My duas'));
      refresh();
    }, on ? 'btn' : 'btn btn-primary', { id: 'qd-save', 'aria-pressed': on ? 'true' : 'false' }));
  }
  row.append(btn(copyLabel, async () => {
    toast((await copyToClipboard(copyText(c, part))) ? t('Copied') : t('Copy failed. Select the text and copy it instead.'));
  }, 'btn qd-copy'));
  box.append(row);
  return box;
}

// A verse with the saved words marked. The mark starts and ends between words.
function verseWithMark(c, v, part) {
  const seg = part.ar.find((s) => s.k === v.k);
  const lines = [];
  let text = v.ar;
  let offset = 0;
  if (c.basmalaEnd && v.k === c.verses[0].k) {
    lines.push(ar(text.slice(0, c.basmalaEnd), 'ar qd-ar-full'));
    offset = c.basmalaEnd + 1;
    text = text.slice(offset);
  }
  const p = h('p', { class: 'ar qd-ar-full', lang: 'ar', dir: 'rtl' });
  if (seg && partialCard(c)) {
    const a = Math.max(seg.start - offset, 0);
    const b = seg.end - offset;
    p.append(text.slice(0, a), h('mark', { class: 'qd-mark' }, text.slice(a, b)), text.slice(b));
  } else p.append(text);
  p.append(h('span', { class: 'qd-vno', dir: 'ltr', lang: 'en' }, ` (${num(v.k)})`));
  lines.push(p);
  return lines;
}

// The reading order follows the list the dua was opened from: by need (the default)
// or by who made the dua. Previous / Next move through it without going back.
function quranOrder() {
  const lists = app.qduasBy === 'who' ? app.quran.speakers : app.quran.groups;
  return lists.flatMap((x) => x.cards).filter((id) => app.quranById.has(id));
}
function quranNav(id, where) {
  const order = quranOrder();
  const i = order.indexOf(id);
  const prev = i > 0 ? order[i - 1] : null;
  const next = i < order.length - 1 ? order[i + 1] : null;
  const link = (to, label, cls) => (to
    ? h('a', { class: `btn ${cls}`, href: `#/qdua/${to}`, id: `qd-${cls === 'btn-primary' ? 'next' : 'prev'}-${where}` }, label)
    : h('span', { class: 'btn qd-nav-off', 'aria-hidden': 'true' }, label));
  return h('nav', { class: 'qd-nav', 'aria-label': t('Move between duas') },
    link(prev, isAr() ? `${t('Previous dua')} ›` : `‹ ${t('Previous dua')}`, 'qd-prev'),
    h('span', { class: 'qd-pos', dir: 'auto' }, t('{i} of {n}', { i: num(i + 1), n: num(order.length) })),
    link(next, isAr() ? `‹ ${t('Next dua')}` : `${t('Next dua')} ›`, 'btn-primary'));
}

function viewQuranDua(id) {
  if (!app.quran) return quranMissing();
  const c = app.quranById.get(id);
  const partial = partialCard(c);
  const wrap = h('div', null,
    h('header', { class: 'page-head' },
      h('h1', { class: 'h-en', dir: 'auto' }, qTitle(c)),
      h('p', { class: 'page-note', dir: 'auto' }, `${num(c.n)} · ${qSpeaker(c)} · ${qSurah(c)} ${num(c.ref)}`)),
    quranNav(id, 'top'));
  wrap.append(quranPartBlock(c, c.save, {
    label: partial ? t('The dua (part of the verse)') : t('The dua'),
    copyLabel: t('Copy'), saveBtn: true,
  }));
  if (c.long) wrap.append(quranPartBlock(c, c.long, { label: t('Longer form'), copyLabel: t('Copy the longer form') }));
  // In the Arabic view a note about the English translation only (null) is left out.
  const notes = c.notes.map((n, i) => ({ label: n.label, text: isAr() ? c.ar.notes[i] : n.text })).filter((n) => n.text);
  if (notes.length) {
    wrap.append(h('section', { class: 'qd-notes' },
      ...notes.map((n) => h('p', { class: 'note', dir: isAr() ? 'rtl' : 'ltr', lang: isAr() ? 'ar' : 'en' },
        h('strong', null, `${noteLabel(n.label)}: `), isAr() ? num(n.text) : n.text))));
  }
  const full = h('details', { class: 'more qd-full' },
    h('summary', null, c.verses.length > 1 ? t('Full verses') : t('Full verse')));
  if (partial) full.append(say(t('The marked words are the saved dua.'), 'note'));
  for (const v of c.verses) {
    full.append(...verseWithMark(c, v, c.save));
    if (!isAr()) {
      if (c.basmalaEnd && v.k === c.verses[0].k) full.append(en(app.quran.basmalaEn, 'en'));
      full.append(en(v.en, 'en'));
    }
  }
  wrap.append(full, quranNav(id, 'bottom'));
  return wrap;
}

function savedQuranBlock() {
  const sec = h('section', { class: 'list-editor', id: 'saved-quran' }, h('h2', { class: 'h2' }, t('Duas saved from the Quran')));
  const saved = app.quran ? savedQuran().map((id) => app.quranById.get(id)).filter(Boolean) : [];
  if (saved.length) sec.append(h('ul', { class: 'list' }, ...saved.map(quranRow)));
  else sec.append(say(t('None saved yet. Open a dua and tap Save to My duas.'), 'muted'));
  sec.append(h('a', { class: 'link', href: '#/qduas' }, t('Browse duas from the Quran')));
  return sec;
}

// ---------------------------------------------------------------- settings
function viewSettings() {
  const s = app.settings;
  const wrap = h('div', null, header('Settings', 'الإعدادات'));

  // Language
  wrap.append(h('fieldset', { class: 'group' }, h('legend', null, 'Language / اللغة'), langSwitch('settings-lang'),
    say(t('English shows the duas in Arabic with English meanings. العربية shows the whole app in Arabic.'), 'note')));

  // Gender
  wrap.append(h('fieldset', { class: 'group' }, h('legend', null, t('I am')),
    ...[['m', 'Male'], ['f', 'Female']].map(([v, l]) => h('label', { class: 'radio', for: `g-${v}` },
      h('input', { type: 'radio', name: 'gender', id: `g-${v}`, value: v, checked: s.gender === v, onchange: () => { s.gender = v; saveSettings(); refresh(); } }), t(l))),
    say(t('Shows the men’s or women’s items and the female wording where the content supplies one. Your progress is not changed.'), 'note')));

  // Arabic size
  wrap.append(h('fieldset', { class: 'group' }, h('legend', null, t('Arabic text size')),
    h('div', { class: 'size-row' },
      btn('A−', () => setScale(s.arabicScale - 0.1), 'btn', { 'aria-label': t('Smaller Arabic text'), id: 'ar-smaller' }),
      h('span', { class: 'size-val', id: 'ar-size' }, `${num(Math.round(s.arabicScale * 100))}%`),
      btn('A+', () => setScale(s.arabicScale + 0.1), 'btn', { 'aria-label': t('Larger Arabic text'), id: 'ar-larger' })),
    ar('رَبَّنَا تَقَبَّلْ مِنَّا')));
  function setScale(v) { s.arabicScale = Math.round(Math.min(2.5, Math.max(0.8, v)) * 10) / 10; applySettings(); saveSettings(); refresh(); }

  // Theme
  wrap.append(h('fieldset', { class: 'group' }, h('legend', null, t('Appearance')),
    ...[['system', 'Match iPhone'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => h('label', { class: 'radio', for: `t-${v}` },
      h('input', { type: 'radio', name: 'theme', id: `t-${v}`, value: v, checked: s.theme === v, onchange: () => { s.theme = v; applySettings(); saveSettings(); refresh(); } }), t(l)))));

  // Keep awake
  wrap.append(h('fieldset', { class: 'group' }, h('legend', null, t('Keep screen awake')),
    h('label', { class: 'check', for: 'keep-awake' },
      h('input', { type: 'checkbox', id: 'keep-awake', checked: s.keepAwake, onchange: (e) => { s.keepAwake = e.target.checked; saveSettings(); setupWakeLock().then(refresh); } }),
      h('span', null, t('Keep the screen on while the app is open'))),
    h('p', { class: 'muted', id: 'wake-status' }, t('Status: {s}', { s: wakeLabel() })),
    h('details', { class: 'more' }, h('summary', null, t('If it does not work')),
      say(t('Settings → Display & Brightness → Auto-Lock → Never, before tawaf and sa\'i. Set it back to your usual time afterwards (e.g. 30 seconds) to save battery.'), 'en'))));

  // Offline + update
  const sw = app.sw;
  wrap.append(h('fieldset', { class: 'group' }, h('legend', null, t('Offline')),
    h('p', null, h('span', { class: `pill sw-${sw.state}`, id: 'sw-pill' }, swLabel())),
    sw.detail ? h('p', { class: 'muted', dir: 'auto' }, Array.isArray(sw.detail) ? t(...sw.detail) : sw.detail) : null,
    h('p', { class: 'muted' }, t('Storage: {s}', { s: persistLabel() })),
    sw.state === 'update' ? updateControls() : null,
    btn(t('Check offline files again'), () => checkOffline(true), 'btn')));

  // Export / import
  wrap.append(h('fieldset', { class: 'group' }, h('legend', null, t('Move data between phones')), exportBox(), importBox({ defaultCats: ['duas', 'itinerary'] })));

  // Install help
  wrap.append(h('details', { class: 'more group' }, h('summary', null, t('Install on iPhone')),
    h('ol', { class: 'plain' },
      h('li', null, t('Open the app’s https address in Safari.')),
      h('li', null, t('Tap Share → Add to Home Screen. Keep “Open as Web App” on.')),
      h('li', null, t('Open the app from the Home Screen icon.')),
      h('li', null, t('Wait for “Offline ready” on the home screen.')),
      h('li', null, t('Import the itinerary and personal duas inside the installed app.')),
      h('li', null, t('Test in airplane mode: force-close, reopen, open every section.'))),
    say(t('Safari and the Home Screen app keep separate storage. Data entered in Safari does not appear in the installed app.'), 'note'),
    say(t('iOS may clear website data if the phone runs very low on storage or the app is unused for weeks. Keep an export code as a backup.'), 'note')));

  // Content info
  wrap.append(h('details', { class: 'more group' }, h('summary', null, t('About the content')),
    say(t('Content version {v}. Religious review is in progress: Quran wording and hadith references are still being checked.', { v: app.content.version }), 'en'),
    isAr() ? say(t('The Arabic translation of the guidance is a draft under review.'), 'note') : null,
    h('p', { class: 'chips' }, ...Object.keys(app.content.type_labels).map(typeChip)),
    excludedBlock()));

  // Reset
  wrap.append(h('fieldset', { class: 'group danger-zone' }, h('legend', null, t('Reset')),
    btn(t('Reset Umrah progress'), async () => {
      if (!(await confirmDialog({ title: t('Reset Umrah progress?'), body: t('Tawaf, sa\'i and all step marks go back to the start. Personal duas, itinerary, settings and the extra tawaf counter are kept.'), ok: t('Reset Umrah'), danger: true }))) return;
      const fresh = defaultProgress();
      app.progress.umrah = fresh.umrah;
      saveProgress(); toast(t('Umrah progress reset')); refresh();
    }, 'btn btn-danger', { id: 'reset-umrah' }),
    btn(t('Reset extra tawaf counter'), async () => {
      if (!(await confirmDialog({ title: t('Reset extra tawaf?'), body: t('Only the extra tawaf counter is reset.'), ok: t('Reset'), danger: true }))) return;
      app.progress.voluntary = defaultProgress().voluntary;
      saveProgress(); refresh();
    }, 'btn btn-danger'),
    h('hr'),
    btn(t('Delete ALL app data on this phone'), async () => {
      if (!(await confirmDialog({ title: t('Delete everything?'), body: t('Deletes personal duas, itinerary, map pictures, settings and progress from this phone. This cannot be undone. Export first if you need a copy.'), ok: t('Delete everything'), danger: true }))) return;
      if (!(await confirmDialog({ title: t('Are you sure?'), body: t('All personal data in this app will be gone.'), ok: t('Yes, delete all'), danger: true }))) return;
      app.store.removeAll();
      await deleteAllMaps();
      location.hash = '#/home';
      location.reload();
    }, 'btn btn-danger', { id: 'delete-all' })));
  return wrap;
}

function persistLabel() {
  const k = { granted: 'persistent storage granted', denied: 'not marked persistent (iOS decides; keep an export as backup)', unsupported: 'persistence API not available', unknown: 'checking…' }[app.persist];
  return k ? t(k) : app.persist;
}

function updateControls() {
  const busy = worshipActive();
  return h('div', { class: 'update-box' },
    say(t('A new version is ready. Your progress and personal data are kept.'), 'en'),
    busy ? say(t('Finish or reset the counter in progress before updating.'), 'warn') : null,
    btn(t('Apply update now'), () => applyUpdate(), 'btn btn-primary', { id: 'apply-update', disabled: busy }));
}

// ---------------------------------------------------------------- dialogs & toasts
function confirmDialog({ title, body, ok = t('OK'), cancel = t('Cancel'), danger = false }) {
  return new Promise((resolve) => {
    const dlg = $('#dialog');
    const done = (v) => { dlg.close(); dlg.replaceChildren(); resolve(v); };
    dlg.replaceChildren(h('form', { method: 'dialog', class: 'dlg' },
      h('h2', { class: 'h2', id: 'dlg-title' }, title),
      body ? h('p', { class: isAr() ? 'tr' : 'en', dir: 'auto' }, body) : null,
      h('div', { class: 'foot-row' },
        btn(cancel, () => done(false), 'btn', { id: 'dlg-cancel' }),
        btn(ok, () => done(true), `btn ${danger ? 'btn-danger' : 'btn-primary'}`, { id: 'dlg-ok' }))));
    dlg.setAttribute('aria-labelledby', 'dlg-title');
    dlg.oncancel = (e) => { e.preventDefault(); done(false); };
    dlg.showModal();
    $('#dlg-cancel').focus();
  });
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 2600);
}

// ---------------------------------------------------------------- wake lock
function wakeLabel() {
  const k = { off: 'off', on: 'on — screen will stay awake', unsupported: 'not supported here — use Auto-Lock instead (see below)', failed: 'could not be turned on — use Auto-Lock instead', released: 'released (will retry when the app is visible)' }[app.wake.status];
  return k ? t(k) : app.wake.status;
}
async function setupWakeLock() {
  if (!app.settings.keepAwake) {
    if (app.wake.sentinel) { try { await app.wake.sentinel.release(); } catch { /* ignore */ } }
    app.wake.sentinel = null; app.wake.status = 'off';
    return;
  }
  if (!('wakeLock' in navigator)) { app.wake.status = 'unsupported'; return; }
  if (app.wake.sentinel && !app.wake.sentinel.released) { app.wake.status = 'on'; return; }
  try {
    app.wake.sentinel = await navigator.wakeLock.request('screen');
    app.wake.status = 'on';
    app.wake.sentinel.addEventListener('release', () => {
      app.wake.status = app.settings.keepAwake ? 'released' : 'off';
      const el = $('#wake-status'); if (el) el.textContent = t('Status: {s}', { s: wakeLabel() });
    });
  } catch { app.wake.status = 'failed'; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && app.settings && app.settings.keepAwake) {
    setupWakeLock().then(() => { const el = $('#wake-status'); if (el) el.textContent = t('Status: {s}', { s: wakeLabel() }); });
  }
});

// ---------------------------------------------------------------- service worker
function worshipActive() {
  const p = app.progress;
  return [p.umrah.tawaf, p.umrah.sai, p.voluntary].some((c) => C.inProgress(c) && c.completed < 7);
}

function setSw(state, detail = '') {
  app.sw.state = state; app.sw.detail = detail;
  document.querySelectorAll('#sw-pill').forEach((el) => { el.textContent = swLabel(); el.className = `pill sw-${state}`; });
  if (state === 'update' && app.route === 'settings') refresh();
  const ub = $('#update-banner');
  if (ub) ub.hidden = state !== 'update';
}

async function checkOffline(manual = false) {
  if (!('serviceWorker' in navigator)) { setSw('unsupported'); return; }
  const ctl = navigator.serviceWorker.controller;
  if (!ctl) { if (app.sw.state !== 'failed') setSw('preparing'); return; }
  const result = await new Promise((resolve) => {
    const ch = new MessageChannel();
    const t = setTimeout(() => resolve(null), 5000);
    ch.port1.onmessage = (e) => { clearTimeout(t); resolve(e.data); };
    ctl.postMessage({ type: 'CHECK' }, [ch.port2]);
  });
  if (!result) { setSw('failed', ['The offline worker did not answer.']); return; }
  if (result.ok) {
    if (app.sw.state !== 'update') setSw('ready', ['Version {v}. {n} files stored for offline use.', { v: result.version, n: result.count }]);
    else app.sw.detail = ['Running version {v}.', { v: result.version }];
  } else setSw('failed', ['Missing: {list}', { list: result.missing.join(', ') }]);
  if (manual) { toast(swLabel()); refresh(); }
}

async function registerSW() {
  if (!('serviceWorker' in navigator)) { setSw('unsupported'); return; }
  let reg;
  try { reg = await navigator.serviceWorker.register('./sw.js', { scope: './' }); } catch (e) {
    setSw('failed', ['Could not start offline support: {err}', { err: e.message }]); return;
  }
  app.sw.reg = reg;
  const hadController = !!navigator.serviceWorker.controller;

  const watchInstalling = (w) => {
    if (!w) return;
    const isUpdate = !!navigator.serviceWorker.controller;
    if (!isUpdate) setSw('preparing');
    w.addEventListener('statechange', () => {
      if (w.state === 'redundant' && !isUpdate && !navigator.serviceWorker.controller) setSw('failed', ['Some files could not be downloaded. Check the connection and reopen the app.']);
      if (w.state === 'redundant' && isUpdate && reg.waiting !== w && app.sw.state !== 'update') { app.sw.detail = ['An update could not be downloaded. The current version keeps working.']; }
      if (w.state === 'installed' && isUpdate) { app.sw.waiting = w; setSw('update'); }
    });
  };
  if (reg.installing) watchInstalling(reg.installing);
  if (reg.waiting && hadController) { app.sw.waiting = reg.waiting; setSw('update'); }
  reg.addEventListener('updatefound', () => watchInstalling(reg.installing));

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (app.sw.userUpdate) { location.reload(); return; }
    checkOffline();
  });
  await checkOffline();
  if (navigator.onLine) reg.update().catch(() => {});
}

function applyUpdate() {
  if (worshipActive()) { toast(t('Finish the counter in progress first.')); return; }
  const w = app.sw.waiting || (app.sw.reg && app.sw.reg.waiting);
  if (!w) { toast(t('No update waiting.')); return; }
  app.sw.userUpdate = true;
  w.postMessage({ type: 'SKIP_WAITING' });
}

async function requestPersistence() {
  if (!navigator.storage || !navigator.storage.persist) { app.persist = 'unsupported'; return; }
  try {
    const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    app.persist = already || (await navigator.storage.persist()) ? 'granted' : 'denied';
  } catch { app.persist = 'denied'; }
}

// ---------------------------------------------------------------- boot
async function loadContent() {
  const res = await fetch('./content.json');
  if (!res.ok) throw new Error(`content.json: HTTP ${res.status}`);
  return res.json();
}
// Arabic translations of the English guidance. If they cannot be read, the
// Arabic view still works and shows that guidance in English.
async function loadContentAr() {
  try {
    const res = await fetch('./content.ar.json');
    if (!res.ok) return null;
    const j = await res.json();
    return j && j.schema === 'umrah-companion/content-ar' && j.strings && typeof j.strings === 'object' ? j.strings : null;
  } catch { return null; }
}

// Duas from the Quran. If the file cannot be read, only that section says so.
async function loadQuranDuas() {
  try {
    const res = await fetch('./quran-duas.json');
    if (!res.ok) return null;
    const j = await res.json();
    return j && j.schema === 'umrah-companion/quran-duas-v1' && Array.isArray(j.cards) ? j : null;
  } catch { return null; }
}

async function boot() {
  try {
    [app.content, app.contentAr, app.quran] = await Promise.all([loadContent(), loadContentAr(), loadQuranDuas()]);
    if (app.quran) for (const c of app.quran.cards) app.quranById.set(c.id, c);
    setContentAr(app.contentAr);
  } catch (e) {
    $('#main').replaceChildren(h('div', { class: 'error-box' }, h('h1', { class: 'h-en' }, 'Content could not be loaded'),
      en('Open the app once with an internet connection so it can store its content for offline use.', 'en'), en(e.message, 'muted')));
    registerSW();
    return;
  }
  let storage;
  try { storage = window.localStorage; } catch { storage = null; }
  if (!storage) {
    const mem = new Map();
    storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: () => { throw new Error('storage unavailable'); }, removeItem: (k) => mem.delete(k), key: () => null, length: 0 };
  }
  app.store = new Store(storage, {
    schemaLists: app.content.personal_lists_schema.lists,
    onSaveError: showSaveError,
    onSaveOk: clearSaveError,
  });
  app.settings = app.store.load('settings');
  app.progress = app.store.load('progress');
  app.duas = app.store.load('duas');
  app.itinerary = app.store.load('itinerary');
  if (app.store.problems.length) {
    const bar = $('#load-warning');
    bar.hidden = false;
    bar.textContent = t('Some saved data could not be read and was set aside ({list}). Defaults are shown for that part. Other data is unaffected.', { list: app.store.problems.map((p) => p.ns).join(', ') });
  }
  applySettings();
  const lw = $('#load-warning');
  if (lw && !lw.hidden && app.store.problems.length) lw.textContent = t('Some saved data could not be read and was set aside ({list}). Defaults are shown for that part. Other data is unaffected.', { list: app.store.problems.map((p) => p.ns).join(', ') });
  // Restore the last screen when opened without a specific address.
  const saved = app.progress.view.route;
  if (!routeFromHash() && isValidRoute(saved)) history.replaceState(null, '', `#/${saved}`);
  window.addEventListener('hashchange', render);
  $('#back-btn').addEventListener('click', () => go(parentRoute(app.route)));
  $('#update-banner-btn').addEventListener('click', () => go('settings'));
  render();
  setupWakeLock();
  requestPersistence();
  registerSW();
}

// Test hook (no effect on users): lets automated tests inspect state.
window.__umrah = app;
boot();
