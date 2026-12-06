import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import catalogo from '../src/data/recomendacoes.json' with { type: 'json' };
import { EXEMPLO_STORIES } from '../src/data/exemploStories.js';
import { parseGoodreadsCsv } from '../src/core/csvParser.js';
import { finalizarEstadosNoClone } from '../src/core/exporter.js';
import {
  aplicarMascaraDataBr,
  dataBrParaIso,
  fmt,
  formatarAlturaPilha,
  isoParaDataBr,
  plural,
} from '../src/core/format.js';
import {
  calcularMetricas,
  deduplicarLivros,
  encontrarIndicesDuplicados,
} from '../src/core/metrics.js';
import { calcularPerfil } from '../src/core/profiles.js';
import { calcularRecomendacoes } from '../src/core/recommendations.js';
import { buildCardsData, renderRecommendationCardInnerHtml } from '../src/ui/cards.js';
import {
  formatarResumoRevisao,
  GERAR_DESABILITADO_MSG,
  PAGINAS_ERRO_MSG,
  temObraPronta,
  validarPaginasInput,
} from '../src/ui/reviewView.js';
import { calcularValorContador } from '../src/ui/storyViewer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const refDate = new Date(2026, 11, 5); // 5 de dezembro de 2026 (339 dias decorridos)

function stripTags(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function resumirCards(livros, nomeCenario) {
  const m = calcularMetricas({ livros, ano: 2026, dataReferencia: refDate });
  const p = calcularPerfil(m);
  const rec = calcularRecomendacoes({ metricas: m, perfil: p, livrosLidos: livros });
  const cards = buildCardsData(m, { perfil: p, recomendacoes: rec });

  const resumo = {
    cenario: nomeCenario,
    podeGerar: temObraPronta(livros),
    totalCards: cards.length,
    cardIds: cards.map((c) => c.id).join(', '),
    cover_ano: m.ano,
    pages_total: fmt(m.total),
    pages_porDia: fmt(m.porDia),
    pages_obras: m.obras,
    pages_mediaPorObra: fmt(m.mediaPaginas),
    torre_altura: formatarAlturaPilha(m.alturaExataM),
    torre_folhas: fmt(m.folhas),
    tl_mesesComLeitura: m.mesesComLeitura,
    author: m.autorDoAno && m.autorDoAno.obras >= 2
      ? `${m.autorDoAno.nome}: ${m.autorDoAno.obras} obras, ${fmt(m.autorDoAno.paginas)} pág. (${m.autorDoAno.pctPaginas}%)`
      : '—',
    genre: m.generoDoAno
      ? `${m.generoDoAno.nome}: ${m.generoDoAno.obras}/${m.obras} (${Math.round(m.generoDoAno.fracao * 100)}%), ${fmt(m.generoDoAno.paginas)} pág.`
      : '—',
    marks_trechos: m.trechos,
    type_perfil: `${p.nome} (${p.valor} ${p.selo})${p.traco ? ` | +traço: ${p.traco.nome} [${p.traco.texto}]` : ''}`,
    end_resumo: `${fmt(m.total)} pág. | ${m.obras} ${plural(m.obras, 'obra', 'obras')}`,
  };

  return { m, p, rec, cards, resumo };
}

// =====================================================================
// ITEM 1: Contadores animados (sem negativos, easeOutCubic, max 1,2s)
// =====================================================================
{
  assert.equal(calcularValorContador(2032, -500), 0, 'Elapsed negativo não pode dar número negativo');
  assert.equal(calcularValorContador(2032, 0), 0);
  assert.equal(calcularValorContador(2032, 600), 1778);
  assert.equal(calcularValorContador(2032, 1200), 2032);
  assert.equal(calcularValorContador(2032, 5000), 2032, 'Não deve passar do alvo');
  assert.equal(calcularValorContador(-50, 500), 0, 'Alvo negativo deve clamp para 0');
}

// =====================================================================
// ITEM 6: Validação de páginas (1 a 5000, mantém valor digitado)
// =====================================================================
{
  assert.deepEqual(validarPaginasInput(''), { valido: true, vazio: true, valor: null, erro: '' });
  assert.deepEqual(validarPaginasInput('1'), { valido: true, vazio: false, valor: 1, erro: '' });
  assert.deepEqual(validarPaginasInput('5000'), { valido: true, vazio: false, valor: 5000, erro: '' });
  assert.deepEqual(validarPaginasInput('0'), { valido: false, vazio: false, valor: null, erro: PAGINAS_ERRO_MSG });
  assert.deepEqual(validarPaginasInput('-10'), { valido: false, vazio: false, valor: null, erro: PAGINAS_ERRO_MSG });
  assert.deepEqual(validarPaginasInput('5001'), { valido: false, vazio: false, valor: null, erro: PAGINAS_ERRO_MSG });
  assert.deepEqual(validarPaginasInput('12.5'), { valido: false, vazio: false, valor: null, erro: PAGINAS_ERRO_MSG });
}

// =====================================================================
// ITEM 7: Função plural(n, singular, plural) e textos de 1 obra
// =====================================================================
{
  assert.equal(plural(1, 'obra', 'obras'), 'obra');
  assert.equal(plural(0, 'obra', 'obras'), 'obras');
  assert.equal(plural(2, 'obra', 'obras'), 'obras');

  // 1 obra de Não-Ficção -> Aprendiz Eterno ("1 leitura de não-ficção", "1 aula particular")
  const mNf = calcularMetricas({
    livros: [
      { id: 'nf1', titulo: 'Essencialismo', autor: 'Greg McKeown', tipo: 'Livro', genero: 'Não-Ficção', paginas: 272, nota: 4, data: '2026-03-01', status: 'Concluído' },
    ],
    ano: 2026,
    dataReferencia: refDate,
  });
  const pNf = calcularPerfil(mNf);
  assert.equal(pNf.nome, 'Aprendiz Eterno');
  assert.ok(pNf.texto.includes('1 leitura de não-ficção'), pNf.texto);
  assert.equal(pNf.selo, 'aula particular');
}

// =====================================================================
// ITEM 8: Pilha em cm abaixo de 1 m + 0 páginas = 0%
// =====================================================================
{
  assert.equal(formatarAlturaPilha(0.004), '0,4 cm');
  assert.equal(formatarAlturaPilha(0.17), '17 cm');
  assert.equal(formatarAlturaPilha(2.11), '2,11 m');
  assert.equal(formatarAlturaPilha(0), '0 cm');

  const mZero = calcularMetricas({ livros: [{ id: 'z1', titulo: 'Sem pág', autor: 'Autor', tipo: 'Livro', genero: 'Romance', paginas: null, status: 'Concluído' }], ano: 2026, dataReferencia: refDate });
  const cardsZero = buildCardsData(mZero);
  const torreZero = cardsZero.find((c) => c.id === 'torre');
  assert.ok(torreZero.html.includes('0%'), 'Com 0 páginas deve mostrar 0%');
  assert.ok(!torreZero.html.includes('1%'));
}

// =====================================================================
// ITEM 9: Card dos meses com empate
// =====================================================================
{
  const livrosEmpate = [
    { id: 'm1', titulo: 'Livro Jan', autor: 'A1', tipo: 'Livro', genero: 'Romance', paginas: 200, nota: 4, data: '2026-01-15', status: 'Concluído' },
    { id: 'm2', titulo: 'Livro Fev', autor: 'A2', tipo: 'Livro', genero: 'Romance', paginas: 200, nota: 4, data: '2026-02-15', status: 'Concluído' },
    { id: 'm3', titulo: 'Livro Mar', autor: 'A3', tipo: 'Livro', genero: 'Romance', paginas: 200, nota: 4, data: '2026-03-15', status: 'Concluído' },
  ];
  const mEmpate = calcularMetricas({ livros: livrosEmpate, ano: 2026, dataReferencia: refDate });
  const tlCard = buildCardsData(mEmpate).find((c) => c.id === 'tl');
  assert.ok(tlCard.html.includes('uma leitura por mês, constante o ano todo'), stripTags(tlCard.html));
  assert.ok(!tlCard.html.includes('com destaque para janeiro'));
}

// =====================================================================
// ITEM 10 & 12: Exportação PNG sem Amazon + Capas fallback Amazon por isbn10
// =====================================================================
{
  const allRecs = [...Object.values(catalogo.generos).flat(), ...catalogo.padrao];
  const mariana = allRecs.find((x) => x.titulo === 'As coisas que perdemos no fogo');
  const andar = allRecs.find((x) => x.titulo === 'O andar do bêbado');
  assert.equal(mariana?.isbn10, '8551001442');
  assert.equal(andar?.isbn10, '8537801550');

  const rec = calcularRecomendacoes({
    metricas: {
      concluidos: [{ id: 't1', titulo: 'Drácula', autor: 'Bram Stoker', tipo: 'Livro', genero: 'Terror', paginas: 400, nota: 5, status: 'Concluído' }],
      abandonados: [],
      autorDoAno: { nome: 'Bram Stoker', obras: 1, paginas: 400, pctPaginas: 100 },
      generoDoAno: { nome: 'Terror', obras: 1, paginas: 400, fracao: 1 },
      generos: [{ nome: 'Terror', obras: 1, paginas: 400, fracao: 1 }],
    },
    perfil: { id: 'terror', nome: 'Colecionador de Calafrios' },
  });
  assert.equal(rec.destaque.titulo, 'As coisas que perdemos no fogo');
  assert.equal(
    rec.destaque.capaFallbackAmazon,
    'https://images-na.ssl-images-amazon.com/images/P/8551001442.01.MZZZZZZZ.jpg'
  );

  const recHtml = renderRecommendationCardInnerHtml(rec);
  assert.ok(recHtml.includes('data-fallback-amazon="https://images-na.ssl-images-amazon.com/images/P/8551001442.01.MZZZZZZZ.jpg"'));

  // Simula clone de exportação para garantir remoção completa de Amazon (links, textos e imagens Amazon)
  const makeEl = (attrs = {}) => {
    const el = {
      ...attrs,
      removed: false,
      style: {},
      dataset: { ...(attrs.dataset || {}) },
      attributes: { ...(attrs.attributes || {}) },
      classList: {
        _set: new Set(attrs.classes || []),
        add(c) { this._set.add(c); },
        contains(c) { return this._set.has(c); },
      },
      remove() { this.removed = true; },
      removeAttribute(name) { delete this.attributes[name]; },
      getAttribute(name) { return this.attributes[name] ?? null; },
    };
    return el;
  };
  const amazonCta = makeEl({ classes: ['rec-cta'] });
  const amazonDisc = makeEl({ classes: ['rec-disclosure'] });
  const amazonAltCta = makeEl({ classes: ['rec-alt-cta'] });
  const altLink = makeEl({ classes: ['rec-alt'], attributes: { href: 'https://www.amazon.com.br/dp/123', target: '_blank', rel: 'sponsored' } });
  const amazonImg = makeEl({ dataset: { noExport: 'true' }, attributes: { src: 'https://images-na.ssl-images-amazon.com/images/P/8551001442.01.MZZZZZZZ.jpg' } });
  const exportUrl = makeEl({ classes: ['rec-export-url'] });
  let appendedWm = null;

  const mockClone = {
    dataset: { cardId: 'rec' },
    classList: {
      _set: new Set(['s', 'paper', 'rec']),
      add(c) { this._set.add(c); },
      contains(c) { return this._set.has(c); },
    },
    querySelector(sel) {
      if (sel === '.export-wm') return appendedWm;
      if (sel === '.rec-export-url') return exportUrl;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '.rec-cta, .rec-disclosure, .rec-alt-cta') return [amazonCta, amazonDisc, amazonAltCta];
      if (sel === '.rec-alt, a[href*="amazon"]') return [altLink];
      if (sel === 'img') return [amazonImg];
      return [];
    },
    appendChild(el) {
      appendedWm = el;
    },
  };

  const prevDoc = globalThis.document;
  globalThis.document = { createElement: () => makeEl() };
  try {
    finalizarEstadosNoClone(mockClone);
  } finally {
    globalThis.document = prevDoc;
  }
  assert.equal(amazonCta.removed, true);
  assert.equal(amazonDisc.removed, true);
  assert.equal(amazonAltCta.removed, true);
  assert.equal(amazonImg.removed, true);
  assert.equal(altLink.attributes.href, undefined);
  assert.equal(exportUrl.style.display, 'none');
  assert.equal(appendedWm?.textContent, 'paginasviradas.com.br');
}

// =====================================================================
// ITEM 11: Tela de revisão sem mencionar livros abandonados + "X obras"
// =====================================================================
{
  const csvPath = path.resolve(__dirname, '../dados/exemplo-cris-goodreads.csv');
  const parsed = parseGoodreadsCsv(fs.readFileSync(csvPath, 'utf-8'), 2026);
  const resumoHtml = formatarResumoRevisao(parsed.livrosDoAno, 2026);
  assert.equal(resumoHtml, '<strong>18</strong> obras em 2026.');
  assert.ok(!/abandonad/i.test(resumoHtml));
}

// =====================================================================
// TESTE (a): 1 livro de 80 páginas
// =====================================================================
const testeA = [
  { id: 'a1', titulo: 'O Pequeno Príncipe', autor: 'Antoine de Saint-Exupéry', tipo: 'Livro', genero: 'Clássico', paginas: 80, nota: 5, trechos: 1, data: '2026-06-15', anoPublicacao: 1943, status: 'Concluído' },
];
const resA = resumirCards(testeA, '(a) 1 livro de 80 páginas');
assert.equal(resA.m.obras, 1);
assert.equal(resA.m.total, 80);
assert.equal(resA.m.mediaPaginas, 80);
assert.equal(resA.resumo.torre_altura, '0,4 cm');
assert.ok(resA.cards.find((c) => c.id === 'pages').html.includes('1'));
assert.ok(resA.cards.find((c) => c.id === 'pages').html.includes('obra concluída'));
assert.ok(resA.cards.find((c) => c.id === 'torre').html.includes('0,4 cm'));
assert.ok(resA.cards.find((c) => c.id === 'end').html.includes('1 obra'));
assert.ok(resA.cards.find((c) => c.id === 'end').html.includes('1 trecho'));
// Verifica também perfil padrão com 1 obra: "1 obra" e selo "história"
const resAPadrao = resumirCards(
  [{ id: 'ap1', titulo: 'O Pequeno Livro', autor: 'Autor A', tipo: 'Livro', genero: '', paginas: 80, nota: 4, data: '2026-06-15', status: 'Concluído' }],
  '(a-padrao)'
);
assert.ok(resAPadrao.p.texto.includes('1 obra, 80 páginas'), resAPadrao.p.texto);
assert.equal(resAPadrao.p.selo, 'história');

// =====================================================================
// TESTE (b): 3 livros com um sem páginas (It 1104 + O iluminado 464 + 1 sem páginas)
// =====================================================================
const testeB = [
  { id: 'b1', titulo: 'It: a coisa', autor: 'Stephen King', tipo: 'Livro', genero: 'Terror', paginas: 1104, nota: 5, data: '2026-02-10', status: 'Concluído' },
  { id: 'b2', titulo: 'O Iluminado', autor: 'Stephen King', tipo: 'Livro', genero: 'Terror', paginas: 464, nota: 5, data: '2026-05-20', status: 'Concluído' },
  { id: 'b3', titulo: 'Drácula', autor: 'Bram Stoker', tipo: 'Livro', genero: 'Terror', paginas: null, nota: 4, data: '2026-08-01', status: 'Concluído' },
];
const resB = resumirCards(testeB, '(b) 3 livros com 1 sem páginas');
assert.equal(resB.m.obras, 3);
assert.equal(resB.m.obrasComPaginas, 2);
assert.equal(resB.m.total, 1568);
assert.equal(resB.m.mediaPaginas, 784);
assert.equal(resB.m.mediaPaginasLivros, 784);
assert.equal(resB.m.autorDoAno.pctPaginas, 100);
assert.equal(resB.p.traco?.nome, 'Devorador de Calhamaços');
assert.ok(resB.p.traco?.texto.includes('784'), 'Traço deve mostrar exatamente a mesma média (784) do card 2');
assert.ok(resB.cards.find((c) => c.id === 'pages').html.includes('784'));
assert.ok(resB.cards.find((c) => c.id === 'author').html.includes('100% das páginas lidas no ano'));

// =====================================================================
// TESTE (c): Linha em branco não deve gerar
// =====================================================================
const testeC = [
  { id: 'c1', titulo: '   ', autor: '', tipo: 'Livro', genero: '', paginas: null, nota: 0, data: '2026-12-01', status: 'Concluído' },
];
const resC = resumirCards(testeC, '(c) linha em branco');
assert.equal(resC.resumo.podeGerar, false, GERAR_DESABILITADO_MSG);
assert.equal(resC.m.obras, 0);
assert.equal(resC.m.total, 0);
assert.equal(resC.resumo.torre_altura, '0 cm');
assert.ok(resC.cards.find((c) => c.id === 'torre').html.includes('0%'), '0 páginas deve mostrar 0% na pilha');
assert.equal(temObraPronta([{ titulo: 'Livro Sem Páginas', paginas: null, status: 'Concluído' }]), false);
assert.equal(temObraPronta([{ titulo: '', paginas: 200, status: 'Concluído' }]), false);

// =====================================================================
// TESTE (d): O Iluminado duas vezes (duplicado)
// =====================================================================
const testeD = [
  { id: 'd1', titulo: 'O Iluminado', autor: 'Stephen King', tipo: 'Livro', genero: 'Terror', paginas: 464, nota: 5, data: '2026-04-10', status: 'Concluído' },
  { id: 'd2', titulo: 'o iluminado', autor: 'stephen king', tipo: 'Livro', genero: 'Terror', paginas: 464, nota: 5, data: '2026-04-10', status: 'Concluído' },
];
const dupIdxs = encontrarIndicesDuplicados(testeD);
assert.equal(dupIdxs.has(0), false);
assert.equal(dupIdxs.has(1), true, 'Segunda ocorrência de O Iluminado deve ser marcada como duplicada');
assert.equal(deduplicarLivros(testeD).length, 1);
const resD = resumirCards(testeD, '(d) O Iluminado duas vezes');
assert.equal(resD.m.obras, 1);
assert.equal(resD.m.total, 464);
assert.equal(resD.m.mediaPaginas, 464);
assert.equal(resD.resumo.torre_altura, '2,3 cm');

// =====================================================================
// LAYOUT & ACESSIBILIDADE: Data dd/mm/aaaa + 5 estrelas sempre alinhadas
// =====================================================================
{
  assert.equal(isoParaDataBr('2026-05-09'), '09/05/2026');
  assert.equal(isoParaDataBr('2026-02-30'), '');
  assert.equal(dataBrParaIso('09/05/2026'), '2026-05-09');
  assert.equal(dataBrParaIso('30/02/2026'), '');
  assert.equal(aplicarMascaraDataBr('09052026'), '09/05/2026');
  assert.equal(aplicarMascaraDataBr('0905'), '09/05');

  // Card top e card author renderizam sempre 5 estrelas (com .star-empty quando nota < 5)
  const topCardB = resB.cards.find((c) => c.id === 'top');
  assert.ok(topCardB.html.includes('stars-wrap'));
  assert.ok(topCardB.html.includes('aria-label="4 de 5 estrelas"'));
  assert.ok(topCardB.html.includes('class="star-empty"'));

  const authorBooksMixed = [
    { id: 'au1', titulo: 'Livro 1', autor: 'Autor X', tipo: 'Livro', genero: 'Romance', paginas: 200, nota: 3, data: '2026-01-10', status: 'Concluído' },
    { id: 'au2', titulo: 'Livro 2', autor: 'Autor X', tipo: 'Livro', genero: 'Romance', paginas: 200, nota: 5, data: '2026-02-10', status: 'Concluído' },
  ];
  const authorCard = buildCardsData(calcularMetricas({ livros: authorBooksMixed, ano: 2026, dataReferencia: refDate })).find((c) => c.id === 'author');
  assert.ok(authorCard.html.includes('aria-label="3 de 5 estrelas"'));
  assert.ok(authorCard.html.includes('aria-label="5 de 5 estrelas"'));
  assert.ok(authorCard.html.includes('class="star-empty"'));
}

// =====================================================================
// CONTEÚDO & VISUAL RISO: Meses, Traço, Trechos, Frase, Exemplo 12 livros
// =====================================================================
{
  // Meses: sem caixas vazias (.mo.empty) e título "N meses com leitura"
  const tlCardA = resA.cards.find((c) => c.id === 'tl');
  assert.ok(!tlCardA.html.includes('mo empty'), 'Não deve renderizar meses vazios');
  assert.ok(tlCardA.html.includes('1 mês com leitura.'), tlCardA.html);
  assert.ok(tlCardA.html.includes('s tl paper light-ui'));

  // Traço visível no card de perfil e sem "não te satisfaz"
  const typeCardB = resB.cards.find((c) => c.id === 'type');
  assert.ok(typeCardB.html.includes('trait-desc'), 'Texto do traço deve aparecer no card');
  assert.ok(!typeCardB.html.includes('não te satisfaz'));
  assert.ok(typeCardB.html.includes('s type paper light-ui'));

  // Explorador com <= 1 mangá não deve falar em "mangás de centenas de capítulos"
  const livrosExpSemManga = [
    { id: 'e1', titulo: 'O Império Final', autor: 'Brandon Sanderson', tipo: 'Livro', genero: 'Fantasia', paginas: 608, nota: 5, data: '2026-03-01', status: 'Concluído' },
    { id: 'e2', titulo: 'A Guerra dos Tronos', autor: 'George R. R. Martin', tipo: 'Livro', genero: 'Fantasia', paginas: 592, nota: 5, data: '2026-06-01', status: 'Concluído' },
  ];
  const pExp = calcularPerfil(calcularMetricas({ livros: livrosExpSemManga, ano: 2026, dataReferencia: refDate }));
  assert.equal(pExp.nome, 'Explorador de Mundos');
  assert.ok(!pExp.texto.includes('mangás de centenas de capítulos'), pExp.texto);

  // Trechos marcados: 1 livro => "todos em {título}"
  const marksCardA = resA.cards.find((c) => c.id === 'marks');
  assert.ok(marksCardA.html.includes('todos em O Pequeno Príncipe'), marksCardA.html);

  // Frase do ano: título do livro aparece uma vez só
  const quoteCard = buildCardsData(resA.m, {
    fraseDoAno: { texto: 'Só se vê bem com o coração.', livro: 'O Pequeno Príncipe', autor: 'Saint-Exupéry' },
  }).find((c) => c.id === 'quote');
  const ocorrenciasTitulo = quoteCard.html.split('O Pequeno Príncipe').length - 1;
  assert.equal(ocorrenciasTitulo, 1, 'Título do livro na Frase do ano deve aparecer apenas 1 vez');

  // Exemplo direto: 12 livros coerentes (páginas reais <= 1000)
  assert.equal(EXEMPLO_STORIES.livros.length, 12);
  for (const livro of EXEMPLO_STORIES.livros) {
    assert.ok(livro.paginas >= 1 && livro.paginas <= 1000, `${livro.titulo} tem páginas fora do esperado`);
  }
  const mEx = calcularMetricas({
    livros: EXEMPLO_STORIES.livros,
    livrosAnoAnterior: EXEMPLO_STORIES.livrosAnoAnterior,
    ano: EXEMPLO_STORIES.ano,
    dataReferencia: refDate,
  });
  const pEx = calcularPerfil(mEx);
  assert.equal(pEx.nome, 'Explorador de Mundos');
  assert.ok(!pEx.texto.includes('mangás de centenas de capítulos'));
}

console.table([resA.resumo, resB.resumo, resC.resumo, resD.resumo]);
console.log('bugsFix.test.js PASSOU! Todos os 12 itens e testes (a)-(d) verificados.');
