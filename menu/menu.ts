import { chooseLanguage, currentLanguage, languageChoice, translatePage } from '../shared/language.ts';
import type { LanguageChoice } from '../shared/language.ts';
import '../shared/press.ts';
import '../shared/settings.ts';
import { TEXTS } from './texts.ts';

const select = document.querySelector<HTMLSelectElement>('#language')!;

function translate(): void {
  const language = currentLanguage();
  translatePage(language, TEXTS[language]);
  document.title = TEXTS[language].title;
}

select.value = languageChoice();
select.addEventListener('change', () => {
  chooseLanguage(select.value as LanguageChoice);
  translate();
});
translate();
