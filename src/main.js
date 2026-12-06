import { inject, pageview } from '@vercel/analytics';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/cards.css';

import { criarLivroVazio, filtrarPorAno, parseGoodreadsCsv } from './core/csvParser.js';
import { buscarMetadadosLivro, testarImagem } from './core/covers.js';
import { EXEMPLO_STORIES } from './data/exemploStories.js';
import { calcularMetricas } from './core/metrics.js';
import { calcularPerfil } from './core/profiles.js';
import {
  buscarRecomendacaoReservaOpenLibrary,
  calcularRecomendacoes,
  capaRecomendacaoAmazon,
  capaRecomendacaoOpenLibrary,
} from './core/recommendations.js';
import {
  carregarRascunho,
  limparRascunho,
  salvarRascunho,
  temDadosNoRascunho,
} from './core/storage.js';
import {
  downloadAllCardsZip,
  downloadSingleCard,
  shareCardToInstagram,
  sharePreparedFileToInstagram,
} from './core/exporter.js';
import { mountHomeView } from './ui/homeView.js';
import { mountReviewView } from './ui/reviewView.js';
import { buildCardsHtml, renderRecommendationCardInnerHtml } from './ui/cards.js';
import { mountStoryViewer } from './ui/storyViewer.js';

inject({ disableAutoTrack: true });

function normalizarPathname(pathname) {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

const rotaInicial = normalizarPathname(window.location.pathname) === '/a' ? '/a' : '/';

function navegarPara(rota, historyState = {}) {
  const atual = normalizarPathname(window.location.pathname);
  if (atual !== rota) {
    window.history.pushState(historyState, '', rota);
    pageview({ route: rota, path: rota });
  }
}

function restaurarRotaInicial() {
  const atual = normalizarPathname(window.location.pathname);
  if (atual === '/stories' || atual === '/recomendacao') {
    window.history.replaceState({}, '', rotaInicial);
  }
}

{
  const pathAtual = normalizarPathname(window.location.pathname);
  const rotaRegistro = pathAtual === '/a' ? '/a' : '/';
  pageview({
    route: rotaRegistro,
    path: rotaRegistro + window.location.search,
  });
}

const app = document.getElementById('app');

const state = {
  view: 'home',
  ano: 2026,
  registrosCsv: null,
  anosDisponiveis: [],
  livros: [],
  livrosAnoAnterior: [],
  fraseDoAno: { texto: '', livro: '', autor: '' },
  viewer: null,
  cleanupReview: null,
  cleanupStories: null,
  ehExemplo: false,
  draftErro: false,
};

let draftSaveTimer = null;

function atualizarBadgeRascunho() {
  const el = document.querySelector('#draft-status');
  if (!el) return;
  if (state.draftErro) {
    el.textContent = 'Não foi possível salvar no navegador';
  }
}

function persistirRascunhoAgora() {
  clearTimeout(draftSaveTimer);
  draftSaveTimer = null;
  if (state.ehExemplo) return;
  if (temDadosNoRascunho(state)) {
    const res = salvarRascunho(state);
    state.draftErro = !res.ok;
    atualizarBadgeRascunho();
  } else {
    state.draftErro = false;
    limparRascunho();
  }
}

function agendarSalvamentoRascunho() {
  clearTimeout(draftSaveTimer);
  draftSaveTimer = setTimeout(() => {
    draftSaveTimer = null;
    if (temDadosNoRascunho(state)) {
      const res = salvarRascunho(state);
      state.draftErro = !res.ok;
      atualizarBadgeRascunho();
    } else {
      state.draftErro = false;
      limparRascunho();
    }
  }, 250);
}

function renderCurrentView() {
  if (state.cleanupStories) {
    state.cleanupStories();
    state.cleanupStories = null;
  }
  if (state.viewer) {
    state.viewer.destroy();
    state.viewer = null;
  }
  if (state.cleanupReview) {
    state.cleanupReview();
    state.cleanupReview = null;
  }

  document.body.classList.toggle('mode-stories', state.view === 'stories');

  if (state.view === 'home') {
    const rascunho = carregarRascunho();
    mountHomeView(app, {
      anoInicial: state.ano,
      rascunho,
      onImportCsv: (csvText, anoEscolhido) => {
        const parsed = parseGoodreadsCsv(csvText, anoEscolhido);
        state.ehExemplo = false;
        state.ano = parsed.ano;
        state.registrosCsv = parsed.registros;
        state.anosDisponiveis = parsed.anosDisponiveis;
        state.livros = parsed.livrosDoAno;
        state.livrosAnoAnterior = parsed.livrosAnoAnterior;
        state.fraseDoAno = { texto: '', livro: '', autor: '' };
        persistirRascunhoAgora();
        state.view = 'review';
        renderCurrentView();
      },
      onManual: (anoEscolhido) => {
        state.ehExemplo = false;
        state.ano = anoEscolhido;
        state.registrosCsv = null;
        state.anosDisponiveis = [];
        state.livros = [criarLivroVazio(anoEscolhido)];
        state.livrosAnoAnterior = [];
        state.fraseDoAno = { texto: '', livro: '', autor: '' };
        state.view = 'review';
        renderCurrentView();
      },
      onResumeDraft: (draft) => {
        state.ehExemplo = false;
        state.ano = draft.ano;
        state.registrosCsv = null;
        state.anosDisponiveis = [];
        state.livros = draft.livros;
        state.livrosAnoAnterior = draft.livrosAnoAnterior || [];
        state.fraseDoAno = draft.fraseDoAno || { texto: '', livro: '', autor: '' };
        state.view = 'review';
        renderCurrentView();
      },
      onClearDraft: () => {
        clearTimeout(draftSaveTimer);
        limparRascunho();
      },
      onLoadExample: async () => {
        state.ehExemplo = true;
        state.ano = EXEMPLO_STORIES.ano;
        state.registrosCsv = null;
        state.anosDisponiveis = [];
        state.livros = EXEMPLO_STORIES.livros.map((l) => ({ ...l }));
        state.livrosAnoAnterior = EXEMPLO_STORIES.livrosAnoAnterior.map((l) => ({ ...l }));
        state.fraseDoAno = { ...EXEMPLO_STORIES.fraseDoAno };
        state.view = 'stories';
        renderCurrentView();
      },
    });
    return;
  }

  if (state.view === 'review') {
    state.cleanupReview = mountReviewView(app, state, {
      onBackHome: () => {
        persistirRascunhoAgora();
        state.view = 'home';
        renderCurrentView();
      },
      onChangeYear: (novoAno) => {
        if (!state.registrosCsv) return;
        const filtrado = filtrarPorAno(state.registrosCsv, novoAno);
        state.ano = filtrado.ano;
        state.livros = filtrado.livrosDoAno;
        state.livrosAnoAnterior = filtrado.livrosAnoAnterior;
        persistirRascunhoAgora();
        renderCurrentView();
      },
      onStateChange: ({ auto } = {}) => {
        if (auto && state.ehExemplo) return;
        state.ehExemplo = false;
        agendarSalvamentoRascunho();
      },
      onClearDraft: () => {
        state.ehExemplo = false;
        clearTimeout(draftSaveTimer);
        draftSaveTimer = null;
        limparRascunho();
      },
      onGenerateStories: () => {
        persistirRascunhoAgora();
        navegarPara('/stories', { view: 'stories' });
        state.view = 'stories';
        renderCurrentView();
      },
    });
    return;
  }

  const metricas = calcularMetricas({
    livros: state.livros,
    livrosAnoAnterior: state.livrosAnoAnterior,
    ano: state.ano,
  });
  const perfil = calcularPerfil(metricas);
  const livrosConhecidos = [...state.livros, ...(state.livrosAnoAnterior || [])];
  const recomendacoes = calcularRecomendacoes({
    metricas,
    perfil,
    livrosLidos: livrosConhecidos,
  });

  const cardsHtml = buildCardsHtml(metricas, {
    fraseDoAno: state.fraseDoAno,
    perfil,
    recomendacoes,
  });

  app.innerHTML = `
    <div class="stories-shell">
      <div id="stories-root"></div>
      <aside class="stories-controls" aria-label="Ações dos stories">
        ${
          state.ehExemplo
            ? `<button type="button" id="btn-make-mine" class="back-review-btn">Fazer o meu</button>`
            : `<button type="button" id="btn-back-review" class="back-review-btn">← Revisão</button>`
        }
        <div class="stories-actions">
          <button type="button" id="btn-download-one" class="story-action-btn primary">Baixar este card</button>
          <button type="button" id="btn-download-zip" class="story-action-btn">Baixar todos (ZIP)</button>
          <button type="button" id="btn-share-ig" class="story-action-btn ig">Instagram</button>
        </div>
      </aside>
    </div>
    <div id="export-toast" class="export-toast" hidden></div>
  `;

  const storiesShell = app.querySelector('.stories-shell');
  const storiesControls = app.querySelector('.stories-controls');
  const syncActionsHeight = () => {
    if (storiesShell && storiesControls) {
      storiesShell.style.setProperty('--actions-h', `${storiesControls.offsetHeight}px`);
    }
  };
  let controlsResizeObserver = null;
  if (typeof ResizeObserver !== 'undefined' && storiesControls) {
    controlsResizeObserver = new ResizeObserver(syncActionsHeight);
    controlsResizeObserver.observe(storiesControls);
  }
  syncActionsHeight();

  const storiesRoot = app.querySelector('#stories-root');
  state.viewer = mountStoryViewer(storiesRoot, cardsHtml, {
    onSlideChange: (_idx, slideEl) => {
      if (slideEl?.dataset?.cardId === 'rec') {
        navegarPara('/recomendacao', { view: 'stories', cardId: 'rec' });
      }
    },
  });

  const storiesAbort = new AbortController();

  const atualizarCapaRecomendacao = async (item) => {
    if (!item?.titulo) return;
    const aplicarCapa = (url, { noExport = false } = {}) => {
      if (!url || state.view !== 'stories' || storiesAbort.signal.aborted) return;
      const wrap = storiesRoot.querySelector('[data-card-id="rec"] .rec-cover-wrap');
      if (!wrap) return;
      const existing = wrap.querySelector('.rec-cover-img');
      if (existing && existing.complete && existing.naturalWidth > 20 && existing.src === url) {
        if (noExport) existing.dataset.noExport = 'true';
        return;
      }
      if (existing) {
        if (noExport) {
          existing.dataset.noExport = 'true';
        } else {
          delete existing.dataset.noExport;
        }
        existing.src = url;
      } else {
        const img = document.createElement('img');
        img.className = 'cv rec-cover-img';
        if (noExport) img.dataset.noExport = 'true';
        img.dataset.fallbackAmazon = item.capaFallbackAmazon || '';
        img.dataset.isbn10 = item.isbn10 || '';
        img.src = url;
        img.alt = item.titulo;
        wrap.appendChild(img);
      }
    };

    const meta = await buscarMetadadosLivro({
      titulo: item.titulo,
      autor: item.autor,
      isbn: item.isbn10 || item.asin,
    });
    if (state.view !== 'stories' || storiesAbort.signal.aborted) return;

    if (meta?.capa && (await testarImagem(meta.capa))) {
      aplicarCapa(meta.capa);
      return;
    }

    const olUrl = capaRecomendacaoOpenLibrary(item);
    if (olUrl && (await testarImagem(olUrl))) {
      aplicarCapa(olUrl);
      return;
    }

    const amazonUrl = item.capaFallbackAmazon || capaRecomendacaoAmazon(item);
    if (amazonUrl && (await testarImagem(amazonUrl))) {
      aplicarCapa(amazonUrl, { noExport: true });
      return;
    }

    // Se nenhuma capa válida (> 20px, sem pixel 1x1) existir, garante o placeholder
    storiesRoot.querySelector('[data-card-id="rec"] .rec-cover-img')?.remove();
  };

  if (recomendacoes.destaque) {
    atualizarCapaRecomendacao(recomendacoes.destaque);
  }

  if (recomendacoes.precisaReservaOpenLibrary && metricas.generoDoAno?.nome) {
    buscarRecomendacaoReservaOpenLibrary(metricas.generoDoAno.nome, livrosConhecidos, {
      signal: storiesAbort.signal,
    }).then((reserva) => {
      if (!reserva || state.view !== 'stories' || storiesAbort.signal.aborted) return;
      const recEl = storiesRoot.querySelector('[data-card-id="rec"]');
      if (!recEl) return;
      const atualizada = {
        ...recomendacoes,
        destaque: reserva,
        alternativas: recomendacoes.todos.filter((x) => x.asin !== reserva.asin).slice(0, 2),
      };
      recEl.innerHTML = renderRecommendationCardInnerHtml(atualizada);
      atualizarCapaRecomendacao(reserva);
    });
  }

  const btnBackReview = app.querySelector('#btn-back-review');
  const btnMakeMine = app.querySelector('#btn-make-mine');
  const btnOne = app.querySelector('#btn-download-one');
  const btnZip = app.querySelector('#btn-download-zip');
  const btnIg = app.querySelector('#btn-share-ig');
  const toast = app.querySelector('#export-toast');
  let toastTimer = null;
  let pendingShare = null;

  const limparPendingShare = () => {
    pendingShare = null;
    if (btnIg) btnIg.textContent = 'Instagram';
  };

  storiesRoot.querySelector('#deck')?.addEventListener(
    'scroll',
    () => {
      if (pendingShare && state.viewer && state.viewer.getCurrentIndex() !== pendingShare.slideIndex) {
        limparPendingShare();
      }
    },
    { passive: true }
  );

  state.cleanupStories = () => {
    storiesAbort.abort();
    controlsResizeObserver?.disconnect();
    controlsResizeObserver = null;
    clearTimeout(toastTimer);
    toastTimer = null;
    pendingShare = null;
  };

  const showToast = (msg, ms = 3600) => {
    clearTimeout(toastTimer);
    toast.hidden = false;
    toast.textContent = msg;
    if (ms > 0) {
      toastTimer = setTimeout(() => {
        toast.hidden = true;
      }, ms);
    }
  };

  const setExportBusy = (busy) => {
    if (btnBackReview) btnBackReview.disabled = busy;
    if (btnMakeMine) btnMakeMine.disabled = busy;
    btnOne.disabled = busy;
    btnZip.disabled = busy;
    btnIg.disabled = busy;
  };

  btnBackReview?.addEventListener('click', () => {
    restaurarRotaInicial();
    state.view = 'review';
    renderCurrentView();
  });

  btnMakeMine?.addEventListener('click', () => {
    restaurarRotaInicial();
    state.ehExemplo = false;
    state.livros = [];
    state.livrosAnoAnterior = [];
    state.fraseDoAno = { texto: '', livro: '', autor: '' };
    state.view = 'home';
    renderCurrentView();
  });

  btnOne?.addEventListener('click', async () => {
    const idx = state.viewer.getCurrentIndex();
    const slides = state.viewer.getSlides();
    const slide = slides[idx];
    if (!slide) return;
    setExportBusy(true);
    showToast('Gerando PNG 1080×1920...', 0);
    try {
      await downloadSingleCard(slide, idx, state.ano);
      showToast('Card salvo em PNG (1080×1920)!');
    } catch (err) {
      showToast(`Erro ao exportar card: ${err.message}`);
    } finally {
      setExportBusy(false);
    }
  });

  btnZip?.addEventListener('click', async () => {
    const slides = state.viewer.getSlides();
    if (!slides.length) return;
    setExportBusy(true);
    try {
      await downloadAllCardsZip(slides, {
        ano: state.ano,
        onProgress: (done, total) => {
          showToast(`Gerando ZIP... (${done}/${total})`, 0);
        },
      });
      showToast(`ZIP com ${slides.length} cards (1080×1920) salvo!`);
    } catch (err) {
      showToast(`Erro ao gerar ZIP: ${err.message}`);
    } finally {
      setExportBusy(false);
    }
  });

  btnIg?.addEventListener('click', async () => {
    const idx = state.viewer.getCurrentIndex();
    const slides = state.viewer.getSlides();
    const slide = slides[idx];
    if (!slide) return;

    // Segundo toque imediato (gesto fresco) quando o navegador bloqueou o share após render assíncrono
    if (pendingShare && pendingShare.slideIndex === idx) {
      const pronto = pendingShare;
      limparPendingShare();
      try {
        const res = await sharePreparedFileToInstagram(pronto.file, pronto.filename, pronto.blob);
        if (res.mode === 'shared') {
          showToast('Card enviado para o Instagram / compartilhamento!');
        } else if (res.mode === 'cancelled') {
          toast.hidden = true;
        } else {
          showToast('PNG 1080×1920 baixado! Abra o Instagram Stories e escolha a imagem na galeria.', 5500);
        }
      } catch (err) {
        showToast(`Erro ao compartilhar: ${err.message}`);
      }
      return;
    }

    limparPendingShare();
    setExportBusy(true);
    showToast('Preparando card para o Instagram...', 0);
    try {
      const res = await shareCardToInstagram(slide, idx, state.ano);
      if (res.mode === 'shared') {
        showToast('Card enviado para o Instagram / compartilhamento!');
      } else if (res.mode === 'cancelled') {
        toast.hidden = true;
      } else if (res.mode === 'needs-tap') {
        pendingShare = { slideIndex: idx, file: res.file, blob: res.blob, filename: res.filename };
        if (btnIg) btnIg.textContent = 'Abrir Instagram';
        showToast("Imagem pronta! Toque em 'Abrir Instagram' para enviar aos Stories.", 6000);
      } else {
        showToast('PNG 1080×1920 baixado! Abra o Instagram Stories e escolha a imagem na galeria.', 5500);
      }
    } catch (err) {
      showToast(`Erro ao compartilhar: ${err.message}`);
    } finally {
      setExportBusy(false);
    }
  });
}

window.addEventListener('popstate', () => {
  const atual = normalizarPathname(window.location.pathname);
  if ((atual === '/' || atual === '/a') && state.view === 'stories') {
    state.view = !state.ehExemplo && state.livros.length > 0 ? 'review' : 'home';
    renderCurrentView();
  }
});

renderCurrentView();
