/* ============================================================
   Flet, scroll-motor og sideadfærd. Ingen afhængigheder.
   Én rAF-løkke skriver --p (0..1) på hvert [data-scene]:
     pin: progression gennem en sektion der er højere end
            viewporten, og hvis .stage er position:sticky
     view: elementets rejse gennem viewporten (alt der bare
            afsløres eller parallaxer)
   CSS laver selve bevægelsen ud fra --p. JS måler kun.
   ============================================================ */

(function () {
  'use strict';

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isNarrow = () => matchMedia('(max-width: 860px)').matches;

  /* ---------- tema (script i <head> satte attributten før første paint) ---------- */
  const mq = matchMedia('(prefers-color-scheme: dark)');
  let dark = document.documentElement.dataset.theme === 'dark';
  function setTheme(d, remember) {
    dark = d;
    document.documentElement.dataset.theme = d ? 'dark' : 'light';
    document.querySelectorAll('#themebtn,#themebtn2').forEach(b =>
      b.setAttribute('aria-pressed', String(d)));
    if (remember) { try { localStorage.setItem('theme', d ? 'dark' : 'light'); } catch (e) {} }
  }
  setTheme(dark, false);
  document.querySelectorAll('#themebtn,#themebtn2').forEach(b =>
    b.addEventListener('click', () => setTheme(!dark, true)));
  mq.addEventListener('change', e => {
    let stored = null; try { stored = localStorage.getItem('theme'); } catch (err) {}
    if (!stored) setTheme(e.matches, false);
  });

  /* ---------- mobilmenu ---------- */
  const burger = document.getElementById('burger');
  const mobile = document.getElementById('mobile');
  if (burger && mobile) {
    burger.addEventListener('click', () => {
      burger.classList.toggle('open');
      mobile.classList.toggle('open');
    });
    mobile.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      burger.classList.remove('open'); mobile.classList.remove('open');
    }));
  }

  /* ---------- manifestet deles i ord med ét fortløbende indeks ----------
     Alle tre afsnit deler den samme tæller, så fejningen løber gennem hele
     teksten i stedet for at starte forfra ved hvert afsnit. */
  const manifest = document.getElementById('manifest-text');
  function splitManifest() {
    if (!manifest) return;
    let i = 0;
    manifest.querySelectorAll('[data-words]').forEach(el => {
      if (!el._src) el._src = el.textContent.trim();
      el.innerHTML = el._src.split(/\s+/)
        .map(w => '<span class="w" style="--i:' + (i++) + '">' + w + '</span>')
        .join(' ');
    });
    manifest.style.setProperty('--n', i);
  }
  splitManifest();

  /* ---------- scrollspy ---------- */
  const spyTargets = ['funktioner', 'foelelse', 'teknik', 'besked']
    .map(id => document.getElementById(id)).filter(Boolean);
  const allLinks = [...document.querySelectorAll('.navlinks a[href^="#"], .mobile a[href^="#"]')];
  const spy = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        allLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
      }
    });
  }, { rootMargin: '-25% 0px -65% 0px' });
  spyTargets.forEach(t => spy.observe(t));

  /* ---------- motoren ---------- */
  const scenes = [...document.querySelectorAll('[data-scene]')];
  const assemble = document.querySelector('.assemble');
  const steps = assemble ? [...assemble.querySelectorAll('.step')] : [];
  const dots = assemble ? [...assemble.querySelectorAll('.step-dots i')] : [];
  const nav = document.getElementById('nav');
  const bar = document.getElementById('bar');

  let vh = innerHeight;

  /* Manifestet er pinnet på store skærme og en almindelig sektion på små.
     CSS afpinner den, og her skifter scenetypen med, så --p stadig fejer. */
  function applySceneModes() {
    document.querySelectorAll('[data-narrow-view]').forEach(s => {
      s.dataset.scene = isNarrow() ? 'view' : 'pin';
    });
  }

  function measure() {
    vh = innerHeight;
    applySceneModes();
    for (const s of scenes) {
      const r = s.getBoundingClientRect();
      s._top = r.top + scrollY;
      s._h = s.offsetHeight;
    }
  }

  function frame() {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 10);
    const doc = document.documentElement;
    bar.style.width = (y / Math.max(1, doc.scrollHeight - doc.clientHeight) * 100) + '%';

    for (const s of scenes) {
      let p;
      if (s.dataset.scene === 'pin') {
        p = clamp((y - s._top) / Math.max(1, s._h - vh), 0, 1);
      } else {
        // progressionen for elementet der rejser op gennem viewporten
        p = clamp((y + vh - s._top) / (vh + s._h), 0, 1);
      }
      if (Math.abs((s._p ?? -1) - p) > 0.0004) {
        s._p = p;
        s.style.setProperty('--p', p.toFixed(4));
      }
    }

    // trinskift: panelet retter sig ud over første tredjedel, derefter tager
    // de fire billedtekster en fjerdedel af resten hver
    if (assemble && assemble._p !== undefined) {
      const active = clamp(Math.floor(assemble._p * 4.4), 0, 3);
      if (assemble._active !== active) {
        assemble._active = active;
        steps.forEach((el, i) => el.classList.toggle('on', i === active));
        dots.forEach((el, i) => el.classList.toggle('on', i <= active));
      }
    }

    requestAnimationFrame(frame);
  }

  /* pegertilt på 3d-panelet, kun desktop, oven på scroll-positionen */
  const visual = document.querySelector('.assemble-visual');
  const panel = document.querySelector('.panel3d');
  if (visual && panel && !reduced && matchMedia('(pointer: fine)').matches) {
    visual.addEventListener('mousemove', e => {
      const r = visual.getBoundingClientRect();
      panel.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5) * 7);
      panel.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5) * 7);
    });
    visual.addEventListener('mouseleave', () => {
      panel.style.setProperty('--mx', 0);
      panel.style.setProperty('--my', 0);
    });
  }

  /* ---------- tilmelding: ingen server, så feltet bygger en mailto ---------- */
  const form = document.getElementById('signup');
  if (form) {
    const note = document.getElementById('signup-note');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = (document.getElementById('email').value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) {
        note.textContent = 'Skriv en gyldig mailadresse.';
        return;
      }
      note.textContent = 'Åbner dit mailprogram. Send mailen, så er du skrevet op.';
      location.href = 'mailto:jmkq0056@gmail.com'
        + '?subject=' + encodeURIComponent('Flet launch')
        + '&body=' + encodeURIComponent('Skriv mig op til Flet: ' + v);
    });
  }

  /* mobilens URL-bjælke udløser konstant højde-resizes under scroll.
     At måle om der er dyrt og hopper. Kun en breddeændring betyder noget. */
  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth !== lastW) { lastW = innerWidth; measure(); }
    else { vh = innerHeight; }
  }, { passive: true });
  addEventListener('load', measure);
  measure();

  if (reduced) {
    // CSS låser --p på 1 og afpinner scenerne. Vis bare første trin som tekst
    steps.forEach(el => el.classList.add('on'));
  } else {
    requestAnimationFrame(frame);
  }
})();
