(() => {
  'use strict';
  const C = window.SHOP || { base: '/', free: 0 };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const tk = n => '৳' + Math.round(n).toLocaleString('en-US');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const fbq = (...a) => { try { if (window.fbq) window.fbq(...a); } catch (e) {} };
  const ICON = {
    x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    minus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m5 12 5 5 9-10"/></svg>',
    bag: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>'
  };

  // ---------- Bangla text: never letter-spaced ----------
  const BN = /[ঀ-৿]/;
  const fixBn = (root = document.body) => {
    $$('h1,h2,h3,strong,em,b,a,span,p,small,button,li,summary', root).forEach(el => {
      if (el.children.length > 3) return;
      if (BN.test(el.textContent || '')) el.classList.add('bn');
    });
  };

  // ---------- Toast ----------
  let tt;
  const toast = (msg) => {
    const t = $('#toast'); if (!t) return;
    t.innerHTML = ICON.check + '<span>' + esc(msg) + '</span>';
    t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400);
  };

  // ---------- Panels (menu, cart, filters, mobile search) ----------
  const scrim = $('#scrim');
  let openEl = null;
  const open = (id) => {
    const el = document.getElementById(id); if (!el) return;

    close();
    el.hidden = false; scrim.hidden = false;
    requestAnimationFrame(() => { el.classList.add('on'); scrim.classList.add('on'); });
    document.body.style.overflow = 'hidden'; openEl = el;
    if (id === 'cart') renderCart();
    if (id === 'sbox') setTimeout(() => $('input', el)?.focus(), 80);
  };
  const close = () => {
    if (!openEl) return;
    const el = openEl; openEl = null;
    el.classList.remove('on'); scrim.classList.remove('on');
    document.body.style.overflow = '';
    setTimeout(() => { if (!el.classList.contains('on')) { if (el.id !== 'filters') el.hidden = true; scrim.hidden = true; } }, 420);
  };
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); open(o.dataset.open); return; }
    if (e.target.closest('[data-close]') || e.target === scrim) close();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  // ---------- Header shadow on scroll ----------
  const hdr = $('#hdr');
  const onScroll = () => { if (hdr) hdr.classList.toggle('scrolled', window.scrollY > 10); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // ---------- Live search suggestions ----------
  const sIn = $('#srchIn'), sug = $('#sugg');
  if (sIn && sug) {
    let st, last = '';
    sIn.addEventListener('input', () => {
      clearTimeout(st);
      const q = sIn.value.trim();
      if (q.length < 2) { sug.hidden = true; return; }
      st = setTimeout(async () => {
        if (q === last) return; last = q;
        try {
          const r = await fetch(C.base + 'api/search?q=' + encodeURIComponent(q)); const d = await r.json();
          if (sIn.value.trim() !== q) return;
          sug.innerHTML = d.length ? d.map(p => `<a href="${esc(p.url)}"><img src="${esc(p.img)}" alt="" width="42" height="52"><span>${esc(p.name)}<small>${esc(p.cat || '')}</small></span><b>${esc(p.price)}</b></a>`).join('') + `<a class="sg-all" href="${C.base}shop?q=${encodeURIComponent(q)}">See all results</a>` : '<p style="padding:10px;margin:0;color:#777">No products found</p>';
          sug.hidden = false;
        } catch (e) {}
      }, 220);
    });
    document.addEventListener('click', e => { if (!e.target.closest('.srch')) sug.hidden = true; });
    sIn.addEventListener('focus', () => { if (sug.innerHTML && sIn.value.trim().length > 1) sug.hidden = false; });
  }

  // ---------- Mega menu: hovering a collection previews it ----------
  $$('.mm').forEach(mm => {
    const f = $('.mm-feat', mm); if (!f) return;
    const im = $('img', f), tx = $('span', f), arrow = tx.querySelector('svg') ? tx.querySelector('svg').outerHTML : '';
    const set = (src, t, href) => { if (im.getAttribute('src') !== src) { f.classList.add('sw'); setTimeout(() => { im.src = src; f.classList.remove('sw'); }, 160); } tx.innerHTML = esc(t) + ' ' + arrow; f.href = href; };
    const def = { src: f.dataset.defImg, t: f.dataset.defT, href: f.href };
    $$('.mm-col', mm).forEach(c => c.addEventListener('mouseenter', () => { const h = $('.mm-ch', c); set(h.dataset.mmImg, h.textContent, h.href); $$('.mm-col', mm).forEach(x => x.classList.toggle('hl', x === c)); }));
    mm.addEventListener('mouseleave', () => { set(def.src, def.t, def.href); $$('.mm-col', mm).forEach(x => x.classList.remove('hl')); });
  });

  // ---------- Hero slider ----------
  const ht = $('[data-hero]');
  if (ht) {
    const slides = $$('.hs', ht); const dotsBox = $('[data-hero-dots]');
    const per = () => window.innerWidth <= 900 ? 1 : 2;
    let i = 0, timer;
    const max = () => Math.max(0, slides.length - per());
    const go = (n) => {
      i = n > max() ? 0 : n < 0 ? max() : n;
      const w = slides[0].getBoundingClientRect().width + parseFloat(getComputedStyle(ht).gap || 0);
      ht.style.transform = `translateX(${-i * w}px)`;
      slides.forEach((s, k) => s.classList.toggle('in', k >= i && k < i + per()));
      if (dotsBox) $$('button', dotsBox).forEach((d, k) => d.classList.toggle('on', k === i));
    };
    const build = () => { if (!dotsBox) return; dotsBox.innerHTML = ''; for (let k = 0; k <= max(); k++) { const b = document.createElement('button'); b.setAttribute('aria-label', 'Slide ' + (k + 1)); b.onclick = () => { go(k); restart(); }; dotsBox.appendChild(b); } go(Math.min(i, max())); };
    const restart = () => { clearInterval(timer); if (slides.length > per()) timer = setInterval(() => go(i + 1), 5500); };
    $('[data-hero-next]')?.addEventListener('click', () => { go(i + 1); restart(); });
    $('[data-hero-prev]')?.addEventListener('click', () => { go(i - 1); restart(); });
    let sx = null;
    ht.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    ht.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) { go(i + (dx < 0 ? 1 : -1)); restart(); } sx = null; });
    ht.addEventListener('mouseenter', () => clearInterval(timer)); ht.addEventListener('mouseleave', restart);
    let rw; window.addEventListener('resize', () => { clearTimeout(rw); rw = setTimeout(build, 150); });
    build(); restart();
  }

  // ---------- Rails with arrows ----------
  $$('[data-rail]').forEach(r => {
    const tr = $('.rail-in', r) || r; const L = $('[data-rail-prev]', r), R = $('[data-rail-next]', r);
    const upd = () => { if (!L) return; L.classList.toggle('can', tr.scrollLeft > 5); R.classList.toggle('can', tr.scrollLeft + tr.clientWidth < tr.scrollWidth - 5); };
    L?.addEventListener('click', () => tr.scrollBy({ left: -tr.clientWidth * .9, behavior: 'smooth' }));
    R?.addEventListener('click', () => tr.scrollBy({ left: tr.clientWidth * .9, behavior: 'smooth' }));
    tr.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); upd();
  });

  if (/[?&]noanim/.test(location.search)) document.documentElement.classList.add('noanim');
  if (document.documentElement.classList.contains('noanim')) { const hv = document.querySelector('[data-hero-video]'); if (hv && hv.poster) { const im = new Image(); im.src = hv.poster; im.className = hv.className; im.alt = ''; hv.replaceWith(im); } }
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('noanim');

  // ---------- Split headings into words for a staggered rise ----------
  $$('h2.split').forEach(h => {
    if (h.dataset.sp) return; h.dataset.sp = 1;
    const words = h.textContent.trim().split(/\s+/);
    h.innerHTML = words.map((w, i) => `<span class="w"><span style="--i:${i}">${esc(w)}</span></span>`).join(' ');
  });

  // ---------- Auto-scrolling first row (one row only) ----------
  // A single slow CSS-transform marquee: the browser's compositor moves it, the page does no
  // work per frame. Runs only while the row is on screen; pauses on hover or touch.
  const railIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    const r = e.target; if (!r._rail) return;
    const on = e.isIntersecting && r.offsetParent !== null;
    if (on) r._rail.setup();
    r.classList.toggle('run', on);
  }), { rootMargin: '60px 0px' }) : null;
  const rails = [];
  $$('[data-auto]').forEach(r => {
    const tr = $('.rail-in', r); if (!tr) return;
    const kids = Array.from(tr.children);
    if (kids.length < 3 || RM || !railIO) return;
    const o = { ready: false };
    o.measure = () => { if (!o.tk) return; const half = o.tk.scrollWidth / 2; o.tk.style.setProperty('--dur', Math.max(24, half / (innerWidth < 700 ? 34 : 46)).toFixed(1) + 's'); };
    o.setup = () => {
      if (o.ready) return; o.ready = true;
      const tk = document.createElement('div'); tk.className = 'rail-track';
      kids.forEach(k => tk.appendChild(k));
      kids.forEach(k => { const c = k.cloneNode(true); c.setAttribute('aria-hidden', 'true'); $$('a,button', c).forEach(x => x.tabIndex = -1); $$('img', c).forEach(im => { im.loading = 'eager'; im.decoding = 'async'; }); tk.appendChild(c); });
      $$('img', tk).forEach(im => { im.loading = 'eager'; });
      tr.appendChild(tk); o.tk = tk; r.classList.add('marq'); o.measure();
    };
    let t; const hold = ms => { r.classList.add('hold'); clearTimeout(t); t = setTimeout(() => r.classList.remove('hold'), ms); };
    ['touchstart', 'pointerdown'].forEach(ev => tr.addEventListener(ev, () => hold(3000), { passive: true }));
    $$('.arr', r).forEach(a => a.style.display = 'none');
    r._rail = o; rails.push(o); railIO.observe(r);
  });
  let rsz; window.addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(() => rails.forEach(o => o.measure()), 200); });
  window.addEventListener('load', () => rails.forEach(o => o.measure()));

  // ---------- Trending tabs ----------
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => {
    const box = b.closest('section');
    $$('[data-tab]', box).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
    $$('.tabp', box).forEach(p => p.classList.toggle('on', p.id === b.dataset.tab));
    
  }));

  // ---------- Hero video: sound toggle + play only when visible ----------
  const hv = $('[data-hero-video]'), hs = $('[data-hero-sound]');
  if (hv) {
    hv.play?.().catch(() => {});
    new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) hv.play().catch(() => {}); else hv.pause(); })).observe(hv);
    hs?.addEventListener('click', () => {
      hv.muted = !hv.muted; hs.classList.toggle('on', !hv.muted);
      hs.innerHTML = hv.muted ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="m17 9 5 6M22 9l-5 6"/></svg>' : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
    });
  }

  // ---------- Scroll progress + gentle parallax ----------
  const prog = $('#prog'), ghost = $('.deals-ghost');
  let parQ = false, ghostOn = false;
  if (ghost && 'IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => ghostOn = e.isIntersecting)).observe(ghost);
  const par = () => {
    parQ = false;
    const h = document.documentElement.scrollHeight - innerHeight;
    if (prog) prog.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
    if (RM || !ghost || !ghostOn) return;
    const r = ghost.getBoundingClientRect(); ghost.style.setProperty('--x', ((r.top - innerHeight) * 0.25).toFixed(1) + 'px');
  };
  /* v2.1.4: parallax + progress bar removed for zero lag */

  // ---------- Category tiles: soft tilt following the cursor (PC) ----------
  if (false) $$('.cg').forEach(c => {
    c.addEventListener('mousemove', e => { const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; c.style.transform = `perspective(700px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateY(-4px)`; });
    c.addEventListener('mouseleave', () => c.style.transform = '');
  });

  // ---------- Reveal on scroll ----------
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' });
    $$('.reveal, .rail, .sec .sh').forEach(el => io.observe(el));
  } else $$('.reveal, .rail').forEach(el => el.classList.add('vis'));

  // ---------- Cart ----------
  let cart = store.get('ja_cart', []);
  const save = () => { store.set('ja_cart', cart); paintCounts(); };
  const count = () => cart.reduce((a, b) => a + b.qty, 0);
  const total = () => cart.reduce((a, b) => a + b.qty * b.price, 0);
  const paintCounts = () => {
    $$('[data-cart-count]').forEach(el => { el.textContent = count(); el.hidden = !count(); });
    $$('[data-cart-count2]').forEach(el => el.textContent = count() ? '(' + count() + ')' : '');
    $$('[data-cart-total]').forEach(el => el.textContent = tk(total()));
    const wl = store.get('ja_wl', []);
    $$('[data-wl-count]').forEach(el => { el.textContent = wl.length; el.hidden = !wl.length; });
    $$('[data-wl]').forEach(b => b.classList.toggle('on', wl.includes(+b.dataset.wl)));
  };
  const addItem = (p, size, qty = 1) => {
    const key = p.id + '|' + (size || '');
    const ex = cart.find(x => x.key === key);
    if (ex) ex.qty = Math.min(20, ex.qty + qty);
    else cart.push({ key, id: p.id, name: p.name, price: p.price, img: p.img, slug: p.slug, size: size || '', qty, free: p.free || 0 });
    save();
    fbq('track', 'AddToCart', { content_ids: [String(p.id)], content_type: 'product', content_name: p.name, value: p.price * qty, currency: 'BDT' });
  };
  const itemHtml = (x, i) => `<div class="ci"><a href="${C.base}p/${esc(x.slug)}"><img src="${esc(x.img)}" alt="" width="72" height="90" loading="lazy"></a><div><h4><a href="${C.base}p/${esc(x.slug)}">${esc(x.name)}</a></h4>${x.size ? `<small>Size: ${esc(x.size)}</small>` : ''}<div class="qty"><button data-ci-q="-1" data-i="${i}" aria-label="Less">${ICON.minus}</button><input value="${x.qty}" readonly aria-label="Quantity"><button data-ci-q="1" data-i="${i}" aria-label="More">${ICON.plus}</button></div></div><div class="ci-r"><button class="ci-x" data-ci-x="${i}" aria-label="Remove">${ICON.x}</button><b>${tk(x.price * x.qty)}</b></div></div>`;
  const freeBar = () => {
    const box = $('[data-free-bar]'); if (!box) return;
    if (!C.free || !cart.length) { box.hidden = true; return; }
    box.hidden = false;
    const t = total(), hasFree = cart.some(x => x.free);
    const left = C.free - t;
    box.innerHTML = (hasFree || left <= 0 ? '<b>You get free delivery!</b>' : `Add <b>${tk(left)}</b> more for <b>free delivery</b>`) + `<div class="bar"><i style="width:${hasFree ? 100 : Math.min(100, t / C.free * 100)}%"></i></div>`;
  };
  const renderCart = () => {
    const box = $('[data-cart-items]');
    if (box) box.innerHTML = cart.length ? cart.map(itemHtml).join('') : `<div class="cd-empty">${ICON.bag}<p>Your cart is empty</p><a class="btn btn-dark" href="${C.base}shop">Start shopping</a></div>`;
    const pg = $('[data-cart-page]');
    if (pg) pg.innerHTML = cart.length ? cart.map(itemHtml).join('') : `<div class="cd-empty">${ICON.bag}<p>Your cart is empty</p><a class="btn btn-dark" href="${C.base}shop">Start shopping</a></div>`;
    freeBar(); paintCounts(); renderCheckout();
  };
  document.addEventListener('click', e => {
    const q = e.target.closest('[data-ci-q]');
    if (q) { const x = cart[+q.dataset.i]; if (x) { x.qty = Math.max(1, Math.min(20, x.qty + +q.dataset.ciQ)); save(); renderCart(); } return; }
    const rm = e.target.closest('[data-ci-x]');
    if (rm) { cart.splice(+rm.dataset.ciX, 1); save(); renderCart(); return; }
    const add = e.target.closest('[data-add]');
    if (add) {
      const p = JSON.parse(add.dataset.add);
      const sizes = (p.sizes || '').split(',').map(s => s.trim()).filter(Boolean);
      if (sizes.length) { sizeSheet(p, sizes); return; }
      addItem(p, '', 1); add.classList.add('done'); setTimeout(() => add.classList.remove('done'), 1200);
      toast('Added to cart'); renderCart();
      return;
    }
    const w = e.target.closest('[data-wl]');
    if (w) {
      e.preventDefault();
      let wl = store.get('ja_wl', []); const id = +w.dataset.wl;
      if (wl.includes(id)) { wl = wl.filter(x => x !== id); toast('Removed from wishlist'); }
      else { wl.unshift(id); toast('Saved to wishlist'); fbq('track', 'AddToWishlist', { content_ids: [String(id)] }); }
      store.set('ja_wl', wl); paintCounts();
      if ($('[data-wl-page]')) renderWishlist();
    }
  });

  // ---------- Quick size sheet (cards) ----------
  let ssP = null, ssSize = '';
  const ss = $('#sizesheet');
  function sizeSheet(p, sizes) {
    if (!ss) { location.href = C.base + 'p/' + p.slug + '#size'; return; }
    ssP = p; ssSize = '';
    $('[data-ss-img]', ss).src = p.img; $('[data-ss-name]', ss).textContent = p.name; $('[data-ss-price]', ss).textContent = tk(p.price);
    const lf = p.left || {};
    $('[data-ss-sizes]', ss).innerHTML = sizes.map(z => { const n = lf[z]; const so = n !== undefined && +n <= 0; return `<button type="button" data-ssz="${esc(z)}"${so ? ' disabled class="so"' : ''}>${esc(z)}${n !== undefined ? `<small>${so ? 'Sold out' : +n + ' left'}</small>` : ''}</button>`; }).join('');
    open('sizesheet');
  }
  if (ss) {
    ss.addEventListener('click', e => {
      const b = e.target.closest('[data-ssz]');
      if (b) { ssSize = b.dataset.ssz; $$('[data-ssz]', ss).forEach(x => x.classList.toggle('on', x === b)); return; }
      const go = e.target.closest('[data-ss-add],[data-ss-buy]');
      if (go && ssP) {
        if (!ssSize) { const bx = $('[data-ss-sizes]', ss); bx.classList.remove('shake'); void bx.offsetWidth; bx.classList.add('shake'); toast('Please select a size first'); return; }
        addItem(ssP, ssSize, 1);
        if (go.matches('[data-ss-buy]')) { location.href = C.base + 'checkout'; return; }
        close(); toast('Added to cart'); renderCart();
      }
    });
  }

  // ---------- Product page ----------
  const pdp = $('[data-pdp]');
  if (pdp) {
    const p = JSON.parse(pdp.dataset.pdp);
    fbq('track', 'ViewContent', { content_ids: [String(p.id)], content_type: 'product', content_name: p.name, value: p.price, currency: 'BDT' }, { eventID: pdp.dataset.evid });
    let size = '';
    const szBox = $('.szs', pdp);
    $$('[data-size]', pdp).forEach(b => b.addEventListener('click', () => {
      size = b.dataset.size;
      $$('[data-size]', pdp).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
      const lf = +b.dataset.left || 0; maxQ = Math.max(1, Math.min(20, lf || 20));
      const l = $('[data-size-label]', pdp); if (l) l.textContent = '· ' + size + (b.dataset.left ? ' (' + lf + ' left)' : '');
      if (+qIn.value > maxQ) qIn.value = maxQ;
      const nd = $('[data-need]', pdp); if (nd) nd.hidden = true;
    }));
    let maxQ = 20;
    const qIn = $('[data-qty]', pdp);
    $$('[data-q]', pdp).forEach(b => b.addEventListener('click', () => { const n = (+qIn.value || 1) + +b.dataset.q; if (n > maxQ) toast('Only ' + maxQ + ' left in this size'); qIn.value = Math.max(1, Math.min(maxQ, n)); }));
    const need = () => {
      if (szBox && !size) {
        szBox.classList.remove('shake'); void szBox.offsetWidth; szBox.classList.add('shake');
        szBox.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast('Please select a size first'); return true;
      }
      return false;
    };
    $$('[data-pdp-add]').forEach(b => b.addEventListener('click', () => { if (need()) return; addItem(p, size, +qIn.value || 1); renderCart(); open('cart'); }));
    $$('[data-pdp-buy]').forEach(b => b.addEventListener('click', () => { if (need()) return; addItem(p, size, +qIn.value || 1); location.href = C.base + 'checkout'; }));
    // gallery
    const gms = $$('.gm', pdp), ths = $$('[data-th]', pdp);
    let gi = 0;
    const show = n => { gi = (n + gms.length) % gms.length; gms.forEach((g, k) => g.classList.toggle('on', k === gi)); ths.forEach((t, k) => t.classList.toggle('on', k === gi)); };
    ths.forEach(t => t.addEventListener('click', () => show(+t.dataset.th)));
    const gal = $('[data-gal]', pdp); let gx = null;
    gal.addEventListener('touchstart', e => { gx = e.touches[0].clientX; }, { passive: true });
    gal.addEventListener('touchend', e => { if (gx === null) return; const dx = e.changedTouches[0].clientX - gx; if (Math.abs(dx) > 40) show(gi + (dx < 0 ? 1 : -1)); gx = null; });
    if (matchMedia('(hover:hover)').matches) gms.forEach(g => {
      const im = $('img', g);
      g.addEventListener('mousemove', e => { const r = g.getBoundingClientRect(); im.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; });
      g.addEventListener('click', () => g.classList.toggle('zoom'));
      g.addEventListener('mouseleave', () => g.classList.remove('zoom'));
    });
    if (location.hash === '#size' && szBox) setTimeout(() => { szBox.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast('Please select a size'); }, 300);
    // sticky buy bar on phones after the main buttons scroll away
    const sb = $('[data-sticky-buy]');
    if (sb) setTimeout(() => sb.classList.add('on'), 400);
  }

  // ---------- Checkout ----------
  function renderCheckout() {
    const box = $('[data-co-items]'); if (!box) return;
    const f = $('[data-checkout]');
    if (!cart.length) { box.innerHTML = `<p class="sum-n">Your cart is empty. <a href="${C.base}shop"><b>Shop shoes</b></a></p>`; }
    else box.innerHTML = cart.map(x => `<div class="sum-i"><img src="${esc(x.img)}" alt="" width="52" height="65"><span>${esc(x.name)}${x.size ? ' <small>(' + esc(x.size) + ')</small>' : ''} × ${x.qty}</span><b>${tk(x.price * x.qty)}</b></div>`).join('');
    const D = window.DELIV || { in: 0, out: 0, free: 0 };
    const area = $('input[name=area]:checked', f);
    const sub = total(), free = cart.some(x => x.free) || (D.free > 0 && sub >= D.free);
    const del = !cart.length ? 0 : free ? 0 : (area && area.value === 'outside' ? D.out : D.in);
    // coupon: recalculated from the saved rule so changing the cart keeps it right (server checks again)
    let off = 0; const cp = window.CPN;
    if (cp && cart.length) {
      if (sub < cp.min) { window.CPN = null; cpnMsg('Coupon removed: minimum order is ' + tk(cp.min) + '.', false); }
      else { off = cp.type === 'pct' ? Math.floor(sub * Math.min(90, cp.value) / 100) : cp.value; if (cp.type === 'pct' && cp.max > 0) off = Math.min(off, cp.max); off = Math.min(off, sub); }
    }
    const offr = $('[data-co-offr]');
    if (offr) { offr.hidden = !off; $('[data-co-off]').textContent = '−' + tk(off); $('[data-co-cc]').textContent = window.CPN ? '(' + window.CPN.code + ')' : ''; }
    $('[data-co-sub]').textContent = tk(sub);
    $('[data-co-del]').textContent = (free || del === 0) && cart.length ? 'Free' : tk(del);
    $('[data-co-total]').textContent = tk(sub - off + del);
    $('[data-items]', f).value = JSON.stringify(cart.map(x => ({ id: x.id, qty: x.qty, size: x.size })));
    const pay = $('input[name=pay]:checked', f); const trx = $('[data-trx]', f);
    if (trx) trx.hidden = !pay || pay.value === 'cod';
  }
  function cpnMsg(m, ok) { const el = $('[data-cpn-m]'); if (!el) return; el.textContent = m; el.hidden = !m; el.className = 'cpn-m ' + (ok ? 'ok' : 'bad'); }
  function applyCoupon(silent) {
    const inp = $('[data-cpn-in]'); if (!inp) return;
    const code = inp.value.trim().toUpperCase(); inp.value = code;
    if (!code) { window.CPN = null; cpnMsg('', true); renderCheckout(); return; }
    const btn = $('[data-cpn-btn]'); btn.disabled = true;
    fetch(C.base + 'api/coupon?code=' + encodeURIComponent(code) + '&sub=' + total()).then(r => r.json()).then(d => {
      btn.disabled = false;
      if (d.ok) { window.CPN = d; cpnMsg(d.msg, true); } else { window.CPN = null; if (!silent) cpnMsg(d.msg, false); }
      renderCheckout();
    }).catch(() => { btn.disabled = false; cpnMsg('Could not check the coupon. Please try again.', false); });
  }
  const cf = $('[data-checkout]');
  if (cf) {
    const cb = $('[data-cpn-btn]', cf), ci = $('[data-cpn-in]', cf);
    if (cb) cb.addEventListener('click', () => applyCoupon(false));
    if (ci) { ci.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyCoupon(false); } }); if (ci.value) applyCoupon(true); }
    cf.addEventListener('change', renderCheckout);
    let fired = false;
    cf.addEventListener('focusin', () => { if (!fired && cart.length) { fired = true; fbq('track', 'InitiateCheckout', { value: total(), currency: 'BDT', num_items: count() }); } });
    cf.addEventListener('submit', e => {
      if (ci && ci.value.trim() && (!window.CPN || window.CPN.code !== ci.value.trim().toUpperCase())) { e.preventDefault(); applyCoupon(false); toast('Coupon checked. Please tap Confirm order again.'); return; }
      $$('.fld.err', cf).forEach(x => x.classList.remove('err'));
      const bad = [];
      const v = n => (cf.elements[n]?.value || '').trim();
      if (v('name').length < 2) bad.push('name');
      if (!/^(\+?88)?01[3-9]\d{8}$/.test(v('phone').replace(/[\s-]/g, ''))) bad.push('phone');
      if (v('address').length < 6) bad.push('address');
      const pay = $('input[name=pay]:checked', cf);
      if (pay && pay.value !== 'cod' && v('trx').length < 6) bad.push('trx');
      if (!cart.length) { e.preventDefault(); toast('Your cart is empty'); return; }
      if (bad.length) {
        e.preventDefault();
        bad.forEach(n => cf.elements[n]?.closest('.fld')?.classList.add('err'));
        cf.elements[bad[0]]?.focus(); toast('Please fill in the fields marked in red'); return;
      }
      const b = $('[data-co-btn]', cf); b.disabled = true; b.textContent = 'Placing order...';
    });
  }
  if (window.ORDER_DONE) {
    const o = window.ORDER_DONE;
    fbq('track', 'Purchase', { value: o.value, currency: 'BDT', content_ids: o.ids, content_type: 'product', num_items: o.n }, { eventID: 'pur-' + o.code });
    cart = []; save();
  }

  // ---------- Wishlist page ----------
  async function renderWishlist() {
    const box = $('[data-wl-page]'); if (!box) return;
    const wl = store.get('ja_wl', []);
    const em = $('[data-wl-empty]');
    if (!wl.length) { box.innerHTML = ''; em.hidden = false; return; }
    try {
      const r = await fetch(C.base + 'api/products?ids=' + wl.join(',')); const d = await r.json();
      const byId = Object.fromEntries(d.map(x => [x.id, x.html]));
      box.innerHTML = wl.map(id => byId[id] || '').join('');
      em.hidden = !!box.innerHTML.trim(); paintCounts(); fixBn(box);
    } catch (e) {}
  }
  renderWishlist();

  // ---------- Listing: sort + mobile filter ----------
  $('[data-sort]')?.addEventListener('change', e => { location.href = e.target.value; });
  const fl = $('#filters');
  if (fl && window.innerWidth <= 900) fl.hidden = false;

  // ---------- Newsletter ----------
  $$('[data-news]').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('[data-news-msg]'); const fd = new FormData(f);
    try {
      const r = await fetch(C.base + 'api/subscribe', { method: 'POST', body: fd }); const d = await r.json();
      msg.textContent = d.msg; msg.hidden = false; if (d.ok) { f.reset(); fbq('track', 'Lead'); }
    } catch (err) { msg.textContent = 'Please try again.'; msg.hidden = false; }
  }));

  renderCart();
  fixBn();
})();

/* v4.6 hero slideshow: progress bar animation drives the timer, so pause/resume stays in sync */
(function () {
  var r = document.querySelector('[data-hs]'); if (!r) return;
  var S = [].slice.call(r.querySelectorAll('.hs-s')), D = [].slice.call(r.querySelectorAll('.hs-dots button')), N = r.querySelector('[data-hs-n]'), n = S.length, i = 0;
  if (n < 2) return;
  function go(k) {
    k = (k + n) % n; if (k === i) return;
    var a = S[i], b = S[k]; a.classList.remove('on'); a.setAttribute('aria-hidden', 'true'); a.tabIndex = -1;
    b.classList.add('on'); b.removeAttribute('aria-hidden'); b.removeAttribute('tabindex');
    D.forEach(function (d, j) { d.classList.toggle('on', j === k); });
    i = k; if (N) N.textContent = (k < 9 ? '0' : '') + (k + 1);
    var im = S[(k + 1) % n].querySelector('img'); if (im) im.loading = 'eager';
  }
  D.forEach(function (d, j) {
    d.addEventListener('click', function () { go(j); });
    d.querySelector('i').addEventListener('animationend', function () { if (d.classList.contains('on')) go(i + 1); });
  });
  var pv = r.querySelector('[data-hs-prev]'), nx = r.querySelector('[data-hs-next]');
  if (pv) pv.addEventListener('click', function () { go(i - 1); });
  if (nx) nx.addEventListener('click', function () { go(i + 1); });
  var hov = 0, off = 0; function pz() { r.classList.toggle('pz', !!(hov || off)); }
  r.addEventListener('mouseenter', function () { hov = 1; pz(); }); r.addEventListener('mouseleave', function () { hov = 0; pz(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { off = e[0].isIntersecting ? 0 : 1; pz(); }).observe(r);
  var x0 = null, y0 = 0, sw = 0;
  r.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; sw = 0; hov = 1; pz(); }, { passive: true });
  r.addEventListener('touchend', function (e) {
    hov = 0; pz(); if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { sw = 1; go(i + (dx < 0 ? 1 : -1)); }
  }, { passive: true });
  r.addEventListener('click', function (e) { if (sw) { e.preventDefault(); sw = 0; } }, true);
  addEventListener('load', function () { setTimeout(function () { S.forEach(function (s) { var im = s.querySelector('img'); if (im) im.loading = 'eager'; }); }, 1500); });
})();
// v4.8: size guide dialog
(function () {
  const d = document.querySelector('[data-sg]'); if (!d) return;
  document.addEventListener('click', e => {
    if (e.target.closest('[data-open-sg]')) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
    else if (e.target.closest('[data-close-sg]') || e.target === d) d.close ? d.close() : d.removeAttribute('open');
  });
})();
