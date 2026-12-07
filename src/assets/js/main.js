(() => {
  // Menu mobile
  const t = document.querySelector('.menu-toggle'), nav = document.getElementById('nav'), head = document.querySelector('.site-header');
  if (t && nav) t.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    t.setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (head) head.classList.toggle('menu', open); solid();
  });

  // Menus déroulants : ouverture avec léger délai (pas de clignotement au survol), passage direct d'une rubrique à l'autre,
  // clavier (Tab, Échap), tablette (1er toucher ouvre, 2e suit le lien), accordéon sur mobile
  const desk = () => matchMedia('(min-width:1181px)').matches;
  const subs = [...document.querySelectorAll('.has-sub')];
  let openEl = null, tOpen, tClose, lastPointer = 'mouse';
  const place = el => {
    const dd = el.querySelector('.dd'); if (!dd || !desk()) return;
    dd.style.setProperty('--dd-x', '-20px');
    // Positions mesurées à l'écran, ramenées à l'échelle de la page (agrandie sur grand écran)
    const r = el.getBoundingClientRect(), z = r.width / (el.offsetWidth || r.width) || 1;
    const a = { left: r.left / z }, w = dd.offsetWidth, m = 16, vw = document.documentElement.clientWidth / z;
    let x = -20; if (a.left + x + w > vw - m) x = vw - m - w - a.left; if (a.left + x < m) x = m - a.left;
    dd.style.setProperty('--dd-x', Math.round(x) + 'px');
  };
  const setOpen = el => {
    clearTimeout(tOpen); clearTimeout(tClose);
    if (openEl === el) return;
    if (openEl) { openEl.classList.remove('open'); const a = openEl.querySelector('.dd-top'); if (a) a.setAttribute('aria-expanded', 'false'); }
    openEl = el;
    if (el) { place(el); el.classList.add('open'); const a = el.querySelector('.dd-top'); if (a) a.setAttribute('aria-expanded', 'true'); }
    if (head) { head.classList.toggle('hov', !!el && desk()); solid(); }
  };
  const typing = el => el && el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
  subs.forEach(el => {
    el.addEventListener('pointerenter', e => {
      lastPointer = e.pointerType; if (!desk() || e.pointerType === 'touch') return;
      clearTimeout(tClose); clearTimeout(tOpen);
      if (openEl && openEl !== el) setOpen(el); else tOpen = setTimeout(() => setOpen(el), 110);
    });
    el.addEventListener('pointerleave', e => {
      if (!desk() || e.pointerType === 'touch') return;
      clearTimeout(tOpen); if (typing(el)) return;
      tClose = setTimeout(() => { if (openEl === el) setOpen(null); }, 260);
    });
    el.addEventListener('focusin', () => { if (desk()) setOpen(el); });
    el.addEventListener('focusout', e => { if (desk() && !el.contains(e.relatedTarget)) setTimeout(() => { if (openEl === el && !el.contains(document.activeElement)) setOpen(null); }, 0); });
    const top = el.querySelector('.dd-top');
    if (top) top.addEventListener('click', e => { if (desk() && lastPointer === 'touch' && openEl !== el) { e.preventDefault(); setOpen(el); } });
    const tg = el.querySelector('.sub-tg');
    if (tg) tg.addEventListener('click', () => {
      const open = !el.classList.contains('open');
      subs.forEach(x => { if (x !== el) { x.classList.remove('open'); const b = x.querySelector('.sub-tg'); if (b) b.setAttribute('aria-expanded', 'false'); } });
      el.classList.toggle('open', open); tg.setAttribute('aria-expanded', String(open)); openEl = open ? el : null;
    });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openEl && desk()) { const a = openEl.querySelector('.dd-top'); setOpen(null); if (a) a.focus(); } });
  document.addEventListener('pointerdown', e => { if (openEl && desk() && !openEl.contains(e.target)) setOpen(null); });
  const placeAll = () => subs.forEach(place); placeAll();
  addEventListener('resize', placeAll); if (document.fonts) document.fonts.ready.then(placeAll);
  // Un lien d'ancre dans un menu ferme le menu (même page)
  document.querySelectorAll('.dd a[href*="#"]').forEach(a => a.addEventListener('click', () => { setOpen(null); if (t && nav && nav.classList.contains('open')) t.click(); }));

  // En-tête transparent sur le héros de l'accueil : devient blanc au défilement ou à l'ouverture d'un menu
  function solid() { if (head && head.classList.contains('over')) { head.classList.toggle('scrolled', scrollY > 40); head.classList.toggle('solid', scrollY > 40 || head.classList.contains('menu') || head.classList.contains('hov')); } }
  addEventListener('scroll', solid, { passive: true }); solid();

  // Héros : photos de chantier en fondu enchaîné
  const bg = document.querySelector('.hero-bg');
  if (bg && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const imgs = [...bg.querySelectorAll('img')], bars = [...document.querySelectorAll('.hero-prog i')];
    const num = document.querySelector('.hero-prog .n'), cap = document.querySelector('.hero-cap');
    const first = { cap: cap ? cap.querySelector('b').textContent : '', lieu: cap ? cap.querySelector('span').textContent : '' };
    let cur = 0;
    const load = () => imgs.forEach(im => { if (im.dataset.src) { const so = im.parentElement.querySelector('source[data-srcset]'); if (so) so.srcset = so.dataset.srcset; im.srcset = im.dataset.srcset; im.src = im.dataset.src; delete im.dataset.src; } });
    if (document.readyState === 'complete') setTimeout(load, 400); else addEventListener('load', () => setTimeout(load, 400));
    const go = () => {
      if (document.hidden) return;
      const nx = (cur + 1) % imgs.length, im = imgs[nx];
      if (im.dataset.src || !im.complete || !im.naturalWidth) return;
      const old = imgs[cur]; old.classList.add('out');
      im.classList.remove('out'); im.classList.add('on');
      setTimeout(() => old.classList.remove('on', 'out'), 1900);
      bars.forEach((b, k) => { b.classList.toggle('on', k === nx); });
      if (num) num.textContent = String(nx + 1).padStart(2, '0');
      if (cap) { cap.classList.add('fade'); setTimeout(() => { cap.querySelector('b').textContent = nx ? im.dataset.cap : first.cap; cap.querySelector('span').textContent = nx ? im.dataset.lieu : first.lieu; cap.classList.remove('fade'); }, 600); }
      cur = nx;
    };
    if (imgs.length > 1) setInterval(go, 6500);
  }

  // Bouton WhatsApp : apparaît une fois le haut de page passé, s'efface au-dessus de l'appel final et du pied de page
  const wa = document.querySelector('.wa-float');
  if (wa) {
    const hidden = new Set();
    const upd = () => wa.classList.toggle('show', scrollY > Math.min(innerHeight * .7, 600) && !hidden.size);
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? hidden.add(e.target) : hidden.delete(e.target)); upd(); });
      document.querySelectorAll('.cta, .site-footer').forEach(el => io.observe(el));
    }
    addEventListener('scroll', upd, { passive: true }); upd();
  }

  // Apparitions au défilement : titres qui se dévoilent, photos en rideau, grilles en cascade
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('main h2').forEach(h => { if (!h.closest('.hero, .page-hero, .cta')) h.classList.add('rv-h'); });
    document.querySelectorAll('.w .ph, .story-ph, .pool-ph a, .strip a, .fig').forEach(p => p.classList.add('rv-img'));
    document.querySelectorAll('.index, .works, .steps, .points, .trades, .strip, .journal, .quotes, .bax-list, .ticks, .tales, .vtiles, .mcards, .grid').forEach(g =>
      [...g.children].forEach((c, i) => { c.style.setProperty('--d', Math.min(i, 8) * 90 + 'ms'); if (!c.classList.contains('reveal') && !c.classList.contains('rv-img')) c.classList.add('rv-c'); }));
  }
  const els = document.querySelectorAll('.reveal, .rv-h, .rv-img, .rv-c');
  const show = el => { el.classList.add('in'); if (el.classList.contains('rv-img')) setTimeout(() => el.classList.remove('rv-img', 'in'), 2200 + (parseInt(el.style.getPropertyValue('--d')) || 0)); };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => io.observe(el));
  } else els.forEach(show);

  // Filtres (réalisations, journal)
  const hashFilter = () => { const m = location.hash.match(/^#f-([a-z-]+)/); if (!m) return; const bt = document.querySelector(`[data-filters] button[data-f="${m[1]}"]`); if (bt) { bt.click(); bt.closest('[data-filters]').scrollIntoView({ block: 'start' }); } };
  setTimeout(hashFilter, 0); addEventListener('hashchange', hashFilter);
  document.querySelectorAll('[data-filters]').forEach(group => {
    const target = document.getElementById(group.dataset.filters);
    group.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      group.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      const f = b.dataset.f;
      target.querySelectorAll('[data-m]').forEach(it => {
        it.hidden = !(f === 'all' || it.dataset.m.split(' ').includes(f));
      });
    });
  });

  // Avant / après
  document.querySelectorAll('.ba input').forEach(r => {
    const ba = r.closest('.ba'), a = ba.querySelector('.after-img'), h = ba.querySelector('.handle');
    const set = () => { a.style.clipPath = `inset(0 0 0 ${r.value}%)`; h.style.left = r.value + '%'; };
    r.addEventListener('input', set); set();
  });

  // Avant / après géant : choix du chantier + balayage de démonstration à la première apparition
  const bax = document.querySelector('.bax-ba');
  if (bax) {
    const range = bax.querySelector('input'), before = bax.querySelector('.bimg'), after = bax.querySelector('.after-img img');
    const srcset = p => /^\/assets\/photos\/[\w-]+\.(jpg|webp)$/.test(p) ? `${p.replace(/\.(jpg|webp)$/, '-800.$1')} 800w, ${p} 1600w` : '';
    const setV = v => { range.value = v; range.dispatchEvent(new Event('input')); };
    let sweeping = false;
    const sweep = () => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      sweeping = true; const t0 = performance.now(), D = 2400;
      const keys = [50, 18, 82, 50];
      const step = now => {
        if (!sweeping) return;
        const p = Math.min(1, (now - t0) / D), seg = Math.min(2, Math.floor(p * 3)), lp = p * 3 - seg;
        const e = lp < .5 ? 2 * lp * lp : 1 - Math.pow(-2 * lp + 2, 2) / 2;
        setV(keys[seg] + (keys[seg + 1] - keys[seg]) * e);
        if (p < 1) requestAnimationFrame(step); else sweeping = false;
      };
      requestAnimationFrame(step);
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => range.addEventListener(ev, () => { sweeping = false; }, { passive: true }));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); setTimeout(sweep, 500); } }, { threshold: .55 });
      io.observe(bax);
    }
    document.querySelectorAll('.bax-list button').forEach(btn => btn.addEventListener('click', () => {
      if (btn.classList.contains('on')) return;
      document.querySelectorAll('.bax-list button').forEach(x => { x.classList.toggle('on', x === btn); x.setAttribute('aria-pressed', x === btn); });
      bax.classList.add('swap');
      const pre = [new Image(), new Image()]; let n = 0;
      const done = () => { if (++n < 2) return;
        before.src = btn.dataset.avant; before.srcset = srcset(btn.dataset.avant); before.alt = 'Avant : ' + btn.dataset.titre;
        after.src = btn.dataset.apres; after.srcset = srcset(btn.dataset.apres); after.alt = 'Après : ' + btn.dataset.titre;
        setV(50); setTimeout(() => { bax.classList.remove('swap'); setTimeout(sweep, 350); }, 60);
      };
      pre[0].onload = pre[0].onerror = done; pre[1].onload = pre[1].onerror = done;
      pre[0].src = btn.dataset.avant; pre[1].src = btn.dataset.apres;
    }));
  }

  // Vérificateur : « votre commune est-elle dans notre secteur ? » (base adresse nationale, geo.api.gouv.fr)
  document.querySelectorAll('.zcheck').forEach(f => {
    const inp = f.querySelector('input'), ul = f.querySelector('.zc-sugg'), res = f.querySelector('.zc-res');
    const B = { lat: +f.dataset.lat, lng: +f.dataset.lng }, R = +f.dataset.r, pages = JSON.parse(f.dataset.pages || '{}');
    const km = (la, lo) => { const r = Math.PI / 180, a = Math.sin((la - B.lat) * r / 2) ** 2 + Math.cos(B.lat * r) * Math.cos(la * r) * Math.sin((lo - B.lng) * r / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(a))); };
    let list = [], sel = -1, timer, ctrl;
    const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[-']/g, ' ').trim();
    const rank = (c, q) => { const n = norm(c.nom), m = norm(q), near = km(c.lat, c.lng) <= R + 15;
      return n === m && near ? 0 : n.startsWith(m) && near ? 1 : n === m ? 2 : 3; };
    const esc = s => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const close = () => { ul.hidden = true; sel = -1; inp.setAttribute('aria-expanded', 'false'); };
    const show = c => {
      close(); inp.value = c.nom; const d = km(c.lat, c.lng), page = pages[c.nom];
      const tel = `<a href="tel:${f.dataset.tel}">${f.dataset.telAff}</a>`;
      if (d <= R) { res.className = 'zc-res ok'; res.innerHTML = `<b>Oui !</b> ${esc(c.nom)} est à environ ${d} km de Quissac : nous intervenons chez vous. ${page ? `<a href="${page}">Nos travaux à ${esc(c.nom)}</a> · ` : ''}<a href="/contact/">Demander un devis</a>`; }
      else if (d <= R + 15) { res.className = 'zc-res lim'; res.innerHTML = `${esc(c.nom)} est à environ ${d} km, en limite de notre secteur. Appelez-nous au ${tel} : selon le projet, nous pouvons venir.`; }
      else { res.className = 'zc-res out'; res.innerHTML = `${esc(c.nom)} est à environ ${d} km de Quissac, en dehors de notre secteur de ${R} km. Pour un projet important, appelez-nous quand même au ${tel}.`; }
    };
    const render = () => {
      ul.innerHTML = list.map((c, i) => `<li role="option" aria-selected="${i === sel}" data-i="${i}">${esc(c.nom)}<span>${c.cp} · ${km(c.lat, c.lng)} km</span></li>`).join('');
      ul.hidden = !list.length; inp.setAttribute('aria-expanded', String(!!list.length));
    };
    const search = async q => {
      if (ctrl) ctrl.abort(); ctrl = new AbortController();
      try {
        const r = await fetch(`https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}&codeRegion=76&fields=nom,centre,codesPostaux&boost=population&limit=8`, { signal: ctrl.signal });
        const data = await r.json();
        list = data.filter(c => c.centre).map(c => ({ nom: c.nom, cp: (c.codesPostaux || [''])[0], lat: c.centre.coordinates[1], lng: c.centre.coordinates[0] }))
          .sort((a, b) => rank(a, q) - rank(b, q) || km(a.lat, a.lng) - km(b.lat, b.lng)).slice(0, 6);
        sel = -1; render();
        if (!list.length) { res.className = 'zc-res out'; res.textContent = 'Aucune commune trouvée. Vérifiez l’orthographe, ou appelez-nous.'; }
      } catch (e) { if (e.name !== 'AbortError') { res.className = 'zc-res out'; res.innerHTML = `Recherche indisponible pour le moment : appelez-nous au <a href="tel:${f.dataset.tel}">${f.dataset.telAff}</a>.`; } }
    };
    inp.addEventListener('input', () => { clearTimeout(timer); res.className = 'zc-res'; res.textContent = ''; const q = inp.value.trim(); if (q.length < 2) { list = []; render(); return; } timer = setTimeout(() => search(q), 220); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' && list.length) { e.preventDefault(); sel = (sel + 1) % list.length; render(); }
      else if (e.key === 'ArrowUp' && list.length) { e.preventDefault(); sel = (sel - 1 + list.length) % list.length; render(); }
      else if (e.key === 'Escape') close();
    });
    ul.addEventListener('mousedown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); show(list[+li.dataset.i]); } });
    f.addEventListener('submit', async e => { e.preventDefault(); if (sel >= 0) return show(list[sel]); if (!list.length && inp.value.trim().length > 1) await search(inp.value.trim()); if (list.length) show(list[0]); });
    inp.addEventListener('blur', () => setTimeout(close, 150));
  });

  // Carte du secteur (OpenStreetMap via Leaflet) : cercle de 50 km + communes cliquables
  const zm = document.getElementById('zone-map');
  const initMap = () => {
    if (!zm || !window.L || zm.dataset.ok) return; zm.dataset.ok = 1;
    const base = JSON.parse(zm.dataset.base), R = +zm.dataset.r * 1000, pts = JSON.parse(zm.dataset.points);
    const map = L.map(zm, { scrollWheelZoom: false, zoomSnap: .25 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
    const dLa = R / 111320, dLo = R / (111320 * Math.cos(base[0] * Math.PI / 180));
    map.fitBounds([[base[0] - dLa, base[1] - dLo], [base[0] + dLa, base[1] + dLo]], { padding: [10, 10] });
    L.circle(base, { radius: R, color: '#7E1C2B', weight: 2, fillColor: '#7E1C2B', fillOpacity: .07 }).addTo(map);
    pts.forEach(p => {
      const m = L.circleMarker(p.p, { radius: p.b ? 10 : 7, color: '#fff', weight: 2.5, fillColor: p.b ? '#0B0B0C' : '#7E1C2B', fillOpacity: 1 }).addTo(map);
      m.bindTooltip(p.b ? 'Quissac · notre base' : p.n, { direction: 'top', offset: [0, -8], className: 'ztip' + (p.b ? ' base' : ''), permanent: !!p.b });
      m.bindPopup(`<b>${p.n}</b>${p.b ? 'Notre base' : `À environ ${p.k} km de Quissac`}<br><a href="${p.u}">Voir la page →</a>`);
    });
    zm.addEventListener('click', () => map.scrollWheelZoom.enable(), { once: true });
  };
  if (zm) { if (window.L) initMap(); else addEventListener('load', initMap); }

  // Demande de devis guidée (4 étapes, récapitulatif en direct, photos compressées, solution de repli WhatsApp / e-mail)
  const form = document.getElementById('devis');
  if (form) {
    const steps = [...form.querySelectorAll('.wz-step')], prog = [...form.querySelectorAll('.wz-prog li')], bar = form.querySelector('.wz-bar i');
    const prev = form.querySelector('.wz-prev'), nextB = form.querySelector('.wz-next'), send = form.querySelector('.wz-send');
    const st = form.querySelector('.form-status'), $ = s => form.querySelector(s);
    const HINTS = { 'renovation': ['Ouvrir un mur porteur', 'Reprise de plancher', 'Rénovation de voûte'], 'salles-de-bain': ["Douche à l'italienne", 'Pose de faïence', 'Salle de bain complète'], 'toitures-genoises': ['Tuiles à reprendre', 'Génoise abîmée', 'Fuite de toiture'], 'terrasses-exterieurs': ['Terrasse en pierre', 'Escalier extérieur', 'Dalle béton'], 'piscines': ['Piscine neuve', 'Margelles et plage', 'Pool-house'], 'construction-extension': ['Extension de maison', 'Garage', 'Dalle et fondations'], 'murs-clotures': ['Mur de clôture', 'Mur de soutènement', 'Piliers de portail'], 'enduits-facades': ['Enduit à la chaux', 'Enduit monocouche', 'Rejointoiement de pierres'] };
    let cur = 0; const photos = [];
    const val = n => (form.elements[n] && form.elements[n].value || '').trim();
    const travaux = () => [...form.querySelectorAll('input[name=travaux]:checked')];
    const recap = (k, v) => { const d = document.querySelector(`.recap [data-r="${k}"]`); if (d) { d.textContent = v || '—'; d.classList.toggle('set', !!v); } };
    const refresh = () => {
      recap('travaux', travaux().map(i => i.value).join(', '));
      recap('commune', val('commune'));
      recap('delai', (form.querySelector('input[name=delai]:checked') || {}).value);
      recap('photos', photos.length ? `${photos.length} photo${photos.length > 1 ? 's' : ''}` : '');
    };
    const go = i => {
      cur = Math.max(0, Math.min(steps.length - 1, i));
      steps.forEach((s, k) => s.classList.toggle('on', k === cur));
      prog.forEach((p, k) => { p.classList.toggle('on', k === cur); p.classList.toggle('done', k < cur); });
      bar.style.width = ((cur + 1) / steps.length * 100) + '%';
      prev.hidden = cur === 0; form.classList.toggle('last', cur === steps.length - 1);
      if (cur === 2) hints();
      const top = form.getBoundingClientRect().top + scrollY - 110; if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
      const f = steps[cur].querySelector('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea'); if (f && cur > 0 && matchMedia('(pointer:fine)').matches) setTimeout(() => f.focus({ preventScroll: true }), 350);
    };
    const err = (show) => { const e = steps[cur].querySelector('.wz-err'); if (e) e.hidden = !show; };
    const ok = () => {
      if (cur === 0) return travaux().length > 0;
      if (cur === 1) return val('commune').length > 1;
      if (cur === 2) return val('message').length >= 8;
      return val('nom') && val('tel').replace(/\D/g, '').length >= 9 && form.elements.rgpd.checked;
    };
    nextB.addEventListener('click', () => { if (!ok()) return err(true); err(false); go(cur + 1); });
    prev.addEventListener('click', () => { err(false); go(cur - 1); });
    form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && cur < steps.length - 1) { e.preventDefault(); nextB.click(); } });
    form.addEventListener('change', () => { refresh(); err(false); });
    form.addEventListener('input', refresh);
    prog.forEach((p, k) => { p.style.cursor = 'pointer'; p.addEventListener('click', () => { if (k < cur) go(k); }); });

    // Idées de départ selon les travaux choisis
    const hints = () => {
      const box = $('.wz-hints'); const list = [...new Set(travaux().flatMap(i => HINTS[i.dataset.slug] || []))].slice(0, 6);
      box.innerHTML = list.map(h => `<button type="button">${h}</button>`).join('');
    };
    $('.wz-hints').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const t = $('#message'); t.value = (t.value ? t.value.replace(/\s*$/, '') + '\n' : '') + b.textContent + ' : '; t.focus(); b.remove(); refresh(); });

    // Commune : distance depuis Quissac (base officielle des communes)
    const zone = $('.wz-zone'); let zt;
    const B = { lat: +form.dataset.lat, lng: +form.dataset.lng }, R = +form.dataset.r;
    const km = (la, lo) => { const r = Math.PI / 180, a = Math.sin((la - B.lat) * r / 2) ** 2 + Math.cos(B.lat * r) * Math.cos(la * r) * Math.sin((lo - B.lng) * r / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(a))); };
    $('#commune').addEventListener('input', () => {
      clearTimeout(zt); zone.className = 'wz-zone'; zone.textContent = ''; const q = val('commune'); if (q.length < 3) return;
      zt = setTimeout(async () => {
        try {
          const d = await fetch(`https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}&codeRegion=76&fields=nom,centre&boost=population&limit=5`).then(r => r.json());
          const n = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
          const c = d.find(x => n(x.nom) === n(q)) || (d[0] && n(d[0].nom).startsWith(n(q)) ? d[0] : null); if (!c || !c.centre) return;
          const k = km(c.centre.coordinates[1], c.centre.coordinates[0]);
          if (k <= R) { zone.className = 'wz-zone ok'; zone.textContent = `✓ ${c.nom} est dans notre secteur, à environ ${k} km de Quissac.`; }
          else if (k <= R + 15) { zone.className = 'wz-zone lim'; zone.textContent = `${c.nom} est en limite de notre secteur (${k} km) : envoyez quand même, nous vous dirons si nous pouvons venir.`; }
          else { zone.className = 'wz-zone out'; zone.textContent = `${c.nom} est à environ ${k} km, au-delà de nos ${R} km. Pour un projet important, appelez-nous.`; }
        } catch (e) { }
      }, 350);
    });

    // Photos : réduites dans le navigateur avant l'envoi (1600 px, JPEG)
    const drop = $('.wz-drop'), file = drop.querySelector('input'), thumbs = $('.wz-thumbs');
    const shrink = f => new Promise(res => {
      const img = new Image(), u = URL.createObjectURL(f);
      img.onload = () => { const s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', .8)); };
      img.onerror = () => { URL.revokeObjectURL(u); res(null); }; img.src = u;
    });
    const drawThumbs = () => { thumbs.innerHTML = photos.map((p, i) => `<div class="wz-th"><img src="${p.data}" alt="Photo ${i + 1}"><button type="button" data-i="${i}" aria-label="Retirer la photo ${i + 1}">×</button></div>`).join(''); refresh(); };
    const addFiles = async fl => { for (const f of [...fl].filter(f => f.type.startsWith('image/')).slice(0, 4 - photos.length)) { const d = await shrink(f); if (d) photos.push({ name: (f.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg', data: d }); } drawThumbs(); file.value = ''; };
    file.addEventListener('change', () => addFiles(file.files));
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
    thumbs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { photos.splice(+b.dataset.i, 1); drawThumbs(); } });

    // Envoi
    const summary = () => [`Demande de devis via le site`, `Travaux : ${travaux().map(i => i.value).join(', ')}`, `Commune : ${val('commune')}`, `Délai : ${(form.querySelector('input[name=delai]:checked') || {}).value || ''}`, `Projet : ${val('message')}`, `Nom : ${val('nom')}`, `Téléphone : ${val('tel')}`, val('email') ? `E-mail : ${val('email')}` : '', `Rappel : ${(form.querySelector('input[name=rappel]:checked') || {}).value || ''}`].filter(Boolean).join('\n');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!ok()) return err(true);
      st.className = 'form-status'; send.disabled = true; send.textContent = 'Envoi…';
      const data = Object.fromEntries(new FormData(form));
      delete data.travaux; data.travaux = travaux().map(i => i.value).join(', ');
      data.rgpd = form.elements.rgpd.checked; data.zone = zone.textContent;
      data.photos = photos.map(p => ({ name: p.name, data: p.data.split(',')[1] }));
      try {
        const r = await fetch('/api/devis', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!r.ok) throw new Error();
        form.querySelector('.wz-name').textContent = val('nom') ? ' ' + val('nom').split(' ')[0] : '';
        form.querySelector('.wz-done').hidden = false; form.classList.add('sent');
        const ds = document.querySelector('.devis-side .recap'); if (ds) ds.querySelector('.recap-k').textContent = 'Demande envoyée ✓';
        scrollTo({ top: form.getBoundingClientRect().top + scrollY - 110, behavior: 'smooth' });
      } catch {
        const txt = encodeURIComponent(summary());
        st.innerHTML = `L’envoi automatique n’a pas abouti. Envoyez votre demande en un clic : <a href="https://wa.me/${form.dataset.wa}?text=${txt}" target="_blank" rel="noopener">par WhatsApp</a>${photos.length ? ' (vous pourrez y joindre vos photos)' : ''}, <a href="mailto:${form.dataset.mail}?subject=${encodeURIComponent('Demande de devis')}&body=${txt}">par e-mail</a>, ou appelez le <a href="tel:${form.dataset.tel}">${form.dataset.telAff}</a>.`;
        st.classList.add('err');
      }
      send.disabled = false; send.textContent = 'Envoyer ma demande';
    });
    go(0); refresh();
  }
})();

// Agrandissement des photos de chantier, avec navigation dans la galerie du projet
(() => {
  const imgs = document.querySelectorAll('.w .ph:not(.ba) > img, .w .ba .after-img img, .story-ph img, .fig img, .page-hero .ph img, .hero .ph img');
  if (!imgs.length) return;
  const box = document.createElement('div');
  box.className = 'lb'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.hidden = true;
  box.innerHTML = '<button class="lb-x" aria-label="Fermer">×</button><button class="lb-p" aria-label="Photo précédente">‹</button><figure><img alt=""><figcaption></figcaption></figure><button class="lb-n" aria-label="Photo suivante">›</button>';
  document.body.appendChild(box);
  const im = box.querySelector('img'), cap = box.querySelector('figcaption'), prev = box.querySelector('.lb-p'), next = box.querySelector('.lb-n');
  let list = [], idx = 0, title = '';
  const show = () => { im.src = list[idx]; cap.textContent = title + (list.length > 1 ? `  ·  ${idx + 1} / ${list.length}` : ''); prev.hidden = next.hidden = list.length < 2; };
  const open = (srcs, start, t) => { list = srcs; idx = Math.max(0, start); title = t || ''; show(); box.hidden = false; document.body.style.overflow = 'hidden'; box.querySelector('.lb-x').focus(); };
  const close = () => { box.hidden = true; document.body.style.overflow = ''; };
  const step = d => { idx = (idx + d + list.length) % list.length; show(); };
  imgs.forEach(i => {
    i.style.cursor = 'zoom-in';
    i.addEventListener('click', e => {
      const card = i.closest('[data-gal]'); const src = i.getAttribute('src');
      if (card) { const g = JSON.parse(card.dataset.gal); open(g, g.indexOf(src), card.dataset.t); }
      else open([src], 0, i.alt);
    });
  });
  prev.addEventListener('click', e => { e.stopPropagation(); step(-1); });
  next.addEventListener('click', e => { e.stopPropagation(); step(1); });
  box.addEventListener('click', e => { if (e.target === box || e.target.classList.contains('lb-x')) close(); });
  document.addEventListener('keydown', e => { if (box.hidden) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  let x0 = null; box.addEventListener('touchstart', e => x0 = e.touches[0].clientX, { passive: true });
  box.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); x0 = null; });
})();
