(() => {
  'use strict';
  // Hide images that fail to load so missing assets never show a broken icon.
  const markMissingImage = (image) => {
    if (!image.complete || image.naturalWidth > 0) return;
    image.dataset.missing = 'true';
    image.setAttribute('aria-hidden', 'true');
    image.closest('.project-shot-media, .case-gallery__media')?.classList.add('media-missing');
  };
  document.querySelectorAll('img').forEach((image) => {
    image.addEventListener('error', () => markMissingImage(image));
    image.addEventListener('load', () => {
      if (image.naturalWidth === 0) return;
      delete image.dataset.missing;
      image.removeAttribute('aria-hidden');
      image.closest('.media-missing')?.classList.remove('media-missing');
    });
    if (image.complete) markMissingImage(image);
  });
  // Replace text nodes only: no innerHTML rewrite, links and listeners stay intact.
  const preserve = new Set(['RFM', 'PHP', 'HTML', 'HTML5', 'CSS', 'CSS3', 'PDF', 'SQL', 'API', 'UI', 'UX']);
  const labels = {
    'PORTFOLIO / 2026': 'Portfolio / 2026',
    'JUNIOR WEB DEVELOPER': 'Junior Web Developer',
    'AVAILABLE FOR OPPORTUNITIES': 'Available for opportunities',
    '04 PROJECTS / 2025': '04 projects / 2025',
    'CREDENTIAL ID': 'Credential ID',
    'ISI CREDENTIAL ID': 'Isi credential ID',
    'DIRECT MESSAGE / RFM': 'Direct message / RFM',
    'RAYHAN FERDIANSYAH MARDANI': 'Rayhan Ferdiansyah Mardani'
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  for (const node of textNodes) {
    const parent = node.parentElement;
    if (!parent || parent.closest('script, style, noscript, pre, code, kbd, samp, .hero-title, .tech-logo, .standup')) continue;
    let value = node.nodeValue;
    if (parent.closest('a, button')) {
      if (/^[\s↗↓↑→←]+$/.test(value) && /[↗↓↑→←]/.test(value)) {
        // Hide only a standalone decorative span, never the actionable element.
        if (parent.tagName === 'SPAN' && parent.getAttribute('aria-hidden') === 'true') parent.classList.add('decoration-arrow');
      }
      value = value.replace(/[↗↓↑→←]/g, '');
    }
    const trimmed = value.trim().replace(/\s+/g, ' ');
    if (labels[trimmed]) value = value.replace(value.trim(), labels[trimmed]);
    else if (/[A-Z]{2}/.test(trimmed) && trimmed === trimmed.toUpperCase() && !preserve.has(trimmed)) {
      const normal = trimmed.toLowerCase().replace(/[a-z]/, c => c.toUpperCase());
      value = value.replace(value.trim(), normal);
    }
    node.nodeValue = value;
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f5f6f8');
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
  const progressBar = document.querySelector('.scroll-progress');
  const header = document.getElementById('siteHeader');
  const toggle = document.getElementById('mobileToggle');
  const menu = document.getElementById('mobileNav');
  const navLinks = [...document.querySelectorAll('.desktop-nav a, .mobile-nav a, .nav-contact')];
  const sections = [...document.querySelectorAll('main section[id]')];
  let frame = 0;
  function updateScroll() {
    frame = 0;
    header?.classList.toggle('is-scrolled', scrollY > 24);
    if (progressBar) {
      const max = document.documentElement.scrollHeight - innerHeight;
      progressBar.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0})`;
    }
    let current = '';
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= innerHeight * 0.45) current = section.id;
    }
    navLinks.forEach(link => {
      const active = link.getAttribute('href') === '#' + current;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(updateScroll); }, { passive: true });
  updateScroll();
  if (!toggle || !menu) return;
  menu.hidden = true;
  menu.setAttribute('role', 'navigation');
  menu.setAttribute('aria-label', 'Navigasi mobile');
  const links = [...menu.querySelectorAll('a')];
  function setOpen(open, restoreFocus = false) {
    menu.hidden = !open;
    menu.classList.toggle('is-open', open);
    toggle.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Tutup navigasi' : 'Buka navigasi');
    document.body.classList.toggle('menu-open', open);
    if (open) links[0]?.focus(); else if (restoreFocus) toggle.focus();
  }
  toggle.addEventListener('click', () => setOpen(menu.hidden, !menu.hidden));
  links.forEach(link => link.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', event => {
    if (menu.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); setOpen(false, true); }
    if (event.key !== 'Tab') return;
    const first = toggle, last = links[links.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  matchMedia('(min-width: 901px)').addEventListener('change', event => { if (event.matches) setOpen(false); });
})();
