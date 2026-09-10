/* Reveal once, on scroll only. Content is readable even if JS is unavailable. */
(() => {
  'use strict';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const targets = [...document.querySelectorAll('.reveal, .reveal-text')]
    .filter(el => !el.closest('.hero, [data-carousel-slide]'));
  const pending = new Set(targets.filter(el => el.getBoundingClientRect().top >= innerHeight));
  const running = new Set();
  let frame = 0;
  function reveal() {
    frame = 0;
    for (const el of pending) {
      const rect = el.getBoundingClientRect();
      if (rect.top >= innerHeight * 0.95 || rect.bottom <= 0) continue;
      pending.delete(el);
      if (reducedMotion.matches || !el.animate) continue;
      const animation = el.animate(
        [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' }
      );
      running.add(animation);
      animation.finished.then(() => running.delete(animation), () => running.delete(animation));
    }
    if (!pending.size) window.removeEventListener('scroll', onScroll);
  }
  function onScroll() { if (!frame) frame = requestAnimationFrame(reveal); }
  window.addEventListener('scroll', onScroll, { passive: true });
  reducedMotion.addEventListener('change', event => {
    if (event.matches) { for (const a of running) a.cancel(); running.clear(); }
  });
})();
