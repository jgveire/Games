// The language of the menu and all games: the one chosen in the menu, or else the one of the phone.

import { load, save } from './storage.ts';

export type Language = 'en' | 'nl';
export type LanguageChoice = Language | 'auto';

const KEY = 'games.language';

/** The first supported language of the list, or else English. */
export function pickLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split('-')[0];
    if (language === 'en' || language === 'nl') return language;
  }
  return 'en';
}

export function languageChoice(): LanguageChoice {
  const saved = load(KEY);
  return saved === 'en' || saved === 'nl' ? saved : 'auto';
}

export function chooseLanguage(choice: LanguageChoice): void {
  save(KEY, choice);
}

export function currentLanguage(): Language {
  const choice = languageChoice();
  return choice === 'auto' ? pickLanguage(navigator.languages) : choice;
}

/** Fills in the fixed texts of the page: data-text sets the text, data-label the name for screen readers. */
export function translatePage(language: Language, labels: Readonly<Record<string, string>>): void {
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll<HTMLElement>('[data-text], [data-label]')) {
    const { text, label } = element.dataset;
    if (text) element.textContent = labels[text] ?? text;
    if (label) element.setAttribute('aria-label', labels[label] ?? label);
  }
}
