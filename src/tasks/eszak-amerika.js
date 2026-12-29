/* Észak- és Közép-Amerika vaktérkép: 23 ország, 3 játékmód Natural Earth 50m (Public Domain) adatokkal. */
import { NA_BOX, NA_CONTEXT, NA_ITEMS } from '../data/na-map.js';
import { createRegionMapTask } from './region-map.js';

export default createRegionMapTask({
  id: 'eszak-amerika',
  name: 'Vaktérkép (Észak-Amerika)',
  hint: 'országok és fővárosok',
  modeOptKey: 'eszakAmerikaMode',
  box: NA_BOX,
  context: NA_CONTEXT,
  items: NA_ITEMS,
  terkepModeId: 'orszag-terkep',
  terkepTitle: 'Ország térkép',
  terkepQuestion: 'Melyik amerikai ország?',
  terkepInstr: 'Melyik észak- vagy közép-amerikai ország látható kiemelten a térképen? Válaszd ki a helyes választ!',
  fovarosInstr: 'Mi a térképen kiemelt országok fővárosa? Válaszd ki mindhárom ország esetén a helyes fővárost!',
  holvanInstr: 'Keresd meg és jelöld be Észak-Amerika vaktérképén a megadott három országot!',
  holvanSub: 'Kattints a keresett országra',
  entityType: 'Észak-amerikai állam',
  microDots: true,
});
