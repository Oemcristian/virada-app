import { GENEROS, TIPOS } from '../data/generos.js';
import { criarLivroVazio } from '../core/csvParser.js';
import {
  buscarMetadadosLivro,
  buscarSugestoesLivros,
  enriquecerLivros,
  salvarNoCache,
} from '../core/covers.js';
import { temDadosNoRascunho } from '../core/storage.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

function contarPendentes(livros) {
  return livros.filter((l) => !l.genero || !l.paginas || Number(l.paginas) <= 0).length;
}

function temObraPronta(livros) {
  return livros.some(
    (l) => l.status === 'Concluído' && String(l.titulo || '').trim().length > 0
  );
}

export function mountReviewView(container, state, callbacks) {
  const { onBackHome, onChangeYear, onGenerateStories, onStateChange, onClearDraft } = callbacks;
  let cancelled = false;
  let enrichRunId = 0;
  let acTimer = null;
  let acController = null;
  let acOpenIdx = -1;
  let acItems = [];
  let acHighlight = -1;

  const closeAutocomplete = () => {
    clearTimeout(acTimer);
    acTimer = null;
    if (acController) {
      acController.abort();
      acController = null;
    }
    if (acOpenIdx !== -1) {
      const openList = container.querySelector(`[data-ac-list="${acOpenIdx}"]`);
      if (openList) {
        openList.hidden = true;
        openList.innerHTML = '';
      }
    }
    container.querySelectorAll('.ac-dropdown').forEach((el) => {
      el.hidden = true;
      el.innerHTML = '';
    });
    acOpenIdx = -1;
    acItems = [];
    acHighlight = -1;
  };

  const formatarResumo = (livros) => {
    const concluidos = livros.filter((l) => l.status === 'Concluído').length;
    const abandonados = livros.filter((l) => l.status === 'Abandonado').length;
    const detalhes =
      abandonados > 0
        ? `${concluidos} ${concluidos === 1 ? 'concluído' : 'concluídos'} e ${abandonados} ${abandonados === 1 ? 'abandonado' : 'abandonados'}`
        : `${concluidos} ${concluidos === 1 ? 'concluído' : 'concluídos'}`;
    return `<strong>${livros.length}</strong> ${livros.length === 1 ? 'livro encontrado' : 'livros encontrados'} em ${state.ano} (${detalhes}).`;
  };

  const render = () => {
    closeAutocomplete();
    const livros = state.livros;
    const pendentes = contarPendentes(livros);
    const podeGerar = temObraPronta(livros);

    const anosSelect =
      state.anosDisponiveis && state.anosDisponiveis.length > 0
        ? state.anosDisponiveis
        : [state.ano];

    container.innerHTML = `
      <div class="app-shell">
        <main class="review-wrap">
          <header class="review-header">
            <div class="review-title-block">
              <h1>Revisão de ${state.ano}</h1>
              <p class="review-summary" id="review-summary">
                ${formatarResumo(livros)}
              </p>
              <span id="draft-status" class="draft-status">${
                temDadosNoRascunho(state) ? 'Rascunho salvo no navegador' : 'Salvo automaticamente ao digitar'
              }</span>
            </div>
            <div class="review-controls">
              ${
                anosSelect.length > 1
                  ? `<label for="review-year" style="font-size:13px;font-weight:700">Ano:</label>
                     <select id="review-year" class="year-select">
                       ${anosSelect.map((a) => `<option value="${a}" ${a === state.ano ? 'selected' : ''}>${a}</option>`).join('')}
                     </select>`
                  : ''
              }
              <button type="button" id="btn-clear-all" class="btn btn-secondary btn-sm">Limpar tudo</button>
              <button type="button" id="btn-back-home" class="btn btn-secondary btn-sm">← Início</button>
              <button type="button" id="btn-generate-top" class="btn btn-primary btn-sm" ${podeGerar ? '' : 'disabled'}>Gerar stories →</button>
            </div>
          </header>

          <div id="covers-progress" class="covers-progress" hidden></div>

          ${
            pendentes > 0
              ? `<div class="review-alert" id="review-alert">
                  ${pendentes} ${pendentes === 1 ? 'livro está' : 'livros estão'} com páginas ou gênero vazios (destacados em amarelo).
                </div>`
              : ''
          }

          <section class="books-list" id="books-list">
            ${
              livros.length === 0
                ? `<div class="status-banner">Nenhum livro listado em ${state.ano}. Clique em "+ Adicionar livro" abaixo ou troque o ano acima.</div>`
                : livros.map((livro, idx) => renderBookRow(livro, idx)).join('')
            }
          </section>

          <section class="quote-box">
            <h2>Frase do ano (opcional)</h2>
            <textarea id="quote-text" rows="2" placeholder="Cole aqui uma frase marcante que você anotou este ano...">${esc(state.fraseDoAno?.texto || '')}</textarea>
            <div class="quote-box-grid">
              <div class="field span-12" style="grid-column:auto">
                <label for="quote-book">Livro</label>
                <input id="quote-book" type="text" placeholder="Ex.: A Guerra dos Tronos" value="${esc(state.fraseDoAno?.livro || '')}">
              </div>
              <div class="field span-12" style="grid-column:auto">
                <label for="quote-author">Autor</label>
                <input id="quote-author" type="text" placeholder="Ex.: George R. R. Martin" value="${esc(state.fraseDoAno?.autor || '')}">
              </div>
            </div>
          </section>

          <footer class="review-bottom-bar">
            <button type="button" id="btn-add-book" class="btn btn-secondary">+ Adicionar livro</button>
            <button type="button" id="btn-generate-bottom" class="btn btn-primary" ${podeGerar ? '' : 'disabled'}>
              Gerar stories →
            </button>
          </footer>
        </main>
      </div>
    `;

    bindEvents();
  };

  const renderCoverThumb = (livro) =>
    livro.capa
      ? `<img class="cover-thumb" src="${esc(livro.capa)}" alt="Capa de ${esc(livro.titulo)}">`
      : `<div class="cover-placeholder">${esc(livro.titulo || 'Sem capa')}</div>`;

  const renderBookRow = (livro, idx) => {
    const semGenero = !livro.genero;
    const semPaginas = !livro.paginas || Number(livro.paginas) <= 0;

    return `
      <article class="book-row" data-index="${idx}">
        <div class="book-cover-col">
          <div class="cover-preview-slot">${renderCoverThumb(livro)}</div>
          <label class="upload-cover-label">
            Enviar capa
            <input type="file" accept="image/*" data-action="upload-cover" data-index="${idx}" hidden>
          </label>
          <button type="button" class="btn-fetch-cover" data-action="fetch-cover" data-index="${idx}">
            Buscar capa
          </button>
        </div>

        <div class="book-fields">
          <div class="field field-title-ac">
            <label>Título</label>
            <input type="text" data-field="titulo" data-index="${idx}" value="${esc(livro.titulo)}" placeholder="Digite o título para buscar..." autocomplete="off">
            <div class="ac-dropdown" data-ac-list="${idx}" role="listbox" hidden></div>
          </div>

          <div class="field">
            <label>Autor</label>
            <input type="text" data-field="autor" data-index="${idx}" value="${esc(livro.autor)}" placeholder="Nome do autor">
          </div>

          <div class="field span-3">
            <label>Tipo</label>
            <select data-field="tipo" data-index="${idx}">
              ${TIPOS.map((t) => `<option value="${t}" ${livro.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>

          <div class="field span-3 ${semGenero ? 'campo-vazio' : ''}">
            <label>Gênero</label>
            <select data-field="genero" data-index="${idx}">
              <option value="">Selecione...</option>
              ${GENEROS.map((g) => `<option value="${g}" ${livro.genero === g ? 'selected' : ''}>${g}</option>`).join('')}
            </select>
          </div>

          <div class="field span-2 ${semPaginas ? 'campo-vazio' : ''}">
            <label>Páginas</label>
            <input type="number" min="1" step="1" data-field="paginas" data-index="${idx}" value="${livro.paginas ?? ''}" placeholder="Ex.: 320">
          </div>

          <div class="field span-2">
            <label>Nota (0–5)</label>
            <input type="number" min="0" max="5" step="1" data-field="nota" data-index="${idx}" value="${livro.nota ?? 0}">
          </div>

          <div class="field span-2">
            <label>Trechos</label>
            <input type="number" min="0" step="1" data-field="trechos" data-index="${idx}" value="${livro.trechos ?? 0}">
          </div>

          <div class="field span-4">
            <label>Data de conclusão</label>
            <input type="date" data-field="data" data-index="${idx}" value="${esc(livro.data)}">
          </div>

          <div class="field span-4">
            <label>Status</label>
            <select data-field="status" data-index="${idx}">
              <option value="Concluído" selected>Concluído</option>
            </select>
          </div>

          <div class="book-footer-actions">
            <span style="font-size:12px;opacity:.65">${livro.isbn ? `ISBN: ${esc(livro.isbn)}` : ''}</span>
            <button type="button" class="btn-remove" data-action="remove" data-index="${idx}">Remover</button>
          </div>
        </div>
      </article>
    `;
  };

  const updateRowDom = (idx, { force = false } = {}) => {
    const livro = state.livros[idx];
    const row = container.querySelector(`.book-row[data-index="${idx}"]`);
    if (!livro || !row) return;

    const slot = row.querySelector('.cover-preview-slot');
    if (slot) slot.innerHTML = renderCoverThumb(livro);

    const titInput = row.querySelector('input[data-field="titulo"]');
    if (titInput && (force || document.activeElement !== titInput)) {
      titInput.value = livro.titulo || '';
    }

    const autInput = row.querySelector('input[data-field="autor"]');
    if (autInput && (force || document.activeElement !== autInput)) {
      autInput.value = livro.autor || '';
    }

    const tipoSelect = row.querySelector('select[data-field="tipo"]');
    if (tipoSelect && (force || document.activeElement !== tipoSelect)) {
      tipoSelect.value = livro.tipo || 'Livro';
    }

    const pagInput = row.querySelector('input[data-field="paginas"]');
    if (pagInput && (force || document.activeElement !== pagInput)) {
      pagInput.value = livro.paginas ?? '';
      pagInput.closest('.field')?.classList.toggle('campo-vazio', !livro.paginas || Number(livro.paginas) <= 0);
    }

    const genSelect = row.querySelector('select[data-field="genero"]');
    if (genSelect && (force || document.activeElement !== genSelect)) {
      genSelect.value = livro.genero || '';
      genSelect.closest('.field')?.classList.toggle('campo-vazio', !livro.genero);
    }

    const isbnSpan = row.querySelector('.book-footer-actions span');
    if (isbnSpan) {
      isbnSpan.textContent = livro.isbn ? `ISBN: ${livro.isbn}` : '';
    }

    refreshSummaryAndAlert();
  };

  const refreshSummaryAndAlert = () => {
    const livros = state.livros;
    const pendentes = contarPendentes(livros);

    const summaryEl = container.querySelector('#review-summary');
    if (summaryEl) {
      summaryEl.innerHTML = formatarResumo(livros);
    }

    const draftStatusEl = container.querySelector('#draft-status');
    if (draftStatusEl) {
      if (state.draftErro) {
        draftStatusEl.textContent = 'Não foi possível salvar no navegador';
      } else {
        draftStatusEl.textContent = temDadosNoRascunho(state)
          ? 'Rascunho salvo no navegador'
          : 'Salvo automaticamente ao digitar';
      }
    }

    const podeGerar = temObraPronta(livros);
    const btnTop = container.querySelector('#btn-generate-top');
    const btnBottom = container.querySelector('#btn-generate-bottom');
    if (btnTop) btnTop.disabled = !podeGerar;
    if (btnBottom) btnBottom.disabled = !podeGerar;

    const existingAlert = container.querySelector('#review-alert');
    if (pendentes > 0) {
      const msg = `${pendentes} ${pendentes === 1 ? 'livro está' : 'livros estão'} com páginas ou gênero vazios (destacados em amarelo).`;
      if (existingAlert) {
        existingAlert.textContent = msg;
      } else {
        const listEl = container.querySelector('#books-list');
        if (listEl) {
          listEl.insertAdjacentHTML('beforebegin', `<div class="review-alert" id="review-alert">${msg}</div>`);
        }
      }
    } else if (existingAlert) {
      existingAlert.remove();
    }
  };

  const startAutoCoverSearch = () => {
    enrichRunId += 1;
    const myRunId = enrichRunId;
    enriquecerLivros(state.livros, {
      isCancelled: () => cancelled || myRunId !== enrichRunId,
      onProgress: (done, total) => {
        if (cancelled || myRunId !== enrichRunId) return;
        const progressEl = container.querySelector('#covers-progress');
        if (!progressEl) return;
        if (done < total) {
          progressEl.hidden = false;
          progressEl.textContent = `Buscando capas em português e metadados... (${done}/${total})`;
        } else {
          progressEl.hidden = true;
        }
      },
      onBookUpdate: (_, livro) => {
        if (cancelled || myRunId !== enrichRunId) return;
        const curIdx = state.livros.indexOf(livro);
        if (curIdx === -1) return;
        updateRowDom(curIdx);
        onStateChange?.({ auto: true });
      },
    });
  };

  const renderAcItems = (listEl) => {
    listEl.innerHTML = acItems
      .map((item, i) => {
        const subPartes = [
          item.autor,
          item.paginas ? `${item.paginas} p.` : '',
          item.genero || '',
        ].filter(Boolean);
        return `
          <button type="button" class="ac-item${i === acHighlight ? ' active' : ''}" data-ac-pick="${i}" role="option">
            ${
              item.capa
                ? `<img class="ac-thumb" src="${esc(item.capa)}" alt="">`
                : `<div class="ac-thumb-empty">Sem capa</div>`
            }
            <div class="ac-meta">
              <span class="ac-title">${esc(item.titulo)}</span>
              <span class="ac-sub">${esc(subPartes.join(' · ') || 'Clique para preencher')}</span>
            </div>
          </button>
        `;
      })
      .join('');
  };

  const applySuggestion = (idx, item) => {
    const livro = state.livros[idx];
    if (!livro || !item) return;
    livro.titulo = item.titulo || livro.titulo;
    if (item.autor) livro.autor = item.autor;
    if (item.capa) {
      livro.capa = item.capa;
      livro.capaManual = false;
    }
    if (item.paginas) livro.paginas = item.paginas;
    if (item.genero) livro.genero = item.genero;
    if (item.tipo) livro.tipo = item.tipo;
    if (item.isbn) livro.isbn = item.isbn;
    if (item.anoPublicacao) livro.anoPublicacao = item.anoPublicacao;

    salvarNoCache(livro, item);
    closeAutocomplete();
    updateRowDom(idx, { force: true });
    onStateChange?.();
  };

  const triggerAutocomplete = (idx, query) => {
    clearTimeout(acTimer);
    acTimer = null;
    const q = String(query || '').trim();
    if (q.length < 2) {
      closeAutocomplete();
      return;
    }

    acTimer = setTimeout(async () => {
      if (cancelled || !state.livros[idx]) return;
      if (acController) acController.abort();

      if (acOpenIdx !== -1 && acOpenIdx !== idx) {
        const prev = container.querySelector(`[data-ac-list="${acOpenIdx}"]`);
        if (prev) {
          prev.hidden = true;
          prev.innerHTML = '';
        }
      }

      const listEl = container.querySelector(`[data-ac-list="${idx}"]`);
      if (!listEl) return;

      acOpenIdx = idx;
      acItems = [];
      acHighlight = -1;
      listEl.hidden = false;
      listEl.innerHTML = '<div class="ac-status">Buscando livros...</div>';

      const ctrl = new AbortController();
      acController = ctrl;
      try {
        const results = await buscarSugestoesLivros(q, { signal: ctrl.signal });
        if (cancelled || ctrl.signal.aborted || acController !== ctrl || acOpenIdx !== idx) {
          return;
        }
        const currentListEl = container.querySelector(`[data-ac-list="${idx}"]`);
        if (!currentListEl) return;

        if (!results.length) {
          acItems = [];
          currentListEl.hidden = false;
          currentListEl.innerHTML =
            '<div class="ac-status">Nenhum livro encontrado — você pode digitar livremente.</div>';
          return;
        }

        acItems = results;
        acHighlight = -1;
        currentListEl.hidden = false;
        renderAcItems(currentListEl);
      } catch {
        if (ctrl.signal.aborted || acController !== ctrl || acOpenIdx !== idx) return;
        const currentListEl = container.querySelector(`[data-ac-list="${idx}"]`);
        if (currentListEl) {
          currentListEl.hidden = false;
          currentListEl.innerHTML =
            '<div class="ac-status">Não foi possível buscar agora — você pode digitar livremente.</div>';
        }
      }
    }, 320);
  };

  const bindEvents = () => {
    container.querySelector('#btn-clear-all')?.addEventListener('click', () => {
      enrichRunId += 1;
      cancelled = false;
      state.livros = [criarLivroVazio(state.ano)];
      state.livrosAnoAnterior = [];
      state.fraseDoAno = { texto: '', livro: '', autor: '' };
      state.registrosCsv = null;
      state.anosDisponiveis = [];
      onClearDraft?.();
      render();
      container.querySelector('input[data-field="titulo"][data-index="0"]')?.focus();
    });

    container.querySelector('#btn-back-home')?.addEventListener('click', () => {
      cancelled = true;
      onBackHome();
    });
    container.querySelector('#btn-generate-top')?.addEventListener('click', () => {
      cancelled = true;
      onGenerateStories();
    });
    container.querySelector('#btn-generate-bottom')?.addEventListener('click', () => {
      cancelled = true;
      onGenerateStories();
    });

    container.querySelector('#review-year')?.addEventListener('change', (e) => {
      cancelled = true;
      onChangeYear(Number(e.target.value));
    });

    container.querySelector('#btn-add-book')?.addEventListener('click', () => {
      state.livros.push(criarLivroVazio(state.ano));
      onStateChange?.();
      render();
      const lastIdx = state.livros.length - 1;
      const newTitleInput = container.querySelector(`input[data-field="titulo"][data-index="${lastIdx}"]`);
      if (newTitleInput) {
        newTitleInput.focus();
        newTitleInput.closest('.book-row')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

    const quoteText = container.querySelector('#quote-text');
    const quoteBook = container.querySelector('#quote-book');
    const quoteAuthor = container.querySelector('#quote-author');
    const syncQuote = () => {
      state.fraseDoAno = {
        texto: quoteText.value,
        livro: quoteBook.value,
        autor: quoteAuthor.value,
      };
      onStateChange?.();
    };
    quoteText?.addEventListener('input', syncQuote);
    quoteBook?.addEventListener('input', syncQuote);
    quoteAuthor?.addEventListener('input', syncQuote);

    container.querySelector('#books-list')?.addEventListener('input', (e) => {
      const target = e.target;
      const idx = Number(target.dataset.index);
      const field = target.dataset.field;
      if (!Number.isInteger(idx) || !field || !state.livros[idx]) return;

      const livro = state.livros[idx];
      if (field === 'paginas') {
        const val = parseInt(target.value, 10);
        livro.paginas = Number.isFinite(val) && val > 0 ? val : null;
        target.closest('.field')?.classList.toggle('campo-vazio', !livro.paginas);
      } else if (field === 'nota') {
        const val = Number(target.value);
        livro.nota = Number.isFinite(val) ? Math.max(0, Math.min(5, Math.round(val))) : 0;
      } else if (field === 'trechos') {
        const val = parseInt(target.value, 10);
        livro.trechos = Number.isFinite(val) && val >= 0 ? val : 0;
      } else {
        livro[field] = target.value;
        if (field === 'genero') {
          target.closest('.field')?.classList.toggle('campo-vazio', !livro.genero);
        }
      }

      refreshSummaryAndAlert();
      onStateChange?.();
      if (field === 'titulo') {
        triggerAutocomplete(idx, target.value);
      }
    });

    container.querySelector('#books-list')?.addEventListener('focusin', (e) => {
      const target = e.target;
      if (target?.dataset?.field !== 'titulo') return;
      const idx = Number(target.dataset.index);
      if (!Number.isInteger(idx)) return;
      if (String(target.value || '').trim().length >= 2) {
        triggerAutocomplete(idx, target.value);
      }
    });

    container.querySelector('#books-list')?.addEventListener('keydown', (e) => {
      const target = e.target;
      if (target?.dataset?.field !== 'titulo') return;
      const idx = Number(target.dataset.index);
      if (!Number.isInteger(idx) || acOpenIdx !== idx) return;

      if (e.key === 'Escape') {
        closeAutocomplete();
        return;
      }

      if (!acItems.length) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        acHighlight = (acHighlight + 1) % acItems.length;
        const listEl = container.querySelector(`[data-ac-list="${idx}"]`);
        if (listEl) renderAcItems(listEl);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        acHighlight = acHighlight <= 0 ? acItems.length - 1 : acHighlight - 1;
        const listEl = container.querySelector(`[data-ac-list="${idx}"]`);
        if (listEl) renderAcItems(listEl);
      } else if (e.key === 'Enter' && acHighlight >= 0 && acItems[acHighlight]) {
        e.preventDefault();
        applySuggestion(idx, acItems[acHighlight]);
      }
    });

    container.querySelector('#books-list')?.addEventListener('mousedown', (e) => {
      const itemBtn = e.target.closest('.ac-item');
      if (!itemBtn) return;
      e.preventDefault();
      const pickIdx = Number(itemBtn.dataset.acPick);
      const listEl = itemBtn.closest('[data-ac-list]');
      const rowIdx = listEl ? Number(listEl.dataset.acList) : acOpenIdx;
      if (Number.isInteger(pickIdx) && Number.isInteger(rowIdx) && acItems[pickIdx]) {
        applySuggestion(rowIdx, acItems[pickIdx]);
      }
    });

    const booksListEl = container.querySelector('#books-list');

    booksListEl?.addEventListener(
      'error',
      (e) => {
        if (e.target?.classList?.contains('ac-thumb')) {
          e.target.style.display = 'none';
        }
      },
      true
    );

    booksListEl?.addEventListener('change', (e) => {
      const target = e.target;
      if (target.dataset.action === 'upload-cover') {
        const idx = Number(target.dataset.index);
        const livro = state.livros[idx];
        const file = target.files && target.files[0];
        if (!file || !livro) return;
        const myRunId = enrichRunId;
        const reader = new FileReader();
        reader.onload = () => {
          if (cancelled || myRunId !== enrichRunId) return;
          const curIdx = state.livros.indexOf(livro);
          if (curIdx === -1) return;
          livro.capa = String(reader.result || '');
          livro.capaManual = true;
          onStateChange?.();
          updateRowDom(curIdx);
        };
        reader.readAsDataURL(file);
      }
    });

    booksListEl?.addEventListener('focusout', async (e) => {
      const target = e.target;
      const idx = Number(target?.dataset?.index);
      const field = target?.dataset?.field;
      if (field === 'titulo') {
        const acWrap = target.closest('.field-title-ac');
        if (!e.relatedTarget || !acWrap?.contains(e.relatedTarget)) {
          closeAutocomplete();
        }
      }
      if (!Number.isInteger(idx) || (field !== 'autor' && field !== 'titulo')) return;
      const livro = state.livros[idx];
      if (!livro || livro.capa || livro.capaManual || livro._autoBuscando) return;
      if (String(livro.titulo || '').trim().length < 2 || String(livro.autor || '').trim().length < 2) return;

      const myRunId = enrichRunId;
      livro._autoBuscando = true;
      try {
        const meta = await buscarMetadadosLivro(livro);
        if (cancelled || myRunId !== enrichRunId) return;
        const curIdx = state.livros.indexOf(livro);
        if (curIdx === -1) return;
        let mudou = false;
        if (meta.capa && !livro.capa && !livro.capaManual) {
          livro.capa = meta.capa;
          mudou = true;
        }
        if (meta.paginas && !livro.paginas) {
          livro.paginas = meta.paginas;
          mudou = true;
        }
        if (meta.genero && !livro.genero) {
          livro.genero = meta.genero;
          mudou = true;
        }
        if (meta.anoPublicacao && !livro.anoPublicacao) {
          livro.anoPublicacao = meta.anoPublicacao;
        }
        if (mudou) {
          updateRowDom(curIdx);
          onStateChange?.();
        }
      } finally {
        livro._autoBuscando = false;
      }
    });

    booksListEl?.addEventListener('click', async (e) => {
      const removeBtn = e.target.closest('[data-action="remove"]');
      if (removeBtn) {
        const idx = Number(removeBtn.dataset.index);
        if (!Number.isInteger(idx)) return;
        state.livros.splice(idx, 1);
        onStateChange?.();
        render();
        return;
      }

      const fetchBtn = e.target.closest('[data-action="fetch-cover"]');
      if (fetchBtn) {
        const idx = Number(fetchBtn.dataset.index);
        const livro = state.livros[idx];
        if (!livro) return;
        const myRunId = enrichRunId;
        fetchBtn.disabled = true;
        fetchBtn.textContent = 'Buscando...';
        try {
          const meta = await buscarMetadadosLivro(livro, { forcar: true });
          if (cancelled || myRunId !== enrichRunId) return;
          const curIdx = state.livros.indexOf(livro);
          if (curIdx === -1) return;
          if (meta.capa) {
            livro.capa = meta.capa;
            livro.capaManual = false;
          }
          if (meta.paginas && !livro.paginas) livro.paginas = meta.paginas;
          if (meta.genero && !livro.genero) livro.genero = meta.genero;
          if (meta.anoPublicacao && !livro.anoPublicacao) livro.anoPublicacao = meta.anoPublicacao;
          onStateChange?.();
          updateRowDom(curIdx);
        } finally {
          if (fetchBtn.isConnected) {
            fetchBtn.disabled = false;
            fetchBtn.textContent = 'Buscar capa';
          }
        }
      }
    });
  };

  const onDocClick = (e) => {
    if (!e.target.closest('.field-title-ac')) {
      closeAutocomplete();
    }
  };
  document.addEventListener('click', onDocClick);

  render();
  startAutoCoverSearch();

  return () => {
    cancelled = true;
    closeAutocomplete();
    document.removeEventListener('click', onDocClick);
  };
}
