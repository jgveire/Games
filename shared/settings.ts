// The settings dialog of the page: #settings, opened with #open-settings.

import { setUpDialog } from './dialog.ts';

setUpDialog(document.querySelector<HTMLDialogElement>('#settings')!, document.querySelector<HTMLButtonElement>('#open-settings')!);
