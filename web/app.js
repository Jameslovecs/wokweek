import { RECIPES, INGREDIENTS, DIETS, ALLERGENS, GROUPS } from './data.js';
import { byId, cleanProfile, cleanMeals, nutrition, allergens, isVegetarian, isVegan, eligible, generatePlan, groceries, formatQuantity, planStats, money, defaultDate, validDate, dayDate, encodePlan, decodePlan, groceryText, planText, calendarText } from './engine.js';

const paths = {
  sliders: '<path d="M4 7h7m4 0h5M4 17h3m4 0h9"/><circle cx="13" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  sparkles: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM20 2v4m-2-2h4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  basket: '<path d="m3 10 2 10h14l2-10H3Zm4 0 5-7 5 7M9 14v3m6-3v3"/>',
  bowl: '<path d="M3 11h18c-.5 7-4 10-9 10s-8.5-3-9-10Zm5 11h8M8 3l3 6m7-8-2 8"/>',
  external: '<path d="M14 3h7v7m0-7L10 14M10 3H4v17h17v-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  leaf: '<path d="M20 3C6 1 2 8 6 15c7 5 14 1 14-12ZM4 21 15 10"/>',
  swap: '<path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  unlock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7-3m-3 11v2"/>',
  refresh: '<path d="M20 10a8 8 0 0 0-14-5L3 8m0-6v6h6M4 14a8 8 0 0 0 14 5l3-3m0 6v-6h-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h3m2 0h3"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.5 10.5 7-4m-7 7 7 4"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  print: '<path d="M7 8V3h10v5M7 17H3V8h18v9h-4M7 14h10v7H7Z"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  heart: '<path d="M20 5c-3-3-6-1-8 1-2-2-5-4-8-1-5 5 4 12 8 15 4-3 13-10 8-15Z"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  users: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m1-17a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v3"/>',
  dollar: '<path d="M12 2v20m5-16c-1-3-10-3-10 2s10 3 10 8-9 5-11 1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  flame: '<path d="M12 2c1 7-6 8-6 13a6 6 0 0 0 12 0c0-3-1-5-3-7 0 4-3 4-3 4s3-5 0-10Z"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 8V3H3v13h5"/>'
};
const icon = (name, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.bowl}</svg>`;
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const KEY = 'wokweek.v1';
let storageAvailable = true;
function readState() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch { storageAvailable = false; return {}; } }
const stored = readState();
const state = {
  profile: cleanProfile(stored.profile), meals: cleanMeals(stored.meals), start: validDate(stored.start) ? stored.start : defaultDate(),
  favorites: Array.isArray(stored.favorites) ? stored.favorites.filter(id => Object.hasOwn(byId, id)) : [],
  checked: Array.isArray(stored.checked) ? stored.checked.filter(id => Object.hasOwn(INGREDIENTS, id)) : [],
  prep: Array.isArray(stored.prep) ? stored.prep.filter(id => ['shop', 'wash', 'aromatics', 'rice', 'freeze'].includes(id)) : [],
  units: stored.units === 'us' ? 'us' : 'metric', view: 'week', personalized: stored.personalized === true,
  shared: false, search: '', onlyMatches: false, onlyFavorites: false
};
// A corrupted or outdated stored plan must not bypass the saved preferences.
state.meals = state.meals.filter(m => eligible(byId[m.id], state.profile));
if (state.meals.length !== state.profile.days) state.meals = generatePlan(state.profile, { seed: 87, previous: state.meals, favorites: state.favorites }).meals;
let personalSnapshot = null;
const incoming = decodePlan(location.hash);
if (incoming) {
  personalSnapshot = { meals: state.meals, profile: { ...state.profile }, start: state.start, checked: [...state.checked], prep: [...state.prep] };
  state.meals = incoming.meals; state.profile = { ...state.profile, servings: incoming.servings }; state.start = incoming.start; state.checked = []; state.prep = []; state.shared = true;
}
function save() {
  const personal = state.shared && personalSnapshot ? { ...state, ...personalSnapshot } : state;
  try { localStorage.setItem(KEY, JSON.stringify({ profile: personal.profile, meals: personal.meals, start: personal.start, favorites: state.favorites, checked: personal.checked, prep: personal.prep, units: state.units, personalized: state.personalized })); }
  catch { if (storageAvailable) toast('Browser storage is unavailable. Download your plan to keep a copy.'); storageAvailable = false; }
}
let toastTimeout;
function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('toast-show'); clearTimeout(toastTimeout); toastTimeout = setTimeout(() => el.classList.remove('toast-show'), 4500); }
function fillIcons() { $$('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon)); }
function dish(recipe) { return `<div class="dish-icon ${recipe.color}" aria-hidden="true">${icon('bowl')}</div>`; }
function dateLabel(date, opts = {}) { return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...opts }); }
function closeModal() { $('#modal').close(); }
function openModal(title, subtitle, body, type = '') {
  const dialog = $('#modal');
  dialog.dataset.type = type;
  $('#modal-content').innerHTML = `<div class="modal-header"><div><h2 id="modal-title">${escape(title)}</h2>${subtitle ? `<p>${escape(subtitle)}</p>` : ''}</div><button class="icon-button" data-action="close" aria-label="Close dialog">${icon('close')}</button></div><div class="modal-body">${body}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function setView(view, scroll = false) {
  state.view = ['week', 'recipes', 'prep'].includes(view) ? view : 'week';
  render();
  if (scroll) $(`#${state.view}-view`).scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function render() {
  $$('.nav-link').forEach(el => { const active = el.dataset.view === state.view; el.classList.toggle('active', active); if (active) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); });
  $('#hero').hidden = state.view !== 'week';
  ['week', 'recipes', 'prep'].forEach(v => $(`#${v}-view`).hidden = state.view !== v);
  $('#shared-banner').innerHTML = state.shared ? `<div class="shared-banner"><div><p><strong>You’re viewing a shared dinner plan.</strong></p><small>Your saved plan is unchanged. Shared meals may not match your dietary preferences.</small></div><div><button class="button button-primary" data-action="save-shared">Save this plan</button><button class="text-button" data-action="exit-shared">Back to my plan</button></div></div>` : '';
  if (state.view === 'week') renderWeek();
  if (state.view === 'recipes') renderRecipes();
  if (state.view === 'prep') renderPrep();
  fillIcons();
}
function renderWeek() {
  const { meals, profile: p } = state, stats = planStats(meals, p.servings), items = groceries(meals, p.servings);
  const repeats = new Set(meals.map(m => m.id)).size < meals.length;
  const head = `<div class="section-head"><div><p class="eyebrow">A SMALL PLAN FOR A GOOD WEEK</p><h2 id="week-heading">${state.personalized || state.shared ? 'Your week, sorted.' : 'A delicious place to start.'}</h2><p>${meals.length} dinners · ${p.servings} ${p.servings === 1 ? 'person' : 'people'} · Starting ${dateLabel(dayDate(state.start, 0), { year: 'numeric' })} <button class="text-button" data-action="date">Edit dates</button></p></div><div class="head-actions"><button class="button button-outline" data-action="regenerate" ${state.shared ? 'disabled' : ''}>${icon('refresh')}Shuffle week</button><button class="button button-outline" data-action="share" ${!meals.length ? 'disabled' : ''}>${icon('share')}Share plan</button></div></div>`;
  const chips = state.shared ? `<div class="chip-row"><span class="chip">Shared snapshot</span><span class="chip">Your dietary filters have not been applied</span></div>` : `<div class="chip-row"><span class="chip">${icon('leaf')}${DIETS[p.diet]}</span><span class="chip">${icon('clock')}Up to ${p.maxTime} min</span><span class="chip">${['Mild', 'A little heat', 'Bring the heat'][p.spice]}</span>${p.avoid.map(a => `<span class="chip">Excludes ${ALLERGENS[a].toLowerCase()}</span>`).join('')}<button class="chip chip-button" data-action="preferences">${icon('plus')}Make it yours</button></div>`;
  if (!meals.length) { $('#week-view').innerHTML = head + chips + `<div class="empty-state">${icon('bowl')}<h3>Let’s give dinner a little more room.</h3><p>No recipes match all your current filters. Try a longer cooking time or a higher ingredient budget. We won’t relax ingredient exclusions for you.</p><button class="button button-primary" data-action="preferences">Adjust preferences</button><button class="button button-outline" data-view="recipes">Browse all recipes</button></div>`; return; }
  $('#week-view').innerHTML = head + chips + (repeats ? '<div class="notice">Some dinners appear more than once. Swap a repeat, or widen your time or budget preferences for more variety. Review your ingredient preferences before saving a shared plan.</div>' : '') + `<div class="stats"><div class="stat"><div class="stat-top">${icon('bowl')}<strong>${stats.servings} <small>servings</small></strong></div><p>${meals.length} dinners, ready to plan around</p></div><div class="stat"><div class="stat-top">${icon('clock')}<strong>${stats.minutes} <small>min</small></strong></div><p>Average recipe time</p></div><div class="stat"><div class="stat-top">${icon('leaf')}<strong>${stats.protein} <small>g protein</small></strong></div><p>Estimated average per serving</p></div><div class="stat"><div class="stat-top">${icon('dollar')}<strong>${money(stats.cost)}</strong></div><p>Ingredient portions · estimated</p></div></div><div class="week-layout"><div><div class="meal-list">${meals.map((meal, index) => {
    const r = byId[meal.id], n = nutrition(r), d = dayDate(state.start, index);
    return `<article class="meal-row"><div class="meal-date">${d.toLocaleDateString('en-US', { weekday: 'short' })}<strong>${d.getDate()}</strong></div>${dish(r)}<div style="min-width:0"><button class="meal-title" data-recipe="${r.id}">${r.name}</button><p class="meal-description">${r.description}</p><div class="meal-meta"><span>${icon('clock')}${r.minutes} min</span><span class="protein">${Math.round(n.protein)} g protein</span><span class="calories">${Math.round(n.kcal)} kcal</span>${isVegan(r) ? '<span>Plant-based</span>' : ''}</div></div><div class="meal-actions"><button class="icon-button ${meal.locked ? 'active' : ''}" data-lock="${index}" aria-label="${meal.locked ? 'Unlock' : 'Lock'} ${r.name}" aria-pressed="${meal.locked}" title="${meal.locked ? 'Keep on shuffle — click to unlock' : 'Keep this meal when shuffling'}" ${state.shared ? 'disabled' : ''}>${icon(meal.locked ? 'lock' : 'unlock')}</button><button class="icon-button" data-swap="${index}" aria-label="Swap ${r.name}" title="Choose another dinner" ${state.shared ? 'disabled' : ''}>${icon('swap')}</button></div></article>`;
  }).join('')}</div><div class="week-bottom"><span>${icon('lock')} Lock your favorites before shuffling.</span><div class="export-actions"><button class="text-button" data-action="download">${icon('download')}Save plan</button><button class="text-button" data-action="calendar">${icon('calendar')}Calendar</button><button class="text-button" data-action="print">${icon('print')}Print</button></div></div></div><aside class="week-aside"><div class="side-card"><span class="side-icon">${icon('basket')}</span><h3>One list. All sorted.</h3><p>${items.length} ingredients for your week.<br>We’ve done the adding up.</p><div class="side-divider"></div>${GROUPS.map(g => `<div class="grocery-peek"><span>${g}</span><span>${items.filter(i => i.group === g).length}</span></div>`).join('')}<button class="button button-primary" data-action="groceries">${icon('basket')}Open grocery list</button><p class="side-footnote">Check your pantry first. A little less waste feels good.</p></div><div class="prep-teaser"><p class="eyebrow">A FAVOR TO FUTURE YOU</p><h3>A little prep goes a long way.</h3><p>A few things to do ahead, so dinner feels easier.</p><button class="text-button" data-view="prep">See your prep guide</button></div></aside></div><p class="estimate-note">Nutrition is estimated per adult serving. Costs cover ingredient portions used, not full packages, tax, or delivery. Larger batches may take longer. <button class="text-button" data-action="methodology">How we estimate</button></p>`;
}
function matchesSearch(r) { const q = state.search.trim().toLowerCase().slice(0, 100); return !q || `${r.name} ${r.description} ${r.protein} ${r.ingredients.map(x => INGREDIENTS[x.id].name).join(' ')}`.toLowerCase().includes(q); }
function recipeCards(list) {
  return list.map(r => { const n = nutrition(r); return `<article class="recipe-card"><div class="recipe-art ${r.color}"><span class="recipe-category">${isVegan(r) ? 'Plant-based' : r.protein}</span>${dish(r)}<button class="icon-button favorite ${state.favorites.includes(r.id) ? 'active' : ''}" data-favorite="${r.id}" aria-label="${state.favorites.includes(r.id) ? 'Unsave' : 'Save'} ${r.name}" aria-pressed="${state.favorites.includes(r.id)}">${icon('heart')}</button></div><div class="recipe-card-body"><h3>${r.name}</h3><p>${r.description}</p><div class="meal-meta"><span>${icon('clock')}${r.minutes} min</span><span>${Math.round(n.protein)} g protein</span><span>~${money(n.cost)}/serving</span></div><button class="button button-outline" data-recipe="${r.id}">View recipe</button></div></article>`; }).join('');
}
function renderRecipes() {
  $('#recipes-view').innerHTML = `<div class="section-head"><div><p class="eyebrow">COMFORT FOOD, MEET WEEKNIGHTS</p><h2 id="recipes-heading">Keep something good on repeat.</h2><p>${RECIPES.length} Chinese-inspired recipes. Everyday ingredients. Plenty to look forward to.</p></div></div><div class="library-toolbar"><div class="search-wrap">${icon('search')}<input id="recipe-search" type="search" maxlength="100" placeholder="Find a dish or ingredient…" aria-label="Search recipes" value="${escape(state.search)}"></div><button class="toggle-chip" data-action="filter-matches" aria-pressed="${state.onlyMatches}">${icon('sliders')}Matches my preferences</button><button class="toggle-chip" data-action="filter-favorites" aria-pressed="${state.onlyFavorites}">${icon('heart')}Saved recipes</button></div><p id="result-count" class="result-count" aria-live="polite"></p><div id="recipe-results"></div>`;
  updateRecipeResults();
}
function updateRecipeResults() {
  const list = RECIPES.filter(r => matchesSearch(r) && (!state.onlyMatches || eligible(r, state.profile)) && (!state.onlyFavorites || state.favorites.includes(r.id)));
  $('#result-count').textContent = `${list.length} ${list.length === 1 ? 'recipe' : 'recipes'}${state.onlyMatches ? ' matching your preferences' : ' · Browse all, including dishes outside your preferences'}`;
  $('#recipe-results').innerHTML = list.length ? `<div class="recipe-grid">${recipeCards(list)}</div>` : `<div class="empty-state">${icon('search')}<h3>No dishes here just yet.</h3><p>Try a different search or clear the filters. Save recipes with the heart button to find them here later.</p><button class="button button-primary" data-action="clear-filters">Clear search & filters</button></div>`;
}
function renderPrep() {
  const items = groceries(state.meals, state.profile.servings), rice = items.find(i => i.id === 'rice'), aromatics = items.filter(i => ['ginger', 'garlic', 'scallion'].includes(i.id));
  const tasks = [
    { id: 'shop', title: 'Give your pantry a quick look', text: `Open your ${items.length}-ingredient grocery list and check off what you already have. The list combines every dinner and serving.` },
    { id: 'wash', title: 'Wash, dry, and organize your vegetables', text: 'Keep leafy greens dry in a covered container. Leave delicate vegetables whole until you need them. Store raw meat separately, below ready-to-eat foods.' },
    { id: 'aromatics', title: 'Get your flavor starters ready', text: aromatics.length ? `Set aside ${aromatics.map(i => `${formatQuantity(i.qty, i.unit, state.units)} ${i.name.toLowerCase()}`).join(', ')} for the week. Chop only what you’ll use in the next few days and refrigerate.` : 'Read each recipe and gather the seasonings you need. Measure sauces just before cooking.' },
    { id: 'rice', title: rice ? 'Plan the rice in two batches' : 'Leave the noodles for dinner time', text: rice ? `You’ll use ${formatQuantity(rice.qty, 'g', state.units)} dry rice this week. Cook what you need for the first few days; freeze later portions promptly or make fresh rice midweek. Follow the package water ratio.` : 'Noodles are best cooked fresh. Gather the dry portions ahead and keep sauces separate until serving.' },
    { id: 'freeze', title: 'Make a midweek plan, not a week-old fridge', text: 'Freeze raw proteins you won’t cook promptly, following package storage instructions. Thaw in the refrigerator. Eat refrigerated cooked leftovers within 3–4 days; freeze portions meant for later.' }
  ];
  $('#prep-view').innerHTML = `<div class="section-head"><div><p class="eyebrow">A FAVOR TO FUTURE YOU</p><h2 id="prep-heading">A little prep. A much easier week.</h2><p>Built around your current ${state.meals.length}-dinner plan. Check things off as you go.</p></div><button class="button button-outline" data-action="groceries">${icon('basket')}Grocery list</button></div>${!state.meals.length ? '<div class="notice">Build a dinner plan first to see ingredient-specific quantities.</div>' : ''}<div class="prep-grid"><div class="prep-panel"><h3>Before the week gets busy</h3><p>No marathon meal prep required. Just a few useful head starts.</p><div class="prep-tasks">${tasks.map(t => `<label class="prep-task"><input type="checkbox" data-prep="${t.id}" ${state.prep.includes(t.id) ? 'checked' : ''}><span><strong>${t.title}</strong><p>${t.text}</p></span></label>`).join('')}</div></div><div><div class="prep-panel green"><h3>Your dinner-time game plan</h3><p>Small details that make each dish work.</p>${state.meals.map((m, i) => `<div class="prep-dinner"><span>${dayDate(state.start, i).toLocaleDateString('en-US', { weekday: 'short' })}</span><div><button class="meal-title" data-recipe="${m.id}">${byId[m.id].name}</button><p>${byId[m.id].tip}</p></div></div>`).join('')}</div><div class="prep-safety"><strong>Keep the good food good.</strong>Refrigerate perishables within 2 hours (1 hour above 90°F / 32°C), in shallow containers. Keep the refrigerator at 40°F / 4°C or below. Use cooked leftovers within 3–4 days or freeze, and reheat to 165°F / 74°C. <a href="https://ask.fsis.usda.gov/article/How-do-I-handle-leftovers-safely/" target="_blank" rel="noopener noreferrer">USDA storage guidance</a> · <a href="https://ask.fsis.usda.gov/article/How-do-I-reheat-leftovers-safely" target="_blank" rel="noopener noreferrer">Reheating guidance</a>.</div></div></div>`;
}
function option(value, label, current) { return `<option value="${value}" ${String(current) === String(value) ? 'selected' : ''}>${label}</option>`; }
function preferences() {
  const p = state.profile;
  openModal('A week that feels like you.', 'A few preferences. A lot less deciding.', `<form id="preferences-form"><fieldset class="form-section"><legend>What’s on your table?</legend><div class="choices">${Object.entries(DIETS).map(([value, label]) => `<label class="choice"><input type="radio" name="diet" value="${value}" ${p.diet === value ? 'checked' : ''}><span>${label}</span></label>`).join('')}</div></fieldset><div class="form-grid"><div class="form-section"><label for="servings">People at the table</label><select id="servings" name="servings">${[1,2,3,4,5,6].map(n => option(n, `${n} ${n === 1 ? 'person' : 'people'}`, p.servings)).join('')}</select></div><div class="form-section"><label for="days">Dinners to plan</label><select id="days" name="days">${[3,4,5,6,7].map(n => option(n, `${n} dinners`, p.days)).join('')}</select></div><div class="form-section"><label for="maxTime">Time for one dinner</label><select id="maxTime" name="maxTime">${[15,25,30,45].map(n => option(n, `Up to ${n} minutes`, p.maxTime)).join('')}</select></div><div class="form-section"><label for="maxCost">Ingredient budget / serving</label><select id="maxCost" name="maxCost">${[4,6,10].map(n => option(n, `Up to $${n} · estimated`, p.maxCost)).join('')}</select></div></div><div class="form-section"><label for="goal">What matters most this week?</label><select id="goal" name="goal">${[['balanced','A varied mix of dinners'],['protein','Prioritize more protein'],['budget','Keep ingredient costs down'],['quick','The quickest dinners possible']].map(([v,l]) => option(v,l,p.goal)).join('')}</select><p>This changes how we rank recipes. It is not a medical or daily nutrition plan.</p></div><fieldset class="form-section"><legend>Your comfort level with heat</legend><div class="choices">${['Keep it mild','A little heat','Bring the heat'].map((l,i) => `<label class="choice"><input type="radio" name="spice" value="${i}" ${p.spice === i ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset><fieldset class="form-section"><legend>Ingredients to leave out</legend><div class="choices">${Object.entries(ALLERGENS).map(([v,l]) => `<label class="choice"><input type="checkbox" name="avoid" value="${v}" ${p.avoid.includes(v) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div><p>Filters exclude listed ingredients only. They do not verify product labels or cross-contact. This catalog uses no milk or tree nuts as written; always check the products you buy.</p></fieldset><div id="preference-warning" aria-live="polite"></div><div class="form-footer"><p id="match-count" aria-live="polite"></p><button class="button button-primary" type="submit" id="build-button">${icon('sparkles')}Build my week</button></div></form>`, 'preferences');
  updateMatches();
}
function profileFromForm(form) { const data = new FormData(form); return cleanProfile({ ...Object.fromEntries(data), avoid: data.getAll('avoid') }); }
function updateMatches() {
  const p = profileFromForm($('#preferences-form')), count = RECIPES.filter(r => eligible(r, p)).length;
  $('#match-count').textContent = `${count} ${count === 1 ? 'recipe fits' : 'recipes fit'} your preferences. Saved only in this browser.`;
  $('#build-button').disabled = count === 0;
  $('#preference-warning').innerHTML = count === 0 ? '<p class="form-error">No matches yet. Try more cooking time or a higher budget. Keep any ingredient exclusions you need.</p>' : count < p.days ? '<div class="notice">Your plan will repeat some recipes to fill the week. You can widen time or budget preferences for more variety.</div>' : '';
}
let currentRecipe = null, recipeServings = 2;
const completedSteps = new Map();
function showRecipe(id, resetServings = true) {
  const r = byId[id]; if (!r) return;
  currentRecipe = id; if (resetServings) recipeServings = state.profile.servings;
  const n = nutrition(r), a = allergens(r), matches = eligible(r, state.profile);
  openModal(r.name, `${r.minutes} minutes · ${isVegan(r) ? 'Plant-based' : isVegetarian(r) ? 'Vegetarian' : r.protein}`, `<div class="recipe-dialog-hero">${dish(r)}<div><p>${r.description}</p><div class="chip-row"><span class="chip">~${money(n.cost)} / serving</span><span class="chip">${['Mild', 'A little heat', 'Spicy'][r.spice]}</span></div></div></div><div class="nutrition-grid">${[['kcal','Calories',''],['protein','Protein','g'],['carbs','Carbs','g'],['fat','Fat','g'],['fiber','Fiber','g'],['sodium','Sodium','mg']].map(([k,l,u]) => `<div><strong>${Math.round(n[k])}${u}</strong><small>${l}</small></div>`).join('')}</div><p class="microcopy">Estimated per serving, regardless of batch size. <button class="text-button" data-action="methodology">About these numbers</button></p><div class="recipe-controls"><h3>What you’ll need</h3><div class="stepper"><button class="icon-button" data-action="serving-minus" aria-label="Decrease recipe servings" ${recipeServings <= 1 ? 'disabled' : ''}>${icon('minus')}</button><span>${recipeServings} ${recipeServings === 1 ? 'serving' : 'servings'}</span><button class="icon-button" data-action="serving-plus" aria-label="Increase recipe servings" ${recipeServings >= 6 ? 'disabled' : ''}>${icon('plus')}</button></div></div><p class="microcopy" style="margin-bottom:10px">Weights are raw or dry unless marked cooked or drained. Water as needed.</p><ul class="ingredient-list">${r.ingredients.map(x => `<li><span>${INGREDIENTS[x.id].name}</span><span>${formatQuantity(x.qty * recipeServings, INGREDIENTS[x.id].unit, state.units)}</span></li>`).join('')}</ul><div class="cooking-title"><h3>Let’s make dinner</h3><span class="microcopy">Check off each step</span></div><ol class="step-list">${r.steps.map((step,i) => `<li><label><input type="checkbox" data-step="${i}" aria-label="Mark step ${i+1} complete" ${completedSteps.get(id)?.includes(i) ? 'checked' : ''}><span><b>Step ${i+1}</b>${step}</span></label></li>`).join('')}</ol><div class="tip"><strong>A little kitchen wisdom</strong><br>${r.tip}</div><p class="allergen-note"><strong>Listed allergens:</strong> ${a.length ? a.map(x => ALLERGENS[x]).join(', ') : 'None of the seven tracked allergens in the written ingredients'}. Check packaged ingredient labels and cross-contact risks. Cooking time assumes a small batch; larger quantities may take longer.</p>${!matches ? '<div class="notice" style="margin-top:16px">This recipe falls outside your current preferences. You can browse it, but it won’t be added to your plan unless you change those preferences.</div>' : ''}<div class="recipe-footer"><button class="button button-outline" data-favorite="${r.id}">${icon('heart')}${state.favorites.includes(id) ? 'Saved recipe' : 'Save recipe'}</button><button class="button button-primary" data-add="${r.id}" ${!matches || state.shared ? 'disabled' : ''}>${icon('plus')}Use in my week</button></div>`, 'recipe');
}
function showSwap(index) {
  if (state.shared || !state.meals[index]) return;
  const current = state.meals[index], used = state.meals.map(m => m.id);
  const list = RECIPES.filter(r => eligible(r, state.profile) && r.id !== current.id).sort((a,b) => Number(used.includes(a.id)) - Number(used.includes(b.id)));
  openModal('Something else sound good?', `Replacing ${byId[current.id].name}. These options match your preferences.`, list.length ? list.map(r => { const n = nutrition(r); return `<button class="compact-recipe" data-replace-index="${index}" data-replace-id="${r.id}">${dish(r)}<span><strong>${r.name}</strong><small>${r.minutes} min · ${Math.round(n.protein)} g protein · ~${money(n.cost)}${used.includes(r.id) ? ' · Already in your week' : ''}</small></span>${icon('plus')}</button>`; }).join('') : `<div class="empty-state">${icon('bowl')}<h3>This is your only match.</h3><p>Try more time or a higher ingredient budget to see other options. Your ingredient exclusions will stay in place.</p><button class="button button-primary" data-action="preferences">Adjust preferences</button></div>`, 'swap');
}
function chooseDay(id) {
  if (!byId[id] || !eligible(byId[id], state.profile) || state.shared) return;
  if (!state.meals.length) { preferences(); return; }
  openModal('Pick its place in your week.', byId[id].name, state.meals.map((m,i) => `<button class="compact-recipe" data-replace-index="${i}" data-replace-id="${id}">${dish(byId[m.id])}<span><strong>${dateLabel(dayDate(state.start,i), { weekday:'long' })}</strong><small>Replace ${byId[m.id].name}${m.locked ? ' · Currently locked' : ''}</small></span>${icon('swap')}</button>`).join(''), 'choose-day');
}
function replaceMeal(index, id) {
  if (state.shared || !state.meals[index] || !byId[id] || !eligible(byId[id], state.profile)) return;
  state.meals[index] = { id, locked: false }; state.checked = []; state.prep = []; state.personalized = true;
  save(); closeModal(); render(); toast('Dinner swapped. Your groceries and prep guide are updated.');
}
function showGroceries() {
  const items = groceries(state.meals, state.profile.servings), count = items.filter(i => state.checked.includes(i.id)).length;
  openModal('One list. All sorted.', `${state.meals.length} dinners · ${state.profile.servings} ${state.profile.servings === 1 ? 'person' : 'people'} · Combined ingredient quantities`, `<div class="grocery-head"><p id="grocery-progress-label">${count} of ${items.length} ingredients checked</p><div class="unit-switch" aria-label="Measurement units"><button data-unit="metric" aria-pressed="${state.units === 'metric'}">Metric</button><button data-unit="us" aria-pressed="${state.units === 'us'}">US weights</button></div></div><div class="progress" aria-hidden="true"><div id="grocery-progress" style="width:${items.length ? count / items.length * 100 : 0}%"></div></div><p class="microcopy">Check off pantry items and groceries as you shop. Quantities are portions used; packages may be larger. US weights are approximate; small amounts remain in grams.</p>${GROUPS.map(g => { const group = items.filter(i => i.group === g); return group.length ? `<section class="grocery-group"><h3>${g}</h3>${group.map(i => `<label class="grocery-item"><input type="checkbox" data-grocery="${i.id}" ${state.checked.includes(i.id) ? 'checked' : ''}><span class="item-name">${i.name}</span><span class="quantity">${formatQuantity(i.qty, i.unit, state.units)}</span></label>`).join('')}</section>` : ''; }).join('')}${!items.length ? '<p class="notice">Build your week first to make a grocery list.</p>' : ''}<div class="grocery-footer"><button class="button button-primary" data-action="download-groceries" ${!items.length ? 'disabled' : ''}>${icon('download')}Download list</button><button class="button button-outline" data-action="copy-groceries" ${!items.length ? 'disabled' : ''}>${icon('copy')}Copy list</button></div><button class="text-button" data-action="clear-groceries" style="margin-top:17px">Uncheck all items</button>`, 'groceries');
}
function showDate() {
  openModal('When does your week start?', 'Dinners are assigned to consecutive days. Choose any starting date.', `<form id="date-form" class="date-form"><div class="form-section"><label for="start-date">First dinner</label><input id="start-date" type="date" name="start" value="${state.start}" min="2000-01-01" max="2099-12-25" required></div><button class="button button-primary" type="submit">Update dates</button></form>`, 'date');
}
function download(content, name, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function copy(content, message) {
  try { await navigator.clipboard.writeText(content); toast(message); }
  catch { openModal('Copy it your way.', 'Select the text below, then copy it.', `<textarea class="share-link" rows="8" readonly aria-label="Text to copy">${escape(content)}</textarea>`); $('.share-link').select(); }
}
function share() {
  if (!state.meals.length) return;
  const url = `${location.origin}${location.pathname}#plan=${encodePlan(state.meals, state.profile.servings, state.start)}`;
  openModal('Good dinners are worth sharing.', 'Anyone with this link can open this exact plan, without an account.', `<div class="prose"><p>The link includes only the selected recipes, serving count, and dates. It does not include your dietary preferences, shopping checkmarks, or saved recipes.</p><input class="share-link" id="share-url" type="text" readonly aria-label="Shareable dinner plan link" value="${escape(url)}"><button class="button button-primary" data-action="copy-share">${icon('copy')}Copy plan link</button><p class="microcopy" style="margin-top:15px">This is a snapshot. Later edits to your week won’t change the link.</p></div>`, 'share');
}
function showAbout() {
  openModal('Good food. A little more life.', 'Meet Wokweek.', `<div class="prose"><h3>Less daily deciding.</h3><p>Wokweek helps busy people plan Chinese-inspired dinners that fit their time, tastes, and table. Pick your preferences, swap a dish, and leave with a combined grocery list and a practical prep guide.</p><p>This first release is a free, independent meal-planning tool. It does not sell or deliver prepared meals. The recipes are home-cooking adaptations, not a claim to represent every regional Chinese tradition.</p><h3>Your browser, your plan.</h3><p>No account, payment, analytics, advertising cookies, or paid API is required. Preferences, your plan, saved recipes, and shopping checkmarks are stored in this browser using local storage. Clearing browser data removes them. They do not sync between devices.</p><p>Shared plans encode recipe IDs, serving count, and dates in the link fragment. We do not put dietary preferences in shared links. The hosting provider may process ordinary request logs such as IP address and browser information.</p><h3>Made to be useful, and open.</h3><p>Wokweek is open source under the MIT license. <a href="https://github.com/Jameslovecs/wokweek" target="_blank" rel="noopener noreferrer">View the code, setup docs, or report an issue on GitHub.</a> The illustration is original AI-generated editorial artwork, not a photo of a prepared meal.</p><button class="button button-danger" data-action="reset-confirm">Clear my saved data</button></div>`, 'about');
}
function showMethodology() {
  openModal('Useful estimates. Clear limits.', 'What the numbers mean.', `<div class="prose"><h3>Nutrition, from the ingredients up.</h3><p>Each recipe has measured ingredients for one adult serving. Wokweek multiplies those amounts by an editable table of approximate reference values for calories, protein, carbohydrate, fat, fiber, and sodium, then adds them up. These are planning estimates, not laboratory-tested nutrition labels or dietitian-reviewed prescriptions.</p><p>Values vary with brands, cuts, cooking methods, draining, and portioning. The table is manually authored using common generic-food estimates; it is not a live USDA data feed. For authoritative product or food data, consult package labels or <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noopener noreferrer">USDA FoodData Central</a>.</p><h3>A dinner plan, not a daily diet.</h3><p>Numbers shown are for dinner, per serving. They are not daily calorie or nutrient targets. “Prioritize more protein” ranks matching recipes by their estimated protein; it does not assess your personal health needs.</p><h3>Cost is a planning assumption.</h3><p>Costs use illustrative US grocery prices for the ingredient amounts consumed. They are not live Bay Area store prices, checkout totals, or guaranteed savings. Full packages, store variation, tax, and delivery can make the actual bill higher. Budget filters apply per recipe serving.</p><h3>Ingredient exclusions have limits.</h3><p>Filters check the written ingredient list for wheat, soy, sesame, peanuts, eggs, fish, and shellfish. They do not certify a meal as allergen-free. Read every package label and consider cross-contact. Reduced-sodium gluten-free tamari still contains soy; wheat-free is not a certification for celiac disease.</p><h3>Recipe timing.</h3><p>Times assume ordinary home equipment and a small batch. Follow the temperature instructions, package directions, and your food thermometer rather than relying only on minutes.</p></div>`, 'methodology');
}
function exitShared() {
  if (personalSnapshot) Object.assign(state, personalSnapshot);
  state.shared = false; personalSnapshot = null; history.replaceState(null, '', location.pathname + location.search); render();
}
function persistShared(replaceConflicts = false) {
  const conflicts = state.meals.filter(m => !eligible(byId[m.id], state.profile));
  if (conflicts.length && !replaceConflicts) {
    openModal('Keep your preferences in the picture.', `${conflicts.length} shared ${conflicts.length === 1 ? 'dinner does' : 'dinners do'} not match your saved filters.`, `<div class="prose"><p>Saving will keep the matching dinners and replace these dishes with options that fit your dietary, time, and budget preferences:</p><ul>${conflicts.map(m => `<li>${byId[m.id].name}</li>`).join('')}</ul><p>Your original personal plan will be replaced only when you continue.</p><button class="button button-primary" data-action="save-shared-matching">Save a matching version</button></div>`, 'shared-conflicts');
    return;
  }
  state.profile.days = Math.max(3, state.meals.length);
  if (conflicts.length) state.meals = generatePlan(state.profile, { previous: state.meals.map(m => ({ ...m, locked: eligible(byId[m.id], state.profile) })) }).meals;
  state.shared = false; personalSnapshot = null; state.personalized = true;
  history.replaceState(null, '', location.pathname + location.search); save(); closeModal(); render(); toast('Plan saved in this browser.');
}
const actions = {
  close: closeModal,
  preferences,
  regenerate() {
    if (state.shared) return;
    if (state.meals.length && state.meals.every(m => m.locked)) { toast('Every dinner is locked. Unlock one before shuffling.'); return; }
    state.meals = generatePlan(state.profile, { previous: state.meals, favorites: state.favorites }).meals;
    state.checked = []; state.prep = []; state.personalized = true; save(); render(); toast('A fresh week. Locked dinners stayed put.');
  },
  groceries: showGroceries, date: showDate, share, about: showAbout, methodology: showMethodology,
  'serving-minus'() { recipeServings = Math.max(1, recipeServings - 1); showRecipe(currentRecipe, false); },
  'serving-plus'() { recipeServings = Math.min(6, recipeServings + 1); showRecipe(currentRecipe, false); },
  'filter-matches'() { state.onlyMatches = !state.onlyMatches; renderRecipes(); },
  'filter-favorites'() { state.onlyFavorites = !state.onlyFavorites; renderRecipes(); },
  'clear-filters'() { state.search = ''; state.onlyMatches = false; state.onlyFavorites = false; renderRecipes(); },
  download() { download(planText(state.meals, state.profile.servings, state.start, state.units), `wokweek-${state.start}.txt`); toast('Your complete plan has been downloaded.'); },
  calendar() { download(calendarText(state.meals, state.profile.servings, state.start), `wokweek-${state.start}.ics`, 'text/calendar;charset=utf-8'); toast('Calendar file downloaded. Open it in your calendar app to import.'); },
  print() { $('#print-content').textContent = planText(state.meals, state.profile.servings, state.start, state.units); window.print(); },
  'download-groceries'() { download(groceryText(state.meals, state.profile.servings, state.units, state.checked), `wokweek-groceries-${state.start}.txt`); toast('Grocery list downloaded.'); },
  'copy-groceries'() { return copy(groceryText(state.meals, state.profile.servings, state.units, state.checked), 'Grocery list copied.'); },
  'clear-groceries'() { state.checked = []; save(); showGroceries(); },
  'copy-share'() { return copy($('#share-url').value, 'Plan link copied. Share it with someone hungry.'); },
  'exit-shared': exitShared,
  'save-shared'() { persistShared(false); },
  'save-shared-matching'() { persistShared(true); },
  'reset-confirm'() { openModal('Clear your saved data?', 'This removes your plan, preferences, saved recipes, and checklists from this browser.', '<p>Your downloaded files and shared links will still work.</p><div class="recipe-footer"><button class="button button-outline" data-action="close">Keep my data</button><button class="button button-danger" data-action="reset">Clear saved data</button></div>'); },
  reset() { try { localStorage.removeItem(KEY); } catch {} location.replace(location.pathname); }
};
document.addEventListener('click', async event => {
  const el = event.target.closest('button'); if (!el || el.disabled) return;
  if (el.dataset.action && actions[el.dataset.action]) { await actions[el.dataset.action](); return; }
  if (el.dataset.view) { closeModal(); setView(el.dataset.view, true); return; }
  if (el.dataset.recipe) { showRecipe(el.dataset.recipe); return; }
  if (el.dataset.lock !== undefined) {
    const index = Number(el.dataset.lock); if (state.shared || !state.meals[index]) return;
    state.meals[index].locked = !state.meals[index].locked; save(); renderWeek();
    $(`[data-lock="${index}"]`)?.focus(); toast(state.meals[index].locked ? 'Dinner locked. It will stay when you shuffle.' : 'Dinner unlocked.'); return;
  }
  if (el.dataset.swap !== undefined) { showSwap(Number(el.dataset.swap)); return; }
  if (el.dataset.replaceIndex !== undefined) { replaceMeal(Number(el.dataset.replaceIndex), el.dataset.replaceId); return; }
  if (el.dataset.add) { chooseDay(el.dataset.add); return; }
  if (el.dataset.favorite) {
    const id = el.dataset.favorite; if (!byId[id]) return;
    if (state.favorites.includes(id)) state.favorites = state.favorites.filter(x => x !== id); else state.favorites.push(id);
    save(); if ($('#modal').open && $('#modal').dataset.type === 'recipe') showRecipe(id, false);
    if (state.view === 'recipes') { updateRecipeResults(); if (!$('#modal').open) $(`[data-favorite="${id}"]`)?.focus(); }
    toast(state.favorites.includes(id) ? 'Recipe saved to your recipe book.' : 'Recipe removed from saved recipes.'); return;
  }
  if (el.dataset.unit) { state.units = el.dataset.unit === 'us' ? 'us' : 'metric'; save(); showGroceries(); }
});
document.addEventListener('input', event => {
  if (event.target.id === 'recipe-search') { state.search = event.target.value; updateRecipeResults(); }
});
document.addEventListener('change', event => {
  const el = event.target;
  if (el.closest('#preferences-form')) updateMatches();
  if (el.dataset.grocery) {
    state.checked = state.checked.filter(id => id !== el.dataset.grocery); if (el.checked) state.checked.push(el.dataset.grocery);
    save(); const items = groceries(state.meals, state.profile.servings), count = items.filter(i => state.checked.includes(i.id)).length;
    $('#grocery-progress-label').textContent = `${count} of ${items.length} ingredients checked`;
    $('#grocery-progress').style.width = `${items.length ? count / items.length * 100 : 0}%`;
  }
  if (el.dataset.prep) { state.prep = state.prep.filter(id => id !== el.dataset.prep); if (el.checked) state.prep.push(el.dataset.prep); save(); }
  if (el.dataset.step !== undefined && currentRecipe) {
    let list = (completedSteps.get(currentRecipe) || []).filter(i => i !== Number(el.dataset.step)); if (el.checked) list.push(Number(el.dataset.step)); completedSteps.set(currentRecipe, list);
  }
});
document.addEventListener('submit', event => {
  if (event.target.id === 'preferences-form') {
    event.preventDefault();
    const profile = profileFromForm(event.target);
    if (!RECIPES.some(r => eligible(r, profile))) { updateMatches(); return; }
    if (state.shared) { state.shared = false; personalSnapshot = null; history.replaceState(null, '', location.pathname + location.search); }
    const lostLocks = state.meals.filter(m => m.locked && !eligible(byId[m.id], profile)).length;
    state.profile = profile; state.meals = generatePlan(profile, { previous: state.meals, favorites: state.favorites }).meals;
    state.personalized = true; state.checked = []; state.prep = []; save(); closeModal(); setView('week', true);
    toast(lostLocks ? 'Plan updated. Incompatible locked dinners were replaced to respect your preferences.' : 'Your week is ready. Groceries and prep are sorted, too.');
  }
  if (event.target.id === 'date-form') {
    event.preventDefault(); const start = new FormData(event.target).get('start'); if (!validDate(start)) return;
    state.start = start; save(); closeModal(); render(); toast(state.shared ? 'Dates changed for this shared preview.' : 'Dinner dates updated.');
  }
});
$('#modal').addEventListener('click', event => { if (event.target === $('#modal')) { const r = $('#modal').getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeModal(); } });
window.addEventListener('hashchange', () => {
  const shared = decodePlan(location.hash);
  if (shared) {
    if (!state.shared) personalSnapshot = { meals: state.meals, profile: { ...state.profile }, start: state.start, checked: [...state.checked], prep: [...state.prep] };
    state.shared = true; state.meals = shared.meals; state.profile = { ...state.profile, servings: shared.servings }; state.start = shared.start; state.checked = []; state.prep = []; closeModal(); setView('week', true);
  } else if (state.shared) exitShared();
});
render();
if (!state.shared) save();
if (location.hash.startsWith('#plan=') && !incoming) toast('That shared link is invalid. Your own plan is still available.');
if (!storageAvailable) toast('Browser storage is unavailable. Use Save plan to keep a copy.');
