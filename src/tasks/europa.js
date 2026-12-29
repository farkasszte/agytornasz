/* Európa vaktérkép: 3 játékmód Natural Earth 50m (Public Domain) adatokkal. */
import { EU_BOX, EU_CONTEXT, EU_COUNTRIES } from '../data/eu-map.js';
import { createRegionMapTask } from './region-map.js';

export default createRegionMapTask({
  id: 'europa',
  name: 'Vaktérkép (Európa)',
  hint: 'országok és fővárosok',
  modeOptKey: 'europaMode',
  box: EU_BOX,
  context: EU_CONTEXT,
  items: EU_COUNTRIES,
  terkepModeId: 'orszag-terkep',
  terkepTitle: 'Ország térkép',
  terkepQuestion: 'Melyik európai ország?',
  terkepInstr: 'Melyik európai ország látható kiemelten a térképen? Válaszd ki mindhárom jelölésnél a helyes választ!',
  fovarosInstr: 'Mi a térképen kiemelt európai országok fővárosa? Válaszd ki mindhárom ország esetén a helyes fővárost!',
  holvanInstr: 'Keresd meg és jelöld be Európa vaktérképén a megadott három országot!',
  holvanSub: 'Kattints a keresett országra',
  entityType: 'Európai állam',
});
