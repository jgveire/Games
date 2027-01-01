import type { Language } from '../shared/language.ts';

const en = {
  title: 'Games',
  ticTacToe: 'Tic-tac-toe',
  language: 'Language',
  automatic: 'Same as phone',
};

export const TEXTS: Record<Language, typeof en> = {
  en,
  nl: {
    title: 'Spelletjes',
    ticTacToe: 'Boter-kaas-en-eieren',
    language: 'Taal',
    automatic: 'Zelfde als telefoon',
  },
};
