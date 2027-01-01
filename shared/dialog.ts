// Opens and closes a dialog with the animation of settings.css: it grows out of the button that opens it.

/** Connects the dialog to its button, and returns a function that opens it without one. */
export function setUpDialog(dialog: HTMLDialogElement, button: HTMLButtonElement): () => void {
  function aimAtButton(): void {
    const x = button.offsetLeft + button.offsetWidth / 2 - dialog.offsetLeft;
    const y = button.offsetTop + button.offsetHeight / 2 - dialog.offsetTop;
    dialog.style.transformOrigin = `${x}px ${y}px`;
  }

  function open(): void {
    dialog.showModal();
    aimAtButton();
  }

  async function close(): Promise<void> {
    if (dialog.classList.contains('closing')) return;
    aimAtButton(); // The phone may have been turned since opening.
    dialog.classList.add('closing');
    await Promise.allSettled(dialog.getAnimations({ subtree: true }).map((animation) => animation.finished));
    dialog.close();
  }

  button.addEventListener('click', open);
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
  return open;
}
