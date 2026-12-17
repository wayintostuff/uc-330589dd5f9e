// Content helpers: lookups and gender filtering. Pure functions, no DOM.
// Religious wording is never modified here; only selected or filtered.

export const UMRAH_SECTION_ID = 'umrah';

// Items referenced by the counters. Content items have no ids, so they are
// located by screen id + index and checked by scripts/validate-content.mjs.
export const REFS = {
  tawafFooter: { screen: 'tawaf-rules', index: 7 },   // Between the Yemeni Corner and the Black Stone
  tawafLowerCount: { screen: 'tawaf-rules', index: 9 }, // If you lose count, take the lower number
  tawafPause: { screen: 'tawaf-rules', index: 10 },   // Iqamah mid-tawaf: resume vs restart
  tawafIdtiba: { screen: 'tawaf-rules', index: 1 },   // Men: idtiba' all seven
  tawafRamal: { screen: 'tawaf-rules', index: 2 },    // Men: ramal circuits 1–3
  saiFooter: { screen: 'sai-rules', index: 1 },       // On Safa and Marwa each time
  saiGreenLights: { screen: 'sai-rules', index: 2 },  // Men: brisk walk between the green lights
  saiPause: { screen: 'sai-rules', index: 5 },        // Prayer called during sa'i
  maqamVerse: { screen: 'after-tawaf', index: 1 },    // Take the station of Ibrahim as a place of prayer
  maqamRakahs: { screen: 'after-tawaf', index: 2 },   // Two rak'ahs behind the Maqam
};

// An item {t:'include', screen, items:[...]} shows other items in full where it
// stands, so a screen never has to send the reader to another section. The
// wording lives in one place only; nothing is copied or changed.
export function expandItems(content, items) {
  const out = [];
  for (const it of items || []) {
    if (it && it.t === 'include') {
      const sc = findScreen(content, it.screen);
      for (const i of it.items || []) if (sc && sc.items && sc.items[i] && sc.items[i].t !== 'include') out.push(sc.items[i]);
    } else out.push(it);
  }
  return out;
}

export function allScreens(content) {
  const out = [];
  for (const s of content.sections || []) {
    for (const sc of s.screens || []) out.push({ section: s.id, screen: sc });
  }
  for (const sc of (content.daily && content.daily.screens) || []) out.push({ section: 'daily', screen: sc });
  if (content.extra_tawaf) out.push({ section: 'extra-tawaf', screen: content.extra_tawaf });
  if (content.farewell_tawaf) out.push({ section: 'extra-tawaf', screen: content.farewell_tawaf });
  return out;
}

export function findScreen(content, id) {
  const hit = allScreens(content).find((x) => x.screen.id === id);
  return hit ? hit.screen : null;
}

export function findSection(content, id) {
  if (id === 'daily') return content.daily ? { id: 'daily', title_en: content.daily.title_en, title_ar: content.daily.title_ar, screens: content.daily.screens } : null;
  return (content.sections || []).find((s) => s.id === id) || null;
}

export function getRef(content, key) {
  const r = REFS[key];
  if (!r) return null;
  const sc = findScreen(content, r.screen);
  return (sc && sc.items && sc.items[r.index]) || null;
}

export function umrahSteps(content) {
  const sec = findSection(content, UMRAH_SECTION_ID);
  if (!sec) return [];
  return sec.screens.filter((s) => Number.isInteger(s.step)).sort((a, b) => a.step - b.step);
}

// Gender: 'm' or 'f'. Items typed 'men' show only for m; 'women' only for f.
export function itemVisible(item, gender) {
  if (!item) return false;
  if (item.t === 'men') return gender === 'm';
  if (item.t === 'women') return gender === 'f';
  return true;
}

export function screenVisible(screen, gender) {
  if (!screen) return false;
  if (screen.gender === 'f') return gender === 'f';
  if (screen.gender === 'm') return gender === 'm';
  return true;
}

// Arabic wording for the selected gender: gender_alt.f only when supplied.
export function arabicFor(item, gender) {
  if (gender === 'f' && item.gender_alt && typeof item.gender_alt.f === 'string') return item.gender_alt.f;
  return item.ar;
}

export function themeList(content, kind) {
  return ((content.themes && content.themes[kind]) || []).slice().sort((a, b) => a.n - b.n);
}

export function personalListIds(theme) {
  if (!theme || !theme.personal_list) return [];
  return Array.isArray(theme.personal_list) ? theme.personal_list : [theme.personal_list];
}
