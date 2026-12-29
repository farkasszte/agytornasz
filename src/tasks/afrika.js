/* Afrika vaktérkép: 54 ország, 3 játékmód Natural Earth 50m (Public Domain) adatokkal. */
import { AF_BOX, AF_CONTEXT, AF_ITEMS } from '../data/af-map.js';
import { createRegionMapTask } from './region-map.js';

export default createRegionMapTask({
  id: 'afrika',
  name: 'Vaktérkép (Afrika)',
  hint: 'országok és fővárosok',
  modeOptKey: 'afrikaMode',
  box: AF_BOX,
  context: AF_CONTEXT,
  items: AF_ITEMS,
  terkepModeId: 'orszag-terkep',
  terkepTitle: 'Ország térkép',
  terkepQuestion: 'Melyik afrikai ország?',
  terkepInstr: 'Melyik afrikai ország látható kiemelten a térképen? Válaszd ki mindhárom jelölésnél a helyes választ!',
  fovarosInstr: 'Mi a térképen kiemelt afrikai országok fővárosa? Válaszd ki mindhárom ország esetén a helyes fővárost!',
  holvanInstr: 'Keresd meg és jelöld be Afrika vaktérképén a megadott három országot!',
  holvanSub: 'Kattints a keresett országra',
  entityType: 'Afrikai állam',
  microDots: true,
});
