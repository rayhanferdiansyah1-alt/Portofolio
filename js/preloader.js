/* Show content immediately; the old timed preloader markup remains unused. */
(() => {
  clearTimeout(window.__rfmPreloaderSafety);
  document.documentElement.classList.remove('is-preloading');
  document.body.removeAttribute('aria-busy');
  const preloader = document.getElementById('sitePreloader');
  if (preloader) preloader.hidden = true;
})();
