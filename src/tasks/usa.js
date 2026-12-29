/* USA vaktérkép: mind az 50 állam + Alaszka és Hawaii külön dobozban, Natural Earth 50m (Public Domain). */
import { US_BOX, US_CONTEXT, US_FRAMES, US_ITEMS } from '../data/us-map.js';
import { createRegionMapTask } from './region-map.js';

export default createRegionMapTask({
  id: 'usa',
  name: 'Vaktérkép (USA)',
  hint: '50 tagállam és székhelyeik',
  modeOptKey: 'usaMode',
  box: US_BOX,
  context: US_CONTEXT,
  frames: US_FRAMES,
  items: US_ITEMS,
  terkepModeId: 'allam-terkep',
  terkepTitle: 'Állam térkép',
  terkepQuestion: 'Melyik USA-tagállam?',
  terkepInstr: 'Melyik amerikai tagállam látható kiemelten a térképen? Válaszd ki mindhárom jelölésnél a helyes államot!',
  fovarosInstr: 'Mi a térképen kiemelt amerikai tagállamok székhelye (fővárosa)? Válassz a négy-négy lehetőség közül!',
  holvanInstr: 'Keresd meg és jelöld be az USA vaktérképén a megadott három tagállamot!',
  holvanSub: 'Kattints a keresett tagállamra',
  entityType: 'USA-tagállam',
});
