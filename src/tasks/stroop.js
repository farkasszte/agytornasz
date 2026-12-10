const COLORS = [
  { name: 'piros', hex: '#c0392b' },
  { name: 'kék', hex: '#1f4fbf' },
  { name: 'zöld', hex: '#1b7a45' },
  { name: 'sárga', hex: '#c08a12' },
  { name: 'lila', hex: '#6e3c9e' },
  { name: 'narancs', hex: '#c4520f' },
];

export default {
  id: 'stroop',
  name: 'Szín-szó tábla',
  hint: 'a tinta színe, ne a szó',
  build(rng, level) {
    const size = [4, 4, 5][level - 1];
    const cells = [];
    for (let i = 0; i < size * size; i++) {
      const word = rng.pick(COLORS);
      let ink = rng.pick(COLORS);
      while (ink.name === word.name) ink = rng.pick(COLORS);
      cells.push({ word, ink });
    }

    const body = (answers) => `
      <div class="fill stroop" style="grid-template-columns:repeat(${size},${size === 5 ? 33 : 36}mm)">
        ${cells
          .map(
            (c) => `<div class="stroop__cell">
              <span class="stroop__word" style="color:${c.ink.hex}">${c.word.name.toUpperCase()}</span>
              ${answers ? `<span class="stroop__ans">${c.ink.name}</span>` : '<span class="stroop__blank"></span>'}
            </div>`
          )
          .join('')}
      </div>`;

    return {
      title: 'Szín-szó tábla',
      instruction:
        'Írd a vonalra annak a színnek a nevét, amilyen színnel a szó írva van! Ne a szót olvasd — a betűk színét nézd.',
      weight: 1,
      tag: 'színes nyomtatás',
      body,
    };
  },
};
