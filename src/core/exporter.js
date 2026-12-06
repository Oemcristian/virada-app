import { toCanvas } from 'html-to-image';
import JSZip from 'jszip';
import { fmt } from './format.js';

const dataUrlCache = new Map();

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
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    dataUrlCache.set(src, dataUrl);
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
          try {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth || 1;
            c.height = img.naturalHeight || 1;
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
      if (!src) return;

      // Imagens locais (/covers/... ou ./...) funcionam diretamente na mesma origem
      const isLocal = src.startsWith('/') || src.startsWith('./') || src.startsWith(window.location.origin);
      if (isLocal) return;

      const dataUrl = await urlParaDataUrl(src);
      if (dataUrl) {
        img.setAttribute('src', dataUrl);
        return;
      }

      // Fallback seguro caso o servidor externo bloqueie CORS na captura do canvas
      const fallback = document.createElement('div');
      fallback.className = `${img.className || 'cv'} fake`;
      const inlineStyle = img.getAttribute('style');
      if (inlineStyle) fallback.setAttribute('style', inlineStyle);
      const titleSpan = document.createElement('span');
      titleSpan.textContent = img.getAttribute('alt') || 'Livro';
      fallback.appendChild(titleSpan);
      img.replaceWith(fallback);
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

  // Garante imagens decodificadas e layout estabilizado antes de capturar
  await Promise.all(
    [...clone.querySelectorAll('img')].map((img) =>
      typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve()
    )
  );
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  try {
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
