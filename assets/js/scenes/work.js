import { env, clamp } from '../core/env.js';
import { Spring2 } from '../core/spring.js';
import { onFrame } from '../core/ticker.js';
import { discover } from '../core/memory.js';
import { GALLERIES } from '../data.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms * env.timeDilation));
const haptic = (ms = 10) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

/* Phone screen galleries: lazy, swipeable, keyboard-operable */
function initGallery(el) {
  const g = GALLERIES[el.dataset.gallery];
  if (!g) return null;
  el.tabIndex = 0;
  el.setAttribute('role', 'group');
  el.setAttribute('aria-roledescription', 'carousel');
  el.setAttribute('aria-label', `${g.label}: ${g.shots.length} screens. Use arrow keys to change.`);
  const imgs = g.shots.map((s, i) => {
    const img = document.createElement('img');
    img.className = 'gallery__img';
    img.alt = s.alt;
    img.decoding = 'async';
    img.width = 600;
    img.height = Math.round(600 * (g.ratio || 1600 / 739));
    img.loading = 'lazy';
    img.addEventListener('load', () => img.classList.add('is-ready'), { once: true });
    img.src = s.src;
    if (img.complete && img.naturalWidth) img.classList.add('is-ready');
    if (i === 0) img.classList.add('is-on');
    el.appendChild(img);
    return img;
  });
  const dots = document.createElement('div');
  dots.className = 'gallery__dots';
  dots.setAttribute('aria-hidden', 'true');
  dots.innerHTML = imgs.map((_, i) => `<i class="${i ? '' : 'is-on'}"></i>`).join('');
  el.appendChild(dots);
  let idx = 0; let loaded = false; let visible = false; let timer = 0; let paused = false;
  const load = () => { if (loaded) return; loaded = true; imgs.forEach((im) => { im.loading = 'eager'; }); };
  const show = (i) => {
    idx = (i + imgs.length) % imgs.length;
    imgs.forEach((im, k) => im.classList.toggle('is-on', k === idx));
    [...dots.children].forEach((d, k) => d.classList.toggle('is-on', k === idx));
  };
  const tick = () => {
    clearTimeout(timer);
    if (!visible || paused || env.reduced) return;
    timer = setTimeout(() => { show(idx + 1); tick(); }, 2600 * env.timeDilation);
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) load();
    visible = e.intersectionRatio > 0.35;
    tick();
  }, { rootMargin: '300px', threshold: [0, 0.35, 0.8] }).observe(el);
  let sx = null;
  el.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  el.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx;
    sx = null;
    if (Math.abs(dx) > 30) show(idx + (dx < 0 ? 1 : -1)); else show(idx + 1);
    paused = true; clearTimeout(timer);
    setTimeout(() => { paused = false; tick(); }, 6000);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { show(idx + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { show(idx - 1); e.preventDefault(); }
  });
  return { load, show, play() { paused = false; tick(); } };
}

/* School Hack: drag one native phone into the other */
function initMerge(root, gallery) {
  const pa = root.querySelector('[data-phone="a"]');
  const pb = root.querySelector('[data-phone="b"]');
  const ba = root.querySelector('[data-body="a"]');
  const bb = root.querySelector('[data-body="b"]');
  const btn = root.querySelector('[data-merge-btn]');
  const opts = { stiffness: 170, damping: 17 };
  const A = new Spring2(0, 0, opts);
  const B = new Spring2(0, 0, opts);
  let d = 200; let pw = 220; let merged = false; let drag = null; let touched = false; let visibleFor = 0; let ratio = 0;

  const layout = () => {
    pw = pa.offsetWidth;
    d = Math.min(root.clientWidth * (root.clientWidth < 600 ? 0.25 : 0.22), pw * (root.clientWidth < 600 ? 1.2 : 1.05));
    if (!merged) { A.to(-d, 0); B.to(d, 0); if (!A.x.value && !B.x.value) { A.set(-d, 0); B.set(d, 0); } }
  };
  new ResizeObserver(layout).observe(root);

  const split = document.createElement('button');
  split.type = 'button';
  split.className = 'chip chip--tiny merge__split';
  split.textContent = 'Split again';
  split.hidden = true;
  split.style.cssText = 'position:absolute;left:18px;top:14px;color:var(--on-night)';
  root.appendChild(split);

  const doMerge = () => {
    if (merged) return;
    merged = true;
    drag = null;
    A.to(0, 0); B.to(0, 0);
    haptic(18);
    setTimeout(() => {
      root.classList.add('is-merged');
      root.querySelector('[data-phone="one"]').removeAttribute('aria-hidden');
      gallery?.load(); gallery?.play();
      split.hidden = false;
    }, 420 * env.timeDilation);
    discover('merge');
  };
  const doSplit = () => {
    merged = false;
    root.classList.remove('is-merged');
    root.querySelector('[data-phone="one"]').setAttribute('aria-hidden', 'true');
    A.to(-d, 0); B.to(d, 0);
    split.hidden = true;
    touched = true;
  };
  btn.addEventListener('click', doMerge);
  split.addEventListener('click', doSplit);

  [[pa, A, 'a'], [pb, B, 'b']].forEach(([el, sp, id]) => {
    el.addEventListener('pointerdown', (e) => {
      if (merged) return;
      touched = true;
      el.setPointerCapture(e.pointerId);
      drag = { id, sp, ox: e.clientX - sp.x.value, oy: e.clientY - sp.y.value };
      sp.x.stiffness = sp.y.stiffness = 600;
      sp.x.damping = sp.y.damping = 40;
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== id) return;
      sp.to(e.clientX - drag.ox, clamp(e.clientY - drag.oy, -root.clientHeight * 0.3, root.clientHeight * 0.3));
    });
    const up = () => {
      if (!drag || drag.id !== id) return;
      sp.x.stiffness = sp.y.stiffness = opts.stiffness;
      sp.x.damping = sp.y.damping = opts.damping;
      const dist = Math.hypot(A.x.value - B.x.value, A.y.value - B.y.value);
      drag = null;
      if (dist < pw * 0.95) doMerge();
      else { A.to(-d, 0); B.to(d, 0); }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { doMerge(); e.preventDefault(); } });
  });

  new IntersectionObserver(([e]) => { ratio = e.intersectionRatio; }, { threshold: [0, 0.6, 0.9] }).observe(root);

  let painted = 0;
  onFrame((dt) => {
    if (ratio > 0 || drag || painted < 3 || !A.settled || !B.settled) {
      painted++;
      if (!merged && !touched && ratio >= 0.6 && !env.reduced) {
        visibleFor += dt * env.timeDilation;
        if (visibleFor > 7) doMerge();
      }
      if (drag && !merged) {
        const other = drag.id === 'a' ? B : A;
        const me = drag.sp;
        const home = drag.id === 'a' ? d : -d;
        const dist = Math.hypot(me.x.value - other.x.value, me.y.value - other.y.value);
        const pull = clamp(1 - dist / (pw * 2.2));
        other.to(home + (me.x.value - home) * pull * 0.35, me.y.value * pull * 0.35);
      }
      A.step(dt); B.step(dt);
      const ta = `translate(-50%, -50%) translate(${A.x.value.toFixed(1)}px, ${A.y.value.toFixed(1)}px) rotate(${clamp(A.x.velocity * 0.004, -8, 8).toFixed(2)}deg)`;
      const tb = `translate(-50%, -50%) translate(${B.x.value.toFixed(1)}px, ${B.y.value.toFixed(1)}px) rotate(${clamp(B.x.velocity * 0.004, -8, 8).toFixed(2)}deg)`;
      pa.style.transform = ta; ba.style.transform = ta;
      pb.style.transform = tb; bb.style.transform = tb;
    }
  });
}

/* OnDemand: run an agent flow with live status, a pause for input, and a stoppable stream */
function initFlow(root) {
  const steps = [...root.querySelectorAll('.flow__step')];
  const run = root.querySelector('[data-run]');
  const ask = root.querySelector('[data-ask]');
  const resume = root.querySelector('[data-resume]');
  const bubble = root.querySelector('[data-bubble]');
  const stream = root.querySelector('[data-stream]');
  const stop = root.querySelector('[data-stop]');
  let running = false; let stopped = false; let resumeFn = null;
  const set = (li, cls, label) => {
    li.classList.remove('is-running', 'is-waiting', 'is-done');
    if (cls) li.classList.add(cls);
    li.querySelector('[data-status]').textContent = label;
  };
  resume.addEventListener('click', () => resumeFn?.());
  stop.addEventListener('click', () => { stopped = true; });
  const words = 'Answers arrive token by token, so you start reading while the model is still thinking. Its reasoning stays visible, and you can stop or steer it mid-stream.'.split(' ');
  run.addEventListener('click', async () => {
    if (running) return;
    running = true; stopped = false;
    run.disabled = true;
    bubble.hidden = true; bubble.classList.remove('is-done'); stream.textContent = '';
    steps.forEach((s) => set(s, '', 'queued'));
    for (const li of steps) {
      set(li, 'is-running', 'running');
      await wait(780);
      if (li.dataset.step === 'plan') {
        set(li, 'is-waiting', 'waiting');
        ask.hidden = false;
        await Promise.race([new Promise((r) => { resumeFn = r; }), wait(6000)]);
        resumeFn = null;
        ask.hidden = true;
        set(li, 'is-running', 'resumed');
        await wait(420);
      }
      if (li.dataset.step === 'stream') {
        bubble.hidden = false;
        stop.hidden = false;
        for (const w of words) {
          if (stopped) { stream.textContent += ' …stopped. You stay in control.'; break; }
          stream.textContent += (stream.textContent ? ' ' : '') + w;
          await wait(60 + Math.random() * 70);
        }
        stop.hidden = true;
        bubble.classList.add('is-done');
      }
      set(li, 'is-done', 'done');
    }
    run.disabled = false;
    run.textContent = 'Run it again';
    running = false;
  });
}

/* Extractor: three markups, one schema */
const SITES = [
  { name: 'storefront-a.html', html: `<div class="pdp" itemscope itemtype="schema.org/Product">
  <nav class="crumbs">Home / Audio / Headphones</nav>
  <h1 itemprop="name">{{title:Aurora Wireless Headphones}}</h1>
  <div class="rating" data-score="{{rating:4.6}}">★★★★½</div>
  <div class="buy-box">
    <span class="cur">{{currency:AED}}</span>
    <span class="amt" itemprop="price">{{price:349.00}}</span>
    <span class="stock in">{{in_stock:In stock}}</span>
  </div>
  <button class="add-to-cart">Add to cart</button>
</div>` },
  { name: 'storefront-b.html', html: `<main id="app"></main>  <!-- rendered client-side -->
<script type="application/ld+json">
{ "@type": "Product",
  "name": "{{title:Trail Runner 2, Men's}}",
  "offers": {
    "price": "{{price:279}}",
    "priceCurrency": "{{currency:AED}}",
    "availability": "schema.org/{{in_stock:InStock}}" },
  "aggregateRating": { "ratingValue": "{{rating:4.3}}" } }
</script>` },
  { name: 'storefront-c.html', html: `<div class="_x1"><div class="_x2">
  <span>{{title:Desk Lamp, Brass}}</span></div>
  <div class="_p"><span class="_c">{{currency:AED}}</span>
    <span class="_n">{{price:189}}</span><sup>.00</sup></div>
  <div class="_r" aria-label="{{rating:4.8}} out of 5"></div>
  <p class="_s">Only 3 left · {{in_stock:ships tomorrow}}</p>
</div>` },
];
const FIELDS = ['title', 'price', 'currency', 'in_stock', 'rating'];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const normalize = { title: (v) => `"${v}"`, price: (v) => parseFloat(v).toFixed(2), currency: (v) => `"${v}"`, in_stock: () => 'true', rating: (v) => parseFloat(v).toFixed(1) };

function initExtract(root) {
  const htmlEl = root.querySelector('[data-ex-html]');
  const jsonEl = root.querySelector('[data-ex-json]');
  const siteEl = root.querySelector('[data-ex-site]');
  const runBtn = root.querySelector('[data-ex-run]');
  const nextBtn = root.querySelector('[data-ex-next]');
  let site = 0; let busy = false; let values = {};
  const render = () => {
    const s = SITES[site];
    values = {};
    siteEl.textContent = s.name;
    htmlEl.innerHTML = esc(s.html).replace(/\{\{(\w+):([^}]*)\}\}/g, (_, f, v) => { values[f] = v; return `<mark data-f="${f}">${v}</mark>`; })
      .replace(/(&lt;\/?[\w-]+|\/?&gt;)/g, '<span class="tag">$1</span>');
    jsonEl.innerHTML = `{\n${FIELDS.map((f) => `  <span class="k">"${f}"</span>: <span class="v is-null" data-slot="${f}">null</span>`).join(',\n')},\n  <span class="k">"source"</span>: <span class="v">"${s.name.replace('.html', '')}"</span>\n}`;
  };
  render();
  const fly = async (from, to, text) => {
    if (env.reduced || !from.animate) return;
    const a = from.getBoundingClientRect(); const b = to.getBoundingClientRect();
    const el = document.createElement('span');
    el.className = 'fly';
    el.textContent = text;
    el.style.left = `${a.left}px`; el.style.top = `${a.top}px`;
    document.body.appendChild(el);
    const anim = el.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${(b.left - a.left) * 0.5}px, ${(b.top - a.top) * 0.5 - 40}px) scale(1.08)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(.9)`, opacity: 0.2 },
    ], { duration: 620 * env.timeDilation, easing: 'cubic-bezier(.65,0,.35,1)' });
    await anim.finished.catch(() => {});
    el.remove();
  };
  runBtn.addEventListener('click', async () => {
    if (busy) return;
    busy = true; runBtn.disabled = true;
    render();
    for (const f of FIELDS) {
      const mark = htmlEl.querySelector(`mark[data-f="${f}"]`);
      const slot = jsonEl.querySelector(`[data-slot="${f}"]`);
      mark.classList.add('is-hit');
      mark.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      await fly(mark, slot, values[f]);
      slot.textContent = normalize[f](values[f]);
      slot.classList.remove('is-null');
      slot.classList.add('is-new');
      await wait(140);
    }
    busy = false; runBtn.disabled = false;
  });
  nextBtn.addEventListener('click', () => { if (busy) return; site = (site + 1) % SITES.length; render(); });
  jsonEl.addEventListener('pointerover', (e) => {
    const f = e.target.closest('[data-slot]')?.dataset.slot;
    htmlEl.querySelectorAll('mark').forEach((m) => m.classList.toggle('is-hit', m.dataset.f === f));
  });
}

function initShelf(root) {
  const items = [...root.querySelectorAll('.shelf__item')];
  const update = () => {
    if (window.innerWidth > 860) { items.forEach((it) => { it.style.removeProperty('--s'); it.style.removeProperty('--o'); }); return; }
    const c = root.scrollLeft + root.clientWidth / 2;
    items.forEach((it) => {
      const m = it.offsetLeft + it.offsetWidth / 2;
      const k = clamp(Math.abs(m - c) / root.clientWidth);
      it.style.setProperty('--s', (1 - k * 0.14).toFixed(3));
      it.style.setProperty('--o', (1 - k * 0.5).toFixed(3));
    });
  };
  root.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

export function initWork(section) {
  const galleries = new Map();
  section.querySelectorAll('[data-gallery]').forEach((el) => galleries.set(el.dataset.gallery, initGallery(el)));
  const merge = section.querySelector('[data-merge]');
  if (merge) initMerge(merge, galleries.get('schoolhack'));
  const flow = section.querySelector('[data-flow]');
  if (flow) initFlow(flow);
  const ex = section.querySelector('[data-extract]');
  if (ex) initExtract(ex);
  const shelf = section.querySelector('[data-shelf]');
  if (shelf) initShelf(shelf);
}
