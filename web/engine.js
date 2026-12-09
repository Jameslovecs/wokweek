import { INGREDIENTS, RECIPES, DEFAULT_PROFILE, DIETS, ALLERGENS, GROUPS } from './data.js';

export const byId = Object.fromEntries(RECIPES.map(r => [r.id, r]));
export const money = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(value);
const bounded = (value, fallback, min, max) => Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max ? Number(value) : fallback;
export function cleanProfile(value = {}) {
  const p = value && typeof value === 'object' ? value : {};
  return {
    diet: Object.hasOwn(DIETS, p.diet) ? p.diet : DEFAULT_PROFILE.diet,
    avoid: Array.isArray(p.avoid) ? [...new Set(p.avoid.filter(a => Object.hasOwn(ALLERGENS, a)))] : [],
    servings: bounded(p.servings, 2, 1, 6), days: bounded(p.days, 5, 3, 7),
    maxTime: [15, 25, 30, 45].includes(Number(p.maxTime)) ? Number(p.maxTime) : 30,
    maxCost: [4, 6, 10].includes(Number(p.maxCost)) ? Number(p.maxCost) : 10,
    spice: bounded(p.spice, 1, 0, 2),
    goal: ['balanced', 'protein', 'budget', 'quick'].includes(p.goal) ? p.goal : 'balanced'
  };
}
export function nutrition(recipe) {
  return recipe.ingredients.reduce((sum, { id, qty }) => {
    const item = INGREDIENTS[id];
    for (const key of ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sodium', 'cost']) sum[key] += item[key] * qty / item.per;
    return sum;
  }, { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sodium: 0, cost: 0 });
}
export function allergens(recipe) { return [...new Set(recipe.ingredients.flatMap(i => INGREDIENTS[i.id].allergens))]; }
export function isVegetarian(recipe) { return !['Chicken', 'Turkey', 'Beef', 'Fish', 'Shellfish'].includes(recipe.protein); }
export function isVegan(recipe) { return isVegetarian(recipe) && !allergens(recipe).includes('egg'); }
export function eligible(recipe, profile) {
  const p = cleanProfile(profile);
  if (p.diet === 'vegetarian' && !isVegetarian(recipe)) return false;
  if (p.diet === 'vegan' && !isVegan(recipe)) return false;
  if (p.diet === 'pescatarian' && ['Chicken', 'Turkey', 'Beef'].includes(recipe.protein)) return false;
  return recipe.minutes <= p.maxTime && recipe.spice <= p.spice && nutrition(recipe).cost <= p.maxCost && !allergens(recipe).some(a => p.avoid.includes(a));
}
function rng(seed) {
  let n = Number(seed) >>> 0;
  return () => { n += 0x6D2B79F5; let t = n; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function generatePlan(profile, { seed = Date.now(), previous = [], favorites = [] } = {}) {
  const p = cleanProfile(profile);
  const candidates = RECIPES.filter(r => eligible(r, p));
  if (!candidates.length) return { meals: [], repeated: false, eligibleCount: 0 };
  const random = rng(seed);
  const meals = [];
  const used = new Map();
  // Reserve locks first so another slot cannot consume a locked recipe.
  const reserved = new Set(previous.slice(0, p.days).filter(m => m.locked && byId[m.id] && eligible(byId[m.id], p)).map(m => m.id));
  for (let i = 0; i < p.days; i++) {
    const old = previous[i];
    if (old?.locked && byId[old.id] && eligible(byId[old.id], p)) {
      meals.push({ id: old.id, locked: true }); used.set(old.id, (used.get(old.id) || 0) + 1); continue;
    }
    const unused = candidates.filter(r => !used.has(r.id) && !reserved.has(r.id));
    const pool = unused.length ? unused : candidates;
    const ranked = pool.map(r => {
      const n = nutrition(r);
      let score = random() * 5;
      if (p.goal === 'protein') score += n.protein / 5;
      if (p.goal === 'budget') score -= n.cost * 2;
      if (p.goal === 'quick') score -= r.minutes / 4;
      if (favorites.includes(r.id)) score += 2;
      score -= (used.get(r.id) || 0) * 20;
      score -= meals.filter(m => byId[m.id].protein === r.protein).length * 3;
      if (meals.length && byId[meals.at(-1).id].protein === r.protein) score -= 2;
      if (old?.id === r.id) score -= 2;
      return { r, score };
    }).sort((a, b) => b.score - a.score);
    const chosen = ranked[0].r;
    meals.push({ id: chosen.id, locked: false }); used.set(chosen.id, (used.get(chosen.id) || 0) + 1);
  }
  return { meals, repeated: new Set(meals.map(m => m.id)).size < meals.length, eligibleCount: candidates.length };
}
export function groceries(meals, servings = 1) {
  const totals = new Map();
  for (const meal of meals) {
    const recipe = byId[meal.id];
    if (!recipe) continue;
    for (const { id, qty } of recipe.ingredients) {
      if (!totals.has(id)) totals.set(id, { id, ...INGREDIENTS[id], qty: 0 });
      totals.get(id).qty += qty * servings;
    }
  }
  return [...totals.values()].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.name.localeCompare(b.name));
}
export function formatQuantity(qty, unit = 'g', units = 'metric') {
  if (unit === 'eggs') return `${qty} ${qty === 1 ? 'egg' : 'eggs'}`;
  if (units === 'us') {
    if (unit === 'ml') return `${Number((qty / 14.7868).toFixed(1))} tbsp`;
    if (qty >= 454) return `${Number((qty / 453.592).toFixed(2))} lb`;
    if (qty >= 28) return `${Number((qty / 28.3495).toFixed(1))} oz`;
    // Tiny weights remain in grams: volume conversion depends on the ingredient.
  }
  if (unit === 'g' && qty >= 1000) return `${Number((qty / 1000).toFixed(2))} kg`;
  return `${Number(qty.toFixed(1))} ${unit}`;
}
export function planStats(meals, servings = 1) {
  const list = meals.map(m => byId[m.id]).filter(Boolean);
  if (!list.length) return { cost: 0, kcal: 0, protein: 0, minutes: 0, servings: 0 };
  return {
    cost: list.reduce((n, r) => n + nutrition(r).cost * servings, 0),
    kcal: Math.round(list.reduce((n, r) => n + nutrition(r).kcal, 0) / list.length),
    protein: Math.round(list.reduce((n, r) => n + nutrition(r).protein, 0) / list.length),
    minutes: Math.round(list.reduce((n, r) => n + r.minutes, 0) / list.length), servings: list.length * servings
  };
}
export function dateISO(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
export function defaultDate() { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + (8 - d.getDay()) % 7); return dateISO(d); }
export function validDate(s) {
  if (typeof s !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T12:00:00`); return !Number.isNaN(d.getTime()) && dateISO(d) === s;
}
export function dayDate(start, index) { const d = new Date(`${validDate(start) ? start : defaultDate()}T12:00:00`); d.setDate(d.getDate() + index); return d; }
export function cleanMeals(meals) { return Array.isArray(meals) ? meals.slice(0, 7).filter(m => m && Object.hasOwn(byId, m.id)).map(m => ({ id: m.id, locked: m.locked === true })) : []; }
export function encodePlan(meals, servings, start) {
  const payload = { v: 1, m: cleanMeals(meals).map(m => m.id), s: bounded(servings, 2, 1, 6), d: validDate(start) ? start : defaultDate() };
  return encodeURIComponent(JSON.stringify(payload));
}
export function decodePlan(hash) {
  try {
    if (typeof hash !== 'string' || hash.length > 4000 || !hash.startsWith('#plan=')) return null;
    const p = JSON.parse(decodeURIComponent(hash.slice(6)));
    if (p.v !== 1 || !Array.isArray(p.m) || p.m.length < 1 || p.m.length > 7 || !p.m.every(id => typeof id === 'string' && Object.hasOwn(byId, id)) || !Number.isInteger(p.s) || p.s < 1 || p.s > 6 || !validDate(p.d)) return null;
    return { meals: p.m.map(id => ({ id, locked: false })), servings: p.s, start: p.d };
  } catch { return null; }
}
export function groceryText(meals, servings, units = 'metric', checked = []) {
  const list = groceries(meals, servings);
  return `WOKWEEK · GROCERY LIST\n${meals.length} dinners · ${servings} serving(s) each\nWeights are raw/dry unless named cooked or drained. Buy package sizes as needed.\n\n` + GROUPS.map(group => `${group.toUpperCase()}\n${list.filter(i => i.group === group).map(i => `${checked.includes(i.id) ? '[x]' : '[ ]'} ${formatQuantity(i.qty, i.unit, units)} — ${i.name}`).join('\n')}`).join('\n\n');
}
export function planText(meals, servings, start, units = 'metric') {
  return `WOKWEEK · YOUR DINNER PLAN\nStarting ${start} · ${servings} serving(s) per dinner\n\n` + meals.map((m, i) => {
    const r = byId[m.id], n = nutrition(r);
    return `${dayDate(start, i).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}: ${r.name}\n${r.minutes} min · Estimated ${Math.round(n.kcal)} kcal / ${Math.round(n.protein)} g protein per serving\n\n${r.ingredients.map(x => `${formatQuantity(x.qty * servings, INGREDIENTS[x.id].unit, units)} ${INGREDIENTS[x.id].name}`).join('\n')}\n\n${r.steps.map((s, j) => `${j + 1}. ${s}`).join('\n')}\nTip: ${r.tip}`;
  }).join('\n\n────────────────────\n\n') + '\n\n' + groceryText(meals, servings, units) + '\n\nNutrition and costs are approximate ingredient-based estimates. Check ingredient labels for allergens. Refrigerate leftovers promptly; use within 3–4 days or freeze. Reheat to 165°F / 74°C. Source: https://ask.fsis.usda.gov/article/How-do-I-handle-leftovers-safely/\n';
}
export function calendarText(meals, servings, start) {
  const escape = s => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wokweek//Dinner planner//EN', 'CALSCALE:GREGORIAN'];
  meals.forEach((m, i) => {
    const r = byId[m.id];
    lines.push('BEGIN:VEVENT', `UID:${dateISO(dayDate(start, i))}-${r.id}@wokweek`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${dateISO(dayDate(start, i)).replaceAll('-', '')}`, `DTEND;VALUE=DATE:${dateISO(dayDate(start, i + 1)).replaceAll('-', '')}`, `SUMMARY:${escape('Dinner: ' + r.name)}`, `DESCRIPTION:${escape(`${r.minutes} minutes. ${servings} serving(s).\n\n` + r.ingredients.map(x => `${formatQuantity(x.qty * servings, INGREDIENTS[x.id].unit)} ${INGREDIENTS[x.id].name}`).join('\n') + '\n\n' + r.steps.map((s, j) => `${j + 1}. ${s}`).join('\n'))}`, 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  // Fold at <= 75 UTF-8 octets, preserving Unicode code points (RFC 5545).
  return lines.map(line => {
    let result = '', part = '', size = 0;
    for (const char of line) { const bytes = new TextEncoder().encode(char).length; if (size + bytes > 74) { result += part + '\r\n '; part = ''; size = 1; } part += char; size += bytes; }
    return result + part;
  }).join('\r\n') + '\r\n';
}
