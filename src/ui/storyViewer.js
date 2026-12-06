import { fmt } from '../core/format.js';

export function calcularValorContador(to, elapsedMs, durMs = 1200) {
  const target = Math.max(0, Number(to) || 0);
  const dur = Math.max(1, Math.min(1200, Number(durMs) || 1200));
  const elapsed = Math.max(0, Number(elapsedMs) || 0);
  const k = Math.min(1, elapsed / dur);
  const eased = 1 - (1 - k) ** 3;
  return Math.max(0, Math.min(target, Math.round(target * eased)));
}

export function mountStoryViewer(container, cardsHtml, options = {}) {
  container.innerHTML = `
    <div class="phone" id="phone">
      <div class="bars" id="bars"></div>
      <div class="deck" id="deck">${cardsHtml}</div>
      <div class="nav">
        <button id="prev" aria-label="Anterior">‹</button>
        <span class="hint" id="hint">toque para avançar</span>
        <button id="next" aria-label="Próximo">›</button>
      </div>
    </div>
  `;

  const phone = container.querySelector('#phone');
  const deck = container.querySelector('#deck');
  const bars = container.querySelector('#bars');
  const prevBtn = container.querySelector('#prev');
  const nextBtn = container.querySelector('#next');
  const hint = container.querySelector('#hint');

  const slides = [...deck.querySelectorAll('.s')];
  bars.innerHTML = slides.map(() => '<i><b></b></i>').join('');

  let cur = -1;
  const animatedCounts = new Set();
  const rafIds = new Set();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const countUp = (el) => {
    if (animatedCounts.has(el)) return;
    animatedCounts.add(el);
    const to = Math.max(0, Number(el.dataset.to) || 0);
    if (reduceMotion) {
      el.textContent = fmt(to);
      return;
    }
    let t0 = null;
    const dur = 1200;
    const step = (t) => {
      if (t0 === null) t0 = t;
      const elapsed = Math.max(0, t - t0);
      const val = calcularValorContador(to, elapsed, dur);
      el.textContent = fmt(val);
      if (elapsed < dur) {
        const id = requestAnimationFrame(step);
        rafIds.add(id);
      } else {
        el.textContent = fmt(to);
      }
    };
    el.textContent = fmt(0);
    const id = requestAnimationFrame(step);
    rafIds.add(id);
  };

  const setCur = (i) => {
    if (i === cur || !slides[i]) return;
    cur = i;
    [...bars.children].forEach((b, j) => b.classList.toggle('on', j <= i));
    slides[i].classList.add('on');
    phone.classList.toggle(
      'lt',
      slides[i].classList.contains('paper') || slides[i].classList.contains('light-ui')
    );
    slides[i].querySelectorAll('.count').forEach(countUp);
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === slides.length - 1;
    if (i > 0) hint.style.visibility = 'hidden';
    options.onSlideChange?.(i, slides[i]);
  };

  const go = (i) => {
    const target = Math.max(0, Math.min(slides.length - 1, i));
    deck.scrollTo({ left: target * deck.clientWidth });
  };

  deck.addEventListener(
    'scroll',
    () => {
      if (deck.clientWidth > 0) {
        setCur(Math.round(deck.scrollLeft / deck.clientWidth));
      }
    },
    { passive: true }
  );

  prevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    go(cur - 1);
  });

  nextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    go(cur + 1);
  });

  const tratarFalhaCapaRec = (img) => {
    if (!img || !img.isConnected) return;
    const amazonUrl = img.dataset.fallbackAmazon || '';
    if (img.dataset.triedAmazon !== 'true' && amazonUrl) {
      img.dataset.triedAmazon = 'true';
      img.dataset.noExport = 'true';
      img.src = amazonUrl;
      return;
    }
    img.remove();
  };

  deck.addEventListener(
    'load',
    (e) => {
      const img = e.target;
      if (!img || img.tagName !== 'IMG') return;
      if (img.classList.contains('rec-cover-img') && (img.naturalWidth <= 1 || img.naturalHeight <= 1)) {
        tratarFalhaCapaRec(img);
      }
    },
    true
  );

  deck.querySelectorAll('.rec-cover-img').forEach((img) => {
    if (img.complete && (img.naturalWidth <= 1 || img.naturalHeight <= 1)) {
      tratarFalhaCapaRec(img);
    }
  });

  deck.addEventListener(
    'error',
    (e) => {
      const img = e.target;
      if (!img || img.tagName !== 'IMG') return;
      if (img.classList.contains('rec-cover-img')) {
        tratarFalhaCapaRec(img);
        return;
      }
      if (img.classList.contains('cv')) {
        const fallback = document.createElement('div');
        fallback.className = `${img.className} fake`;
        const inlineStyle = img.getAttribute('style');
        if (inlineStyle) fallback.setAttribute('style', inlineStyle);
        const titleSpan = document.createElement('span');
        titleSpan.textContent = img.getAttribute('alt') || 'Livro';
        const icon = document.createElement('i');
        fallback.append(titleSpan, icon);
        img.replaceWith(fallback);
      }
    },
    true
  );

  deck.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    const rect = deck.getBoundingClientRect();
    go(e.clientX - rect.left < rect.width / 3 ? cur - 1 : cur + 1);
  });

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') go(cur + 1);
    if (e.key === 'ArrowLeft') go(cur - 1);
  };
  window.addEventListener('keydown', onKeyDown);

  const ro = new ResizeObserver(() => {
    if (cur >= 0) deck.scrollLeft = cur * deck.clientWidth;
  });
  ro.observe(deck);

  setCur(0);

  return {
    go,
    getCurrentIndex: () => cur,
    getSlideCount: () => slides.length,
    getSlides: () => slides,
    destroy: () => {
      for (const id of rafIds) {
        cancelAnimationFrame(id);
      }
      rafIds.clear();
      window.removeEventListener('keydown', onKeyDown);
      ro.disconnect();
    },
  };
}
