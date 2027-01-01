// Opens and closes the settings dialog of the page: #settings, opened with #open-settings.

const dialog = document.querySelector<HTMLDialogElement>('#settings')!;
const gear = document.querySelector<HTMLButtonElement>('#open-settings')!;

/** The dialog grows out of the gear, so its animation starts at the center of the gear. */
function aimAtGear(): void {
  const x = gear.offsetLeft + gear.offsetWidth / 2 - dialog.offsetLeft;
  const y = gear.offsetTop + gear.offsetHeight / 2 - dialog.offsetTop;
  dialog.style.transformOrigin = `${x}px ${y}px`;
}

async function close(): Promise<void> {
  if (dialog.classList.contains('closing')) return;
  aimAtGear(); // The phone may have been turned since opening.
  dialog.classList.add('closing');
  await Promise.allSettled(dialog.getAnimations({ subtree: true }).map((animation) => animation.finished));
  dialog.close();
}

gear.addEventListener('click', () => {
  dialog.showModal();
  aimAtGear();
});
dialog.addEventListener('submit', (event) => {
  event.preventDefault();
  void close();
});
dialog.addEventListener('cancel', (event) => { // The Escape key, or the back gesture on Android.
  event.preventDefault();
  void close();
});
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) void close(); // A tap outside the dialog.
});
dialog.addEventListener('close', () => dialog.classList.remove('closing'));
