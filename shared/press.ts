// Marks a button or link as pressed, for the animation in press.css. The browser's own :active
// state is unreliable on touch screens, and a quick tap would end before the animation can be seen.

const MIN_PRESS_MS = 100;

document.addEventListener('pointerdown', (event) => {
  const button = event.target instanceof Element ? event.target.closest('button:enabled, a') : null;
  if (!button) return;
  const pressedAt = performance.now();
  button.classList.add('pressed');

  const events = new AbortController();
  const release = (): void => {
    events.abort();
    setTimeout(() => button.classList.remove('pressed'), MIN_PRESS_MS - (performance.now() - pressedAt));
  };
  document.addEventListener('pointerup', release, { signal: events.signal });
  document.addEventListener('pointercancel', release, { signal: events.signal });
});
