import { contarLivrosRascunho } from '../core/storage.js';

export function mountHomeView(
  container,
  { rascunho, onImportCsv, onManual, onLoadExample, onResumeDraft, onClearDraft },
) {
  const anoSelecionado = 2026;
  const qtdRascunho = rascunho ? contarLivrosRascunho(rascunho) : 0;

  container.innerHTML = `
    <div class="app-shell">
      <main class="home-wrap">
        <section class="home-card">
          <span class="home-kicker">Retrospectiva literária</span>
          <h1 class="home-title">Páginas<br>Viradas</h1>
          <div class="home-sub">
            <span>livros lidos em</span>
            <span class="year-pill">2026</span>
          </div>
          <p class="home-desc">
            Transforme suas leituras do ano em uma retrospectiva animada no formato stories, pronta para salvar e postar. Tudo roda só no seu navegador.
          </p>
        </section>

        <div id="home-status" class="status-banner" hidden></div>

        ${
          rascunho && qtdRascunho > 0
            ? `
          <section id="home-draft-banner" class="draft-banner">
            <div class="draft-info">
              <strong>Rascunho salvo no navegador</strong>
              <span>${qtdRascunho} ${qtdRascunho === 1 ? 'livro' : 'livros'} de ${rascunho.ano}</span>
            </div>
            <div class="draft-actions">
              <button type="button" id="btn-resume-draft" class="btn btn-primary btn-sm">
                Continuar rascunho (${qtdRascunho} ${qtdRascunho === 1 ? 'livro' : 'livros'} de ${rascunho.ano})
              </button>
              <button type="button" id="btn-clear-draft" class="draft-clear-btn">
                Descartar
              </button>
            </div>
          </section>
        `
            : ''
        }

        <section class="home-actions">
          <button type="button" id="btn-import-csv" class="btn btn-primary">
            Importar do Goodreads (CSV)
          </button>
          <input id="csv-file-input" type="file" accept=".csv,text/csv" hidden>

          <button type="button" id="btn-manual" class="btn btn-secondary">
            Preencher na mão
          </button>

          <button type="button" id="btn-example" class="btn btn-accent">
            Ver exemplo
          </button>
        </section>

        <aside class="home-tip">
          <strong>Como exportar do Goodreads:</strong> acesse <em>My Books → Import and export → Export Library</em> e envie o arquivo <code>.csv</code> aqui.
        </aside>
      </main>
    </div>
  `;

  const fileInput = container.querySelector('#csv-file-input');
  const importBtn = container.querySelector('#btn-import-csv');
  const manualBtn = container.querySelector('#btn-manual');
  const exampleBtn = container.querySelector('#btn-example');
  const resumeDraftBtn = container.querySelector('#btn-resume-draft');
  const clearDraftBtn = container.querySelector('#btn-clear-draft');
  const statusEl = container.querySelector('#home-status');

  const showError = (msg) => {
    statusEl.hidden = false;
    statusEl.textContent = msg;
  };

  importBtn.addEventListener('click', () => {
    fileInput.value = '';
    fileInput.click();
  });

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      onImportCsv(text, anoSelecionado);
    } catch (err) {
      showError(`Não foi possível ler o arquivo CSV: ${err.message}`);
    }
  });

  manualBtn.addEventListener('click', () => {
    onManual(anoSelecionado);
  });

  resumeDraftBtn?.addEventListener('click', () => {
    if (rascunho) onResumeDraft?.(rascunho);
  });

  clearDraftBtn?.addEventListener('click', () => {
    onClearDraft?.();
    container.querySelector('#home-draft-banner')?.remove();
  });

  exampleBtn.addEventListener('click', async () => {
    exampleBtn.disabled = true;
    const originalText = exampleBtn.textContent;
    exampleBtn.textContent = 'Carregando exemplo...';
    try {
      await onLoadExample(anoSelecionado);
    } catch (err) {
      showError(`Erro ao carregar exemplo: ${err.message}`);
      exampleBtn.disabled = false;
      exampleBtn.textContent = originalText;
    }
  });
}
