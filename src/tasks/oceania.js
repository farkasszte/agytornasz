/* Ausztrália és Óceánia vaktérkép: 14 ország, 3 játékmód Natural Earth 50m (Public Domain) adatokkal. */
import { OC_BOX, OC_CONTEXT, OC_ITEMS } from '../data/oc-map.js';
import { createRegionMapTask } from './region-map.js';

export default createRegionMapTask({
  id: 'oceania',
  name: 'Vaktérkép (Óceánia)',
  hint: 'országok és fővárosok',
  modeOptKey: 'oceaniaMode',
  box: OC_BOX,
  context: OC_CONTEXT,
  items: OC_ITEMS,
  terkepModeId: 'orszag-terkep',
  terkepTitle: 'Ország térkép',
  terkepQuestion: 'Melyik óceániai ország?',
  terkepInstr: 'Melyik ausztráliai / óceániai ország látható kiemelten a térképen? Válaszd ki a helyes választ!',
  fovarosInstr: 'Mi a térképen kiemelt óceániai országok fővárosa? Válaszd ki mindhárom ország esetén a helyes fővárost!',
  holvanInstr: 'Keresd meg és jelöld be Óceánia vaktérképén a megadott három országot!',
  holvanSub: 'Kattints a keresett országra',
  entityType: 'Óceániai állam',
  microDots: true,
});
