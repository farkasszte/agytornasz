/* Dél-Amerika vaktérkép: 12 ország, 3 játékmód Natural Earth 50m (Public Domain) adatokkal. */
import { SA_BOX, SA_CONTEXT, SA_ITEMS } from '../data/sa-map.js';
import { createRegionMapTask } from './region-map.js';

export default createRegionMapTask({
  id: 'del-amerika',
  name: 'Vaktérkép (Dél-Amerika)',
  hint: 'országok és fővárosok',
  modeOptKey: 'delAmerikaMode',
  box: SA_BOX,
  context: SA_CONTEXT,
  items: SA_ITEMS,
  terkepModeId: 'orszag-terkep',
  terkepTitle: 'Ország térkép',
  terkepQuestion: 'Melyik dél-amerikai ország?',
  terkepInstr: 'Melyik dél-amerikai ország látható kiemelten a térképen? Válaszd ki mindhárom jelölésnél a helyes választ!',
  fovarosInstr: 'Mi a térképen kiemelt dél-amerikai országok fővárosa? Válaszd ki mindhárom ország esetén a helyes fővárost!',
  holvanInstr: 'Keresd meg és jelöld be Dél-Amerika vaktérképén a megadott három országot!',
  holvanSub: 'Kattints a keresett országra',
  entityType: 'Dél-amerikai állam',
});
