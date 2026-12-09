import test from 'node:test';
import assert from 'node:assert/strict';
import { RECIPES, INGREDIENTS, DEFAULT_PROFILE, ALLERGENS } from '../web/data.js';
import { byId, cleanProfile, cleanMeals, nutrition, allergens, isVegan, eligible, generatePlan, groceries, planStats, formatQuantity, validDate, dayDate, dateISO, encodePlan, decodePlan, groceryText, planText, calendarText } from '../web/engine.js';

test('all 24 recipes have valid ingredients, quantities, instructions and unique IDs', () => {
  assert.equal(RECIPES.length, 24);
  assert.equal(new Set(RECIPES.map(r => r.id)).size, RECIPES.length);
  for (const r of RECIPES) {
    assert.match(r.id, /^[a-z]+(?:-[a-z]+)*$/);
    assert.ok(r.steps.length >= 3 && r.steps.every(s => s.length > 20));
    assert.ok(r.ingredients.length >= 5);
    assert.equal(new Set(r.ingredients.map(i => i.id)).size, r.ingredients.length);
    for (const item of r.ingredients) { assert.ok(Object.hasOwn(INGREDIENTS, item.id)); assert.ok(item.qty > 0); }
    const n = nutrition(r);
    assert.ok(n.kcal > 250 && n.kcal < 1000, `${r.id} calories`);
    for (const value of Object.values(n)) assert.ok(Number.isFinite(value) && value >= 0);
  }
});
test('ingredient reference data has positive reference amounts and known allergens', () => {
  for (const i of Object.values(INGREDIENTS)) { assert.ok(i.per > 0); assert.ok(i.allergens.every(a => Object.hasOwn(ALLERGENS, a))); assert.ok(['g', 'ml', 'eggs'].includes(i.unit)); }
});
test('invalid profile fields are normalized and exclusions deduplicated', () => {
  const p = cleanProfile({ servings: -12, days: 100, diet: '<script>', maxTime: -1, avoid: ['soy', 'soy', 'bad'], spice: 9, maxCost: 0, goal: 'hack' });
  assert.deepEqual(p, { ...DEFAULT_PROFILE, avoid: ['soy'] });
  assert.deepEqual(cleanProfile(null), DEFAULT_PROFILE);
  assert.equal(cleanProfile({ diet: 'constructor' }).diet, 'any');
});
test('seeded planning is reproducible', () => {
  assert.deepEqual(generatePlan(DEFAULT_PROFILE, { seed: 9 }), generatePlan(DEFAULT_PROFILE, { seed: 9 }));
});
test('default week has five distinct valid dinners', () => {
  const plan = generatePlan(DEFAULT_PROFILE, { seed: 22 });
  assert.equal(plan.meals.length, 5); assert.equal(plan.repeated, false);
  assert.ok(plan.meals.every(m => eligible(byId[m.id], DEFAULT_PROFILE)));
});
test('constraints hold across 6,144 combinations of diet, exclusions, time and heat', () => {
  const keys = Object.keys(ALLERGENS);
  let combinations = 0;
  for (const diet of ['any','vegetarian','vegan','pescatarian']) {
    for (let mask = 0; mask < 128; mask++) {
      const avoid = keys.filter((_,i) => mask & (1 << i));
      for (const maxTime of [15,25,30,45]) for (const spice of [0,1,2]) {
        const p = { ...DEFAULT_PROFILE, diet, avoid, maxTime, spice, days: 7, maxCost: 4 };
        const plan = generatePlan(p, { seed: mask });
        const candidates = RECIPES.filter(r => eligible(r, p));
        assert.equal(plan.meals.length, candidates.length ? 7 : 0);
        for (const meal of plan.meals) {
          const r = byId[meal.id];
          assert.ok(r.minutes <= maxTime && r.spice <= spice && nutrition(r).cost <= 4);
          assert.ok(!allergens(r).some(a => avoid.includes(a)));
          if (diet === 'vegan') assert.ok(isVegan(r));
          if (diet === 'vegetarian') assert.ok(!['Beef','Chicken','Turkey','Shellfish','Fish'].includes(r.protein));
          if (diet === 'pescatarian') assert.ok(!['Beef','Chicken','Turkey'].includes(r.protein));
        }
        combinations++;
      }
    }
  }
  assert.equal(combinations, 6144);
});
test('no matches yields an explicit empty plan without weakening filters', () => {
  assert.deepEqual(generatePlan({ ...DEFAULT_PROFILE, diet: 'vegan', avoid: ['soy'], maxTime: 15 }), { meals: [], repeated: false, eligibleCount: 0 });
});
test('a small matching pool fills all days with disclosed repeats', () => {
  const p = { ...DEFAULT_PROFILE, diet: 'vegan', maxTime: 15, avoid: ['peanut'], days: 7 };
  const result = generatePlan(p);
  assert.equal(result.meals.length, 7); assert.equal(result.eligibleCount, 1); assert.equal(result.repeated, true);
  assert.ok(result.meals.every(m => m.id === 'cucumber-tofu'));
});
test('valid locked meals keep their exact position and are reserved against duplicates', () => {
  const previous = [{id:'ginger-chicken',locked:false},{id:'tomato-eggs',locked:false},{id:'lime-salmon',locked:true}];
  for (let seed = 0; seed < 30; seed++) {
    const {meals} = generatePlan(DEFAULT_PROFILE, { seed, previous });
    assert.deepEqual(meals[2], previous[2]);
    assert.equal(meals.filter(m => m.id === 'lime-salmon').length, 1);
  }
});
test('new exclusions replace incompatible locks', () => {
  const p = { ...DEFAULT_PROFILE, diet: 'vegan', avoid: ['sesame'] };
  const result = generatePlan(p, { previous: [{id:'ginger-chicken',locked:true},{id:'sesame-tofu',locked:true}] });
  assert.ok(result.meals.every(m => eligible(byId[m.id], p)));
  assert.ok(!result.meals.some(m => ['ginger-chicken','sesame-tofu'].includes(m.id)));
});
test('all locked meals remain stable', () => {
  const previous = generatePlan(DEFAULT_PROFILE, {seed:2}).meals.map(m => ({...m,locked:true}));
  assert.deepEqual(generatePlan(DEFAULT_PROFILE,{previous,seed:99}).meals,previous);
});
test('grocery aggregation scales servings, repeated meals, and shared ingredients', () => {
  const meals = [{id:'ginger-chicken'},{id:'ginger-chicken'},{id:'tomato-eggs'}];
  const list = groceries(meals,3);
  assert.equal(list.find(i => i.id === 'chicken').qty,900);
  assert.equal(list.find(i => i.id === 'rice').qty,570);
  assert.equal(list.find(i => i.id === 'egg').qty,9);
  assert.equal(new Set(list.map(i => i.id)).size,list.length);
});
test('nutrition is summed from reference amounts, including individual eggs', () => {
  const n = nutrition({ingredients:[{id:'egg',qty:2},{id:'rice',qty:50}]});
  assert.equal(n.kcal,144+182.5); assert.equal(n.protein,12.6+3.5);
});
test('plan cost equals the cost of aggregated groceries', () => {
  const {meals} = generatePlan(DEFAULT_PROFILE);
  const total = groceries(meals,4).reduce((sum,i) => sum + i.cost*i.qty/i.per,0);
  assert.ok(Math.abs(planStats(meals,4).cost-total)<1e-9);
  assert.equal(planStats(meals,4).servings,20);
});
test('changing batch size does not change per-serving nutrition', () => {
  const {meals} = generatePlan(DEFAULT_PROFILE);
  assert.equal(planStats(meals,1).protein,planStats(meals,6).protein);
  assert.equal(planStats(meals,1).kcal,planStats(meals,6).kcal);
  assert.ok(Math.abs(planStats(meals,6).cost-planStats(meals,1).cost*6)<1e-9);
});
test('US weights and metric amounts remain sensible', () => {
  assert.equal(formatQuantity(1500),'1.5 kg');
  assert.equal(formatQuantity(2,'eggs'),'2 eggs');
  assert.equal(formatQuantity(1,'eggs'),'1 egg');
  assert.equal(formatQuantity(0.5,'g','us'),'0.5 g');
  assert.equal(formatQuantity(453.592,'g','us'),'16 oz');
  assert.equal(formatQuantity(30,'ml','us'),'2 tbsp');
});
test('share links round-trip only recipes, servings and dates', () => {
  const meals = [{id:'ginger-chicken',locked:true},{id:'tomato-eggs'},{id:'sesame-tofu'}];
  const encoded = encodePlan(meals,3,'2026-12-14');
  assert.deepEqual(decodePlan('#plan='+encoded),{meals:meals.map(m=>({id:m.id,locked:false})),servings:3,start:'2026-12-14'});
  assert.ok(!decodeURIComponent(encoded).includes('avoid'));
});
test('malformed and hostile share payloads are rejected', () => {
  for(const hash of ['#plan=%','nope','#plan='+encodeURIComponent('null'),'#plan='+encodeURIComponent(JSON.stringify({v:1,m:['constructor'],s:2,d:'2026-12-14'})),'#plan='+encodeURIComponent(JSON.stringify({v:1,m:['ginger-chicken'],s:100,d:'2026-12-14'})),'#plan='+encodeURIComponent(JSON.stringify({v:1,m:['ginger-chicken'],s:2,d:'2026-02-30'})),'#plan='+'x'.repeat(4001)]) assert.equal(decodePlan(hash),null);
});
test('stored meals reject unknown and inherited object keys', () => {
  assert.deepEqual(cleanMeals([null,{id:'__proto__'},{id:'constructor'},{id:'bad'},{id:'ginger-chicken',locked:'yes'}]),[{id:'ginger-chicken',locked:false}]);
});
test('date validation handles leap years and calendar rollover', () => {
  assert.equal(validDate('2028-02-29'),true); assert.equal(validDate('2026-02-29'),false); assert.equal(validDate('2026-12-32'),false);
  assert.equal(dateISO(dayDate('2026-12-30',3)),'2027-01-02');
  assert.equal(dateISO(dayDate('2026-03-07',2)),'2026-03-09');
});
test('calendar output has one all-day event per dinner and compliant UTF-8 folding', () => {
  const {meals} = generatePlan(DEFAULT_PROFILE,{seed:11});
  const text = calendarText(meals,2,'2026-12-30');
  assert.equal((text.match(/BEGIN:VEVENT/g)||[]).length,5);
  assert.ok(text.includes('DTSTART;VALUE=DATE:20261230'));
  assert.ok(text.includes('DTEND;VALUE=DATE:20270104'));
  assert.ok(text.includes('DESCRIPTION:'));
  for (const line of text.split('\r\n')) assert.ok(Buffer.byteLength(line,'utf8')<=75);
  assert.ok(text.endsWith('END:VCALENDAR\r\n'));
});
test('text exports include quantities, cooking steps and checkmarks', () => {
  const meals = [{id:'tomato-eggs'}];
  assert.ok(groceryText(meals,2,'metric',['egg']).includes('[x] 6 eggs'));
  const text = planText(meals,2,'2026-12-14');
  assert.ok(text.includes('Monday, Dec 14: Tomato & egg rice bowl'));
  assert.ok(text.includes('500 g Tomatoes'));
  assert.ok(text.includes('1. Cook the rice'));
});
