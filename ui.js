// Tout ce qui marche sans 3D : apparitions, navigation, démos.
(() => {
  // écran de chargement : la page reste inerte derrière lui ; city.js le fait avancer puis le retire
  const veil = document.getElementById('loading'), behind = [...document.querySelectorAll('main, #hud')];
  behind.forEach(el => el.inert = true);
  const late = setTimeout(() => { document.getElementById('skip').hidden = false; }, 25000);
  window.boot = {
    set(p) {
      const n = Math.round(p * 100);
      document.getElementById('loadPct').textContent = n + ' %';
      veil.querySelector('.gauge').setAttribute('aria-valuenow', n);
      veil.querySelector('.gauge i').style.width = n + '%';
    },
    done() {
      if (!veil.isConnected || veil.classList.contains('done')) return;
      clearTimeout(late); behind.forEach(el => el.inert = false);
      veil.classList.add('done'); setTimeout(() => veil.remove(), 500);
    }
  };
  document.getElementById('skip').addEventListener('click', window.boot.done);
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('in', e.isIntersecting)), { threshold: .2 });
  $$('.poster, .turn').forEach(el => io.observe(el));

  // la progression de la réparation suit le défilement : 0 en haut, 1 avant le dernier écran
  const state = window.world = { p: 0, station: -1, paused: false };
  const stops = $$('.stop'), names = ['Panne générale', 'On rebranche', 'Ça redémarre', 'Ça reverdit', 'Vivant'];
  function measure() {
    const max = $('#fin').offsetTop - innerHeight * .4;
    state.p = Math.max(0, Math.min(1, scrollY / Math.max(1, max)));
    const mid = scrollY + innerHeight * .55;
    let at = -1; stops.forEach((s, i) => { if (mid >= s.offsetTop && mid < s.offsetTop + s.offsetHeight) at = i; });
    state.station = at;
    // position continue entre les quartiers, pour la caméra
    const keys = [0, ...stops.map(s => s.offsetTop + s.offsetHeight * .5 - innerHeight * .5), $('#fin').offsetTop];
    let i = 0; while (i < keys.length - 2 && scrollY > keys[i + 1]) i++;
    state.at = i + Math.max(0, Math.min(1, (scrollY - keys[i]) / Math.max(1, keys[i + 1] - keys[i])));
    $('#pct').textContent = Math.round(state.p * 100) + ' %';
    $('#fill').style.width = state.p * 100 + '%';
    $('#state').textContent = names[Math.min(4, state.p * 5 | 0)];
    document.body.classList.toggle('fixed', state.p > .42);
    document.body.classList.toggle('broken', state.p <= .42);
    document.documentElement.style.setProperty('--broken', Math.max(0, 1 - state.p * 2.2).toFixed(2));
    $$('#stops button').forEach((b, k) => k === at ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  }
  addEventListener('scroll', measure, { passive: true });
  addEventListener('resize', measure);
  measure();

  function go(id) {
    const el = document.getElementById(id);
    const y = id === 'top' ? 0 : el.offsetTop + (el.offsetHeight - innerHeight) * .6;
    scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  $$('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  $$('#popups button').forEach(b => b.addEventListener('click', () => b.parentElement.classList.add('gone')));

  // un téléphone se reconnaît à son écran, même tourné ; tout le reste a droit à la tablette
  const tablet = () => Math.min(screen.width, screen.height) >= 600;
  function fit() {
    const box = $('#demo .frame'), view = $('#screen'), f = view.querySelector('iframe');
    if (!f) return;
    box.classList.toggle('tab', tablet());
    if (!tablet()) { view.style.cssText = f.style.cssText = ''; return; }
    const upright = matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth;
    const [w, h] = upright ? [820, 1100] : [1180, 760];
    const bar = $('#demo .bar').offsetHeight || 63;
    const k = Math.min(1, (innerWidth * .96 - 40) / w, (innerHeight * .95 - bar - 40) / h);
    view.style.width = w * k + 'px'; view.style.height = h * k + 'px';
    f.style.width = w + 'px'; f.style.height = h + 'px'; f.style.transform = `scale(${k})`;
  }
  addEventListener('resize', fit);

  let opener = null;
  function open(btn) {
    opener = btn;
    const src = btn.dataset.demo, f = document.createElement('iframe');
    f.src = src; f.title = btn.dataset.title; f.allow = 'fullscreen';
    $('#screen').replaceChildren(f);
    $('#demoTitle').textContent = btn.dataset.title; 
    $('#demo').hidden = false; document.body.classList.add('locked'); state.paused = true;
    fit();
    $('#demoClose').focus({ preventScroll: true });
  }
  function close() {
    if ($('#demo').hidden) return;
    $('#demo').hidden = true; $('#screen').replaceChildren(); document.body.classList.remove('locked'); state.paused = false;
    opener?.focus({ preventScroll: true });
  }
  $$('[data-demo]').forEach(b => b.addEventListener('click', () => open(b)));
  $('#demoClose').addEventListener('click', close);
  $('#demo').addEventListener('click', e => { if (e.target.id === 'demo') close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
})();
