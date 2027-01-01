import type { Language } from '../shared/language.ts';

const en = {
  title: 'Games',
  ticTacToe: 'Tic-tac-toe',
  dotsAndBoxes: 'Dots and Boxes',
  spaceRocks: 'Space Rocks',
  starPatrol: 'Star Patrol',
  settings: 'Settings',
  language: 'Language',
  automatic: 'Automatic',
  done: 'Done',
};

export const TEXTS: Record<Language, typeof en> = {
  en,
  nl: {
    title: 'Spelletjes',
    ticTacToe: 'Boter-kaas-en-eieren',
    dotsAndBoxes: 'Kamertjes verhuren',
    spaceRocks: 'Space Rocks',
    starPatrol: 'Star Patrol',
    settings: 'Instellingen',
    language: 'Taal',
    automatic: 'Automatisch',
    done: 'Klaar',
  },
};
