/* Generátor-teszt: minden típus × minden szint × sok seed.
   Futtatás: bun scripts/test-tasks.mjs  (vagy node --experimental-... )
   Cél: kivétel nélkül generáljon, és ne szivárogjon NaN / undefined a kimenetbe. */
import { TASK_LIST } from '../src/tasks/index.js';
import { buildSheet, sheetHTML } from '../src/sheet.js';
import { Rng } from '../src/rng.js';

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

// Lapösszeállítás: 1..9 típus, 2..8 feladat, minden szint
const ids = TASK_LIST.map((t) => t.id);
for (const n of [1, 2, 4, 9]) {
  for (const count of [2, 4, 6, 8]) {
    for (const level of [1, 2, 3]) {
      const types = ids.slice(0, n);
      const html = sheetHTML({ types, level, count, seed: 321, answers: true, head: { name: 'N', date: 'D', group: 'C' } });
      const pages = (html.match(/class="page/g) || []).length;
      if (pages < 2) { errors++; console.log(`Kevés oldal: ${n} típus, ${count} feladat`); }
      for (const b of bad) {
        if (html.includes(b)) { errors++; console.log(`SZEMÉT a lapban: ${b} (${n}/${count}/L${level})`); break; }
      }
      const sheet = buildSheet({ types, level, count, seed: 321, answers: true, head: {} });
      const tasksInPages = sheet.pages.flat().length;
      if (tasksInPages !== count) { errors++; console.log(`Feladatszám eltér: ${tasksInPages} != ${count}`); }
      const no = sheet.pages.flat().map((u) => u.no).join(',');
      if (no !== sheet.pages.flat().length + '' && no.split(',').map(Number).some((v, i) => v !== i + 1)) {
        errors++; console.log(`Rossz számozás: ${no}`);
      }
    }
  }
}

console.log(`\n${count} feladatgenerálás, ${errors} hiba.`);
process.exit(errors ? 1 : 0);
