/* Generátor-teszt: minden típus × minden szint × sok seed.
   Futtatás: bun scripts/test-tasks.mjs  (vagy node --experimental-... )
   Cél: kivétel nélkül generáljon, és ne szivárogjon NaN / undefined a kimenetbe. */
import { TASK_LIST, ensureTasksLoaded } from '../src/tasks/index.js';
import { buildSheet, sheetHTML, MAX_TASKS } from '../src/sheet.js';
import { Rng } from '../src/rng.js';

await ensureTasksLoaded(TASK_LIST.map((t) => t.id));

const bad = ['NaN', 'undefined', 'Infinity', '[object', 'null'];

let errors = 0;
let count = 0;

for (const task of TASK_LIST) {
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 40; seed++) {
      count++;
      let built;
      try {
        built = task.build(new Rng(`${seed}|${level}|${task.id}`), level);
      } catch (e) {
        errors++;
        console.log(`HIBA build ${task.id} L${level} seed${seed}: ${e.message}`);
        continue;
      }
      for (const answers of [false, true]) {
        let html;
        try {
          html = built.body(answers);
        } catch (e) {
          errors++;
          console.log(`HIBA body ${task.id} L${level} seed${seed}: ${e.message}`);
          continue;
        }
        for (const b of bad) {
          if (html.includes(b)) {
            errors++;
            console.log(`SZEMÉT "${b}" a kimenetben: ${task.id} L${level} seed${seed}`);
            break;
          }
        }
        if (typeof html !== 'string' || html.length < 40) {
          errors++;
          console.log(`ÜRES kimenet: ${task.id} L${level} seed${seed}`);
        }
      }
      if (![1, 2].includes(built.weight)) {
        errors++;
        console.log(`Rossz weight: ${task.id} L${level}`);
      }
      if (!built.title || !built.instruction) {
        errors++;
        console.log(`Hiányzó cím/utasítás: ${task.id} L${level}`);
      }

      // színes változat is fusson le hibátlanul
      try {
        const c = task.build(new Rng(`${seed}|${level}|${task.id}|color`), level, { color: true });
        const ch = c.body(true);
        if (ch.includes('undefined') || ch.includes('NaN')) {
          errors++;
          console.log(`Színes kimenet hibás: ${task.id} L${level} seed${seed}`);
        }
      } catch (e) {
        errors++;
        console.log(`HIBA színes ${task.id} L${level}: ${e.message}`);
      }
    }
  }
}

// Lapösszeállítás: típusonkénti darabszám (0–10), összesen legfeljebb MAX_TASKS
const ids = TASK_LIST.map((t) => t.id);
for (const n of [1, 2, 4, 9]) {
  for (const per of [1, 2, 3]) {
    for (const level of [1, 2, 3]) {
      const picked = ids.slice(0, n);
      const counts = {};
      picked.forEach((id) => { counts[id] = per; });
      const total = Math.min(MAX_TASKS, picked.length * per);
      const html = sheetHTML({ counts, level, seed: 321, answers: true, head: { name: 'N', date: 'D', group: 'C' } });
      const pages = (html.match(/class="page/g) || []).length;
      if (pages < 2) { errors++; console.log(`Kevés oldal: ${n} típus × ${per}`); }
      for (const b of bad) {
        if (html.includes(b)) { errors++; console.log(`SZEMÉT a lapban: ${b} (${n}/${per}/L${level})`); break; }
      }
      const sheet = buildSheet({ counts, level, seed: 321, answers: true, head: {} });
      const tasksInPages = sheet.pages.flat().length;
      if (tasksInPages !== total) { errors++; console.log(`Feladatszám eltér: ${tasksInPages} != ${total}`); }
      const no = sheet.pages.flat().map((u) => u.no).join(',');
      if (no !== sheet.pages.flat().length + '' && no.split(',').map(Number).some((v, i) => v !== i + 1)) {
        errors++; console.log(`Rossz számozás: ${no}`);
      }
      // típusonkénti újragenerálás: csak az adott típus változik
      const v1 = { ...Object.fromEntries(ids.slice(0, n).map((id) => [id, 0])) };
      const v2 = { ...v1, [ids[0]]: 1 };
      const a = buildSheet({ counts, variants: v1, level, seed: 321, head: {} }).pages.flat();
      const b2 = buildSheet({ counts, variants: v2, level, seed: 321, head: {} }).pages.flat();
      const changedKinds = new Set(a.map((u, i) => (u.body(false) !== b2[i].body(false) ? u.id : null)).filter(Boolean));
      if (changedKinds.size !== 1 || !changedKinds.has(ids[0])) {
        errors++; console.log(`Újragenerálás nem izolált: ${[...changedKinds].join(',') || 'semmi'} (${n}/${per}/L${level})`);
      }
    }
  }
}

const emptyHtml = sheetHTML({ counts: {}, level: 2, seed: 321, head: {} });
if (!emptyHtml.includes('sheet-body--empty')) {
  errors++;
  console.log('Üres feladatlap nem renderelődött helyesen');
}

console.log(`\n${count} feladatgenerálás, ${errors} hiba.`);
process.exit(errors ? 1 : 0);
