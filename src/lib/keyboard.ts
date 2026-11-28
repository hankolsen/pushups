/**
 * iOS leaves the layout viewport behind the on-screen keyboard and pans the page to show a focused
 * field, so anything fixed to the bottom ends up under the keyboard or scrolls out of view.
 * This publishes how much of the layout viewport the keyboard covers as `--kb` on the root, and
 * marks the root with `data-keyboard` while it is up, so fixed elements can sit on top of it.
 */
export const trackKeyboard = (): (() => void) => {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};
  const root = document.documentElement;

  const update = () => {
    // A pinch zoom also shrinks the visual viewport, and that is not a keyboard.
    const covered =
      viewport.scale === 1
        ? Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop))
        : 0;
    root.style.setProperty('--kb', `${covered}px`);
    root.toggleAttribute('data-keyboard', covered > 0);
  };

  update();
  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  return () => {
    viewport.removeEventListener('resize', update);
    viewport.removeEventListener('scroll', update);
    root.style.removeProperty('--kb');
    root.removeAttribute('data-keyboard');
  };
};
