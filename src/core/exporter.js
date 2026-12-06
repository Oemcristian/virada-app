import { toCanvas } from 'html-to-image';
import JSZip from 'jszip';
import { fmt } from './format.js';

const dataUrlCache = new Map();

async function esperarImagemPronta(img, timeoutMs = 4000) {
  if (img.complete && img.naturalWidth > 1 && img.naturalHeight > 1) {
    return true;
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
      resolve(ok);
    };
    const onLoad = () => finish(img.naturalWidth > 1 && img.naturalHeight > 1);
    const onError = () => finish(false);
    const timer = setTimeout(() => finish(img.complete && img.naturalWidth > 1 && img.naturalHeight > 1), timeoutMs);
    img.addEventListener('load', onLoad);
    img.addEventListener('error', onError);
    if (img.complete) onLoad();
  });
}

function substituirPorFallback(img) {
  const fallback = document.createElement('div');
  fallback.className = `${img.className || 'cv'} fake`;
  const inlineStyle = img.getAttribute('style');
  if (inlineStyle) fallback.setAttribute('style', inlineStyle);
  const titleSpan = document.createElement('span');
  titleSpan.textContent = img.getAttribute('alt') || 'Livro';
  fallback.appendChild(titleSpan);
  img.replaceWith(fallback);
}

async function urlParaDataUrl(src) {
  if (!src || src.startsWith('data:') || src.startsWith('blob:')) {
    return src;
  }
  if (dataUrlCache.has(src)) {
    return dataUrlCache.get(src);
  }
  try {
    const resp = await fetch(src, { mode: 'cors' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    if (!blob || blob.size <= 0 || (blob.type && !blob.type.startsWith('image/'))) {
      throw new Error('Blob de imagem invalido');
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    if (dataUrl) dataUrlCache.set(src, dataUrl);
    return dataUrl;
  } catch {
    // Tenta via Image com crossOrigin="anonymous" antes de desistir
    try {
      const dataUrl = await new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const timer = setTimeout(() => resolve(null), 5000);
        img.onload = () => {
          clearTimeout(timer);
          if (img.naturalWidth <= 1 || img.naturalHeight <= 1) {
            resolve(null);
            return;
          }
          try {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            resolve(c.toDataURL('image/png'));
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => {
          clearTimeout(timer);
          resolve(null);
        };
        img.src = src;
      });
      if (dataUrl) {
        dataUrlCache.set(src, dataUrl);
      }
      return dataUrl;
    } catch {
      return null;
    }
  }
}

async function prepararImagensNoClone(clone) {
  const imgs = [...clone.querySelectorAll('img')];
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src') || '';
      if (!src) {
        substituirPorFallback(img);
        return;
      }

      const isLocal = src.startsWith('/') || src.startsWith('./') || src.startsWith(window.location.origin);
      const dataUrl = await urlParaDataUrl(src);
      if (dataUrl) {
        img.setAttribute('src', dataUrl);
      } else if (!isLocal) {
        substituirPorFallback(img);
        return;
      }

      const ok = await esperarImagemPronta(img);
      if (!ok) {
        substituirPorFallback(img);
      }
    })
  );
}

export function finalizarEstadosNoClone(clone) {
  clone.classList.add('on');

  clone
    .querySelectorAll('.small, h2, p, .xbig, .num, .pagewrap, .ribbon, .stamp, .pair figure, .mo .st > *, .gfan img, .gfan .fake, .rise')
    .forEach((el) => {
      el.style.animation = 'none';
      el.style.transition = 'none';
      if (el.classList.contains('rise')) {
        el.style.opacity = '1';
      }
      el.style.translate = 'none';
    });

  clone.querySelectorAll('.count').forEach((el) => {
    const to = Math.max(0, Number(el.dataset.to) || 0);
    el.textContent = fmt(to);
  });

  // Garante o anel giratório do perfil parado e com os livros em pé
  clone.querySelectorAll('.orbit, .orbit-item').forEach((el) => {
    el.style.animation = 'none';
    el.style.transform = 'rotate(0deg)';
  });

  clone.querySelectorAll('.row').forEach((row) => {
    row.style.animation = 'none';
  });

  // Assinatura discreta em todos os PNGs exportados
  if (!clone.querySelector('.export-wm')) {
    const wm = document.createElement('div');
    wm.className = 'export-wm';
    wm.textContent = 'paginasviradas.com.br';
    clone.appendChild(wm);
  }

  // No card de recomendação exportado, remove qualquer texto/link/imagem da Amazon
  if (clone.dataset.cardId === 'rec' || clone.classList.contains('rec')) {
    clone.querySelectorAll('.rec-cta, .rec-disclosure, .rec-alt-cta').forEach((el) => {
      el.remove();
    });
    clone.querySelectorAll('.rec-alt, a[href*="amazon"]').forEach((el) => {
      el.removeAttribute('href');
      el.removeAttribute('target');
      el.removeAttribute('rel');
    });
    clone.querySelectorAll('img').forEach((img) => {
      const src = img.getAttribute('src') || '';
      if (img.dataset?.noExport === 'true' || /amazon\.com|ssl-images-amazon\.com/i.test(src)) {
        img.remove();
      }
    });
    const exportUrl = clone.querySelector('.rec-export-url');
    if (exportUrl) {
      exportUrl.style.display = 'none';
    }
  }
}

function dispararDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function parsePrimeiroTextShadow(textShadow) {
  if (!textShadow || textShadow === 'none') return null;
  const colorMatch = /rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/.exec(textShadow);
  if (!colorMatch) return null;
  const color = colorMatch[0];
  const rest = textShadow.replace(color, '').trim();
  const nums = rest.match(/-?\d+(?:\.\d+)?px/g);
  if (!nums || nums.length < 2) return null;
  const dx = parseFloat(nums[0]);
  const dy = parseFloat(nums[1]);
  if (!dx && !dy) return null;
  return { color, dx, dy };
}

function materializarTextShadows(clone) {
  const seletores =
    '.d.num, .badge b, .vnum, .d.hero, .d.pv, .stamp .d, .end .card h3, .bigq, .tl .d, .author .d, .type .d, .end .d';
  clone.querySelectorAll(seletores).forEach((el) => {
    const cs = getComputedStyle(el);
    const parsed = parsePrimeiroTextShadow(cs.textShadow);
    if (!parsed) return;

    const html = el.innerHTML;
    if (!html.trim()) return;

    const isBlockLike = cs.display === 'block' || cs.display === 'flex' || cs.display === 'grid';
    const wrap = document.createElement('span');
    wrap.style.position = 'relative';
    wrap.style.display = isBlockLike ? 'block' : 'inline-block';
    if (isBlockLike) wrap.style.width = '100%';

    const shadow = document.createElement('span');
    shadow.setAttribute('aria-hidden', 'true');
    shadow.innerHTML = html;
    shadow.style.position = 'absolute';
    shadow.style.left = '0';
    shadow.style.top = '0';
    shadow.style.width = '100%';
    shadow.style.transform = `translate(${parsed.dx}px, ${parsed.dy}px)`;
    shadow.style.color = parsed.color;
    shadow.style.textShadow = 'none';
    shadow.style.zIndex = '0';
    shadow.style.pointerEvents = 'none';

    const fg = document.createElement('span');
    fg.innerHTML = html;
    fg.style.position = 'relative';
    fg.style.display = isBlockLike ? 'block' : 'inline-block';
    if (isBlockLike) fg.style.width = '100%';
    fg.style.zIndex = '1';

    wrap.append(shadow, fg);
    el.innerHTML = '';
    el.appendChild(wrap);
    el.style.textShadow = 'none';
  });
}

function criarCamadaOffset(z, x, y, bg, border, radius) {
  const div = document.createElement('div');
  div.setAttribute('aria-hidden', 'true');
  div.style.position = 'absolute';
  div.style.left = `${x}px`;
  div.style.top = `${y}px`;
  div.style.width = '100%';
  div.style.height = '100%';
  div.style.boxSizing = 'border-box';
  div.style.background = bg;
  div.style.border = border;
  div.style.borderRadius = radius;
  div.style.zIndex = z;
  div.style.pointerEvents = 'none';
  return div;
}

function materializarCapas3d(clone) {
  const slideRect = clone.getBoundingClientRect();

  clone.querySelectorAll('img.cv, div.cv.fake').forEach((el) => {
    if (el.closest('.wall')) {
      const r = el.getBoundingClientRect();
      if (
        r.right < slideRect.left - 30 ||
        r.left > slideRect.right + 30 ||
        r.bottom < slideRect.top - 30 ||
        r.top > slideRect.bottom + 30
      ) {
        return;
      }
    }

    const cs = getComputedStyle(el);
    const wrap = document.createElement('div');
    wrap.className = 'exp-cv-wrap';
    wrap.style.position = cs.position === 'static' ? 'relative' : cs.position;
    if (cs.position !== 'static') {
      wrap.style.left = cs.left;
      wrap.style.top = cs.top;
      wrap.style.right = cs.right;
      wrap.style.bottom = cs.bottom;
    }
    wrap.style.width = cs.width;
    wrap.style.height = cs.height;
    wrap.style.margin = cs.margin;
    wrap.style.transform = cs.transform === 'none' ? '' : cs.transform;
    wrap.style.transformOrigin = cs.transformOrigin;
    wrap.style.zIndex = cs.zIndex;
    wrap.style.flex = cs.flex;
    wrap.style.borderRadius = cs.borderRadius || '10px';
    wrap.style.overflow = 'visible';
    wrap.style.display = 'block';

    const isPair = Boolean(el.closest('.pair'));
    const radius = cs.borderRadius || '10px';

    if (isPair) {
      const pink = document.createElement('div');
      pink.setAttribute('aria-hidden', 'true');
      pink.style.position = 'absolute';
      pink.style.left = '5px';
      pink.style.top = '5px';
      pink.style.width = 'calc(100% + 4px)';
      pink.style.height = 'calc(100% + 4px)';
      pink.style.background = '#FF48B0';
      pink.style.borderRadius = '12px';
      pink.style.zIndex = '1';
      pink.style.pointerEvents = 'none';
      wrap.appendChild(pink);
    } else {
      const layers = [
        { z: '0', x: 7, y: 8, bg: 'rgba(26, 26, 46, 0.22)', border: 'none' },
        { z: '1', x: 5.5, y: 5.5, bg: '#f3efe6', border: '1px solid #b5ae9f' },
        { z: '2', x: 3.5, y: 3.5, bg: '#faf8f2', border: '1px solid #c2bbb0' },
        { z: '3', x: 1.8, y: 1.8, bg: '#ffffff', border: '1px solid #ccc6b9' },
      ];
      for (const l of layers) {
        wrap.appendChild(criarCamadaOffset(l.z, l.x, l.y, l.bg, l.border, radius));
      }
    }

    el.parentNode.insertBefore(wrap, el);
    if (el.tagName === 'IMG') {
      el.style.display = 'block';
    }
    el.style.position = 'relative';
    el.style.zIndex = '4';
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.margin = '0';
    el.style.left = 'auto';
    el.style.top = 'auto';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.transform = 'none';
    el.style.borderRadius = radius;
    el.style.boxShadow = 'none';
    el.style.border = isPair ? '3px solid #FFE800' : '1px solid rgba(26, 26, 46, 0.25)';
    wrap.appendChild(el);
  });
}

function materializarStamp(clone) {
  const stamp = clone.querySelector('.stamp');
  if (!stamp || !stamp.parentNode) return;

  const cs = getComputedStyle(stamp);
  const radius = cs.borderRadius || '30px';
  const stampWrap = document.createElement('div');
  stampWrap.className = 'exp-stamp-wrap';
  stampWrap.style.position = 'absolute';
  stampWrap.style.left = cs.left;
  stampWrap.style.right = cs.right;
  stampWrap.style.bottom = cs.bottom;
  stampWrap.style.top = cs.top;
  stampWrap.style.transform = cs.transform === 'none' ? '' : cs.transform;
  stampWrap.style.transformOrigin = cs.transformOrigin;
  stampWrap.style.zIndex = cs.zIndex && cs.zIndex !== 'auto' ? cs.zIndex : '2';
  stampWrap.style.overflow = 'visible';

  const layers = [
    { z: '0', x: 17, y: 19, bg: 'rgba(26, 26, 46, 0.28)', border: 'none' },
    { z: '1', x: 14, y: 14, bg: '#f3efe6', border: '1.5px solid #c6bfb0' },
    { z: '2', x: 9.5, y: 9.5, bg: '#faf8f2', border: '1.5px solid #cfc9bc' },
    { z: '3', x: 5, y: 5, bg: '#ffffff', border: '1.5px solid #d5cfc3' },
  ];
  for (const l of layers) {
    stampWrap.appendChild(criarCamadaOffset(l.z, l.x, l.y, l.bg, l.border, radius));
  }

  stamp.parentNode.insertBefore(stampWrap, stamp);
  stamp.style.position = 'relative';
  stamp.style.left = 'auto';
  stamp.style.right = 'auto';
  stamp.style.top = 'auto';
  stamp.style.bottom = 'auto';
  stamp.style.transform = 'none';
  stamp.style.zIndex = '4';
  stamp.style.boxShadow = 'none';
  stampWrap.appendChild(stamp);
}

function materializarBadgeEPill(clone) {
  const pill = clone.querySelector('.trait-pill');
  if (pill && pill.parentNode) {
    const pillWrap = document.createElement('div');
    pillWrap.className = 'exp-pill-wrap';
    pillWrap.style.position = 'relative';
    pillWrap.style.display = 'inline-grid';

    const pink = document.createElement('div');
    pink.setAttribute('aria-hidden', 'true');
    pink.style.position = 'absolute';
    pink.style.left = '3px';
    pink.style.top = '3px';
    pink.style.width = '100%';
    pink.style.height = '100%';
    pink.style.background = '#FF48B0';
    pink.style.borderRadius = '99px';
    pink.style.zIndex = '0';
    pink.style.pointerEvents = 'none';

    pill.parentNode.insertBefore(pillWrap, pill);
    pill.style.position = 'relative';
    pill.style.zIndex = '1';
    pill.style.boxShadow = 'none';
    pillWrap.append(pink, pill);
  }

  const badge = clone.querySelector('.badge');
  if (badge && badge.parentNode) {
    const cs = getComputedStyle(badge);
    const badgeWrap = document.createElement('div');
    badgeWrap.className = 'exp-badge-wrap';
    badgeWrap.style.position = 'relative';
    badgeWrap.style.alignSelf = 'center';
    badgeWrap.style.margin = cs.margin;
    badgeWrap.style.width = cs.width;
    badgeWrap.style.height = cs.height;
    badgeWrap.style.display = 'block';

    const outerRing = document.createElement('div');
    outerRing.setAttribute('aria-hidden', 'true');
    outerRing.style.position = 'absolute';
    outerRing.style.inset = '-22px';
    outerRing.style.borderRadius = '50%';
    outerRing.style.background = 'rgba(255, 72, 176, 0.12)';
    outerRing.style.zIndex = '0';
    outerRing.style.pointerEvents = 'none';

    const innerRing = document.createElement('div');
    innerRing.setAttribute('aria-hidden', 'true');
    innerRing.style.position = 'absolute';
    innerRing.style.inset = '-10px';
    innerRing.style.borderRadius = '50%';
    innerRing.style.background = 'rgba(0, 120, 191, 0.16)';
    innerRing.style.zIndex = '0';
    innerRing.style.pointerEvents = 'none';

    badge.parentNode.insertBefore(badgeWrap, badge);
    badge.style.margin = '0';
    badge.style.position = 'relative';
    badge.style.zIndex = '1';
    badge.style.boxShadow = 'none';
    const orbit = badge.querySelector('.orbit');
    if (orbit) orbit.style.zIndex = '3';
    const textDiv = [...badge.children].find((el) => !el.classList.contains('orbit'));
    if (textDiv) {
      textDiv.style.position = 'relative';
      textDiv.style.zIndex = '2';
    }
    badgeWrap.append(outerRing, innerRing, badge);
  }
}

function materializarSombrasParaExportacao(clone) {
  materializarTextShadows(clone);
  materializarCapas3d(clone);
  materializarStamp(clone);
  materializarBadgeEPill(clone);
}

export async function renderCardToBlob(slideEl) {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const stage = document.createElement('div');
  stage.className = 'export-stage';

  const deck = document.createElement('div');
  deck.className = 'export-deck';

  const clone = slideEl.cloneNode(true);
  finalizarEstadosNoClone(clone);
  await prepararImagensNoClone(clone);

  deck.appendChild(clone);
  stage.appendChild(deck);
  document.body.appendChild(stage);

  // Garante imagens decodificadas e layout estabilizado antes de materializar camadas e capturar
  await Promise.all(
    [...clone.querySelectorAll('img')].map((img) =>
      typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve()
    )
  );
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  materializarSombrasParaExportacao(clone);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  try {
    // Warm-up para o iOS Safari / WebKit rasterizar imagens dentro de <foreignObject>
    if (clone.querySelectorAll('img').length > 0) {
      await toCanvas(clone, {
        width: 450,
        height: 800,
        pixelRatio: 1,
        cacheBust: false,
      }).catch(() => {});
    }
    const rawCanvas = await toCanvas(clone, {
      width: 450,
      height: 800,
      pixelRatio: 2.4,
      cacheBust: false,
    });

    // Normaliza exatamente para 1080 x 1920 px
    const outCanvas = document.createElement('canvas');
    outCanvas.width = 1080;
    outCanvas.height = 1920;
    const ctx = outCanvas.getContext('2d');
    ctx.drawImage(rawCanvas, 0, 0, 1080, 1920);

    const blob = await new Promise((resolve, reject) => {
      outCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao gerar PNG'))), 'image/png');
    });

    return { blob, width: 1080, height: 1920 };
  } finally {
    stage.remove();
  }
}

function nomeArquivoCard(slideEl, index, ano) {
  const num = String(index + 1).padStart(2, '0');
  const id = slideEl.dataset.cardId || 'card';
  return `paginas-viradas-${ano}-${num}-${id}.png`;
}

export async function downloadSingleCard(slideEl, index, ano) {
  const { blob } = await renderCardToBlob(slideEl);
  const filename = nomeArquivoCard(slideEl, index, ano);
  dispararDownload(blob, filename);
  return filename;
}

export async function downloadAllCardsZip(slides, { ano, onProgress } = {}) {
  const zip = new JSZip();
  for (let i = 0; i < slides.length; i += 1) {
    onProgress?.(i + 1, slides.length);
    const { blob } = await renderCardToBlob(slides[i]);
    const filename = nomeArquivoCard(slides[i], i, ano);
    zip.file(filename, blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipName = `paginas-viradas-${ano}.zip`;
  dispararDownload(zipBlob, zipName);
  return zipName;
}

export async function sharePreparedFileToInstagram(file, filename, fallbackBlob = null) {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ files: [file] });
      return { mode: 'shared', filename };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { mode: 'cancelled', filename };
      }
      if (err && err.name === 'NotAllowedError') {
        return { mode: 'needs-tap', file, blob: fallbackBlob || file, filename };
      }
    }
  }

  if (fallbackBlob) {
    dispararDownload(fallbackBlob, filename);
    return { mode: 'download-fallback', filename };
  }
  return { mode: 'unsupported', filename };
}

export async function shareCardToInstagram(slideEl, index, ano) {
  const { blob } = await renderCardToBlob(slideEl);
  const filename = nomeArquivoCard(slideEl, index, ano);
  const file = new File([blob], filename, { type: 'image/png' });

  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    const res = await sharePreparedFileToInstagram(file, filename, blob);
    if (res.mode !== 'unsupported') {
      return res;
    }
  }

  // Fallback para desktop ou navegadores sem Web Share de arquivos: baixa o PNG 1080x1920
  dispararDownload(blob, filename);
  return { mode: 'download-fallback', filename };
}
