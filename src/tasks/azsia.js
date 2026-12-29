/* Ázsia vaktérkép: 47 ország, 3 játékmód Natural Earth 50m (Public Domain) adatokkal. */
import { AS_BOX, AS_CONTEXT, AS_ITEMS } from '../data/as-map.js';
import { createRegionMapTask } from './region-map.js';

export default createRegionMapTask({
  id: 'azsia',
  name: 'Vaktérkép (Ázsia)',
  hint: 'országok és fővárosok',
  modeOptKey: 'azsiaMode',
  box: AS_BOX,
  context: AS_CONTEXT,
  items: AS_ITEMS,
  terkepModeId: 'orszag-terkep',
  terkepTitle: 'Ország térkép',
  terkepQuestion: 'Melyik ázsiai ország?',
  terkepInstr: 'Melyik ázsiai ország látható kiemelten a térképen? Válaszd ki mindhárom jelölésnél a helyes választ!',
  fovarosInstr: 'Mi a térképen kiemelt ázsiai országok fővárosa? Válaszd ki mindhárom ország esetén a helyes fővárost!',
  holvanInstr: 'Keresd meg és jelöld be Ázsia vaktérképén a megadott három országot!',
  holvanSub: 'Kattints a keresett országra',
  entityType: 'Ázsiai állam',
  microDots: true,
});
