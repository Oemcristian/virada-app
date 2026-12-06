import { contarLivrosRascunho } from '../core/storage.js';
import { plural } from '../core/format.js';

export function mountHomeView(
  container,
  { rascunho, onImportCsv, onManual, onLoadExample, onResumeDraft, onClearDraft },
) {
  const anoSelecionado = 2026;
  const qtdRascunho = rascunho ? contarLivrosRascunho(rascunho) : 0;

  container.innerHTML = `
    <div class="app-shell">
      <main class="home-wrap">
        <div class="home-layout">
          <div class="home-main-col">
            <section class="home-card">
              <span class="home-kicker">Retrospectiva literária</span>
              <h1 class="home-title">Páginas<br>Viradas</h1>
              <div class="home-sub">
                <span>suas leituras de</span>
                <span class="year-pill">2026</span>
              </div>
              <p class="home-desc">
                Transforme suas leituras do ano em cards animados no formato stories, prontos para baixar em PNG e postar.
              </p>
            </section>

            <div id="home-status" class="status-banner" hidden></div>

            ${
              rascunho && qtdRascunho > 0
                ? `
              <section id="home-draft-banner" class="draft-banner">
                <div class="draft-info">
                  <strong>Rascunho salvo no navegador</strong>
                  <span>${qtdRascunho} ${plural(qtdRascunho, 'obra', 'obras')} de ${rascunho.ano}</span>
                </div>
                <div class="draft-actions">
                  <button type="button" id="btn-resume-draft" class="btn btn-primary btn-sm">
                    Continuar (${qtdRascunho} ${plural(qtdRascunho, 'obra', 'obras')})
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
              <button type="button" id="btn-manual" class="btn btn-primary">
                Começar
              </button>

              <div class="home-actions-secondary">
                <button type="button" id="btn-example" class="btn btn-outline">
                  Ver exemplo
                </button>
                <button type="button" id="btn-import-csv" class="btn btn-outline">
                  Importar CSV
                </button>
              </div>
              <input id="csv-file-input" type="file" accept=".csv,text/csv" aria-label="Importar arquivo CSV do Goodreads" hidden>
            </section>

            <aside class="home-tip">
              <strong>Como exportar do Goodreads:</strong> acesse <em>My Books → Import and export → Export Library</em> e envie o arquivo <code>.csv</code> aqui.
            </aside>
          </div>

          <aside class="home-mockup" aria-label="Prévia de um card do Páginas Viradas">
            <div class="mockup-phone">
              <div class="mockup-bars" aria-hidden="true"><i></i><i></i><i class="on"></i><i></i><i></i></div>
              <div class="mockup-card">
                <div class="mockup-ribbon" aria-hidden="true"></div>
                <div class="mockup-vstrip"><span class="mockup-vnum">5.934</span></div>
                <div class="mockup-pcol">
                  <div>
                    <div class="mockup-title">Páginas<br>Viradas</div>
                    <div class="mockup-mono">em 2026</div>
                  </div>
                  <div class="mockup-stat">
                    <b class="pk">18</b>
                    <span>páginas por dia</span>
                  </div>
                  <div class="mockup-stat">
                    <b>12</b>
                    <span>obras concluídas</span>
                  </div>
                  <div class="mockup-stat">
                    <b>495</b>
                    <span>páginas por obra</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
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
