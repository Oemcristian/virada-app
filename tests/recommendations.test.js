import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import catalogo from '../src/data/recomendacoes.json' with { type: 'json' };
import { AMAZON_TAG } from '../src/config.js';
import { parseGoodreadsCsv } from '../src/core/csvParser.js';
import { calcularMetricas } from '../src/core/metrics.js';
import { calcularPerfil } from '../src/core/profiles.js';
import { calcularRecomendacoes, isbn13ParaIsbn10 } from '../src/core/recommendations.js';
import { normalizarTexto } from '../src/data/generos.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const csvPath = path.resolve(__dirname, '../dados/exemplo-cris-goodreads.csv');
const csvText = fs.readFileSync(csvPath, 'utf-8');

// 1. Valida catálogo novo (60 livros em generos + campo joia booleano)
const todosCatalogo = Object.values(catalogo.generos).flat();
assert.equal(todosCatalogo.length, 60, 'Catálogo deve conter exatamente 60 livros em generos');
for (const item of todosCatalogo) {
  assert.equal(typeof item.joia, 'boolean', `Campo joia obrigatório em ${item.titulo}`);
  assert.ok(item.asin, `ASIN obrigatório em ${item.titulo}`);
}

// 2. Conversão ISBN-13 -> ISBN-10 (usada na reserva Open Library)
assert.equal(isbn13ParaIsbn10('978-85-7657-313-5'), '857657313X');
assert.equal(isbn13ParaIsbn10('9788535914846'), '8535914846');
assert.equal(isbn13ParaIsbn10('6559210235'), '6559210235');

function validarListaRecomendacoes(rec, livrosProibidos, nomeCenario) {
  assert.ok(rec.destaque, `${nomeCenario}: deve ter destaque`);
  assert.equal(rec.todos.length, 3, `${nomeCenario}: deve retornar 3 recomendações`);
  assert.ok(rec.todos.some((x) => x.joia === true), `${nomeCenario}: pelo menos 1 precisa ser joia`);

  const proibidosTitulos = new Set(livrosProibidos.map((l) => normalizarTexto(l.titulo)));
  for (const item of rec.todos) {
    assert.ok(item.linkAmazon.includes(`tag=${AMAZON_TAG}`), `${nomeCenario}: link deve ter AMAZON_TAG`);
    assert.ok(
      item.capaUrl.startsWith('https://covers.openlibrary.org/b/isbn/'),
      `${nomeCenario}: capa deve vir da Open Library por ISBN`
    );
    assert.ok(!proibidosTitulos.has(normalizarTexto(item.titulo)), `${nomeCenario}: não deve recomendar já lido (${item.titulo})`);
  }
}

// 3. Cenário CSV de exemplo (Cris 2026)
const parsed = parseGoodreadsCsv(csvText, 2026);
const livrosCrisTodos = [...parsed.livrosDoAno, ...parsed.livrosAnoAnterior];
const metricasCris = calcularMetricas({
  livros: parsed.livrosDoAno,
  livrosAnoAnterior: parsed.livrosAnoAnterior,
  ano: 2026,
  dataReferencia: new Date(2026, 11, 5),
});
const perfilCris = calcularPerfil(metricasCris);
const recCris = calcularRecomendacoes({
  metricas: metricasCris,
  perfil: perfilCris,
  livrosLidos: livrosCrisTodos,
});
validarListaRecomendacoes(recCris, livrosCrisTodos, 'Exemplo Cris 2026');

// 4. Cenário Só Romance (5 livros de Romance)
const livrosRomance = [
  { id: 'r1', titulo: 'Orgulho e preconceito', autor: 'Jane Austen', tipo: 'Livro', genero: 'Romance', paginas: 424, nota: 5, data: '2026-02-10', status: 'Concluído' },
  { id: 'r2', titulo: 'Razão e sensibilidade', autor: 'Jane Austen', tipo: 'Livro', genero: 'Romance', paginas: 360, nota: 4, data: '2026-03-14', status: 'Concluído' },
  { id: 'r3', titulo: 'É assim que acaba', autor: 'Colleen Hoover', tipo: 'Livro', genero: 'Romance', paginas: 368, nota: 4, data: '2026-05-01', status: 'Concluído' },
  { id: 'r4', titulo: 'Pessoas normais', autor: 'Sally Rooney', tipo: 'Livro', genero: 'Romance', paginas: 264, nota: 5, data: '2026-07-19', status: 'Concluído' },
];
const metricasRomance = calcularMetricas({ livros: livrosRomance, ano: 2026, dataReferencia: new Date(2026, 11, 5) });
const perfilRomance = calcularPerfil(metricasRomance);
const recRomance = calcularRecomendacoes({ metricas: metricasRomance, perfil: perfilRomance, livrosLidos: livrosRomance });
validarListaRecomendacoes(recRomance, livrosRomance, 'Só Romance');

// 5. Cenário Só Terror com autor abandonado (Stephen King penalizado em -3)
const livrosTerror = [
  { id: 't1', titulo: 'O Iluminado', autor: 'Stephen King', tipo: 'Livro', genero: 'Terror', paginas: 520, nota: 0, data: '2026-03-01', status: 'Abandonado' },
  { id: 't2', titulo: 'Frankenstein', autor: 'Mary Shelley', tipo: 'Livro', genero: 'Terror', paginas: 240, nota: 5, data: '2026-04-12', status: 'Concluído' },
  { id: 't3', titulo: 'Drácula', autor: 'Bram Stoker', tipo: 'Livro', genero: 'Terror', paginas: 480, nota: 5, data: '2026-06-20', status: 'Concluído' },
];
const metricasTerror = calcularMetricas({ livros: livrosTerror, ano: 2026, dataReferencia: new Date(2026, 11, 5) });
const perfilTerror = calcularPerfil(metricasTerror);
const recTerror = calcularRecomendacoes({ metricas: metricasTerror, perfil: perfilTerror, livrosLidos: livrosTerror });
validarListaRecomendacoes(recTerror, livrosTerror, 'Terror (com Stephen King abandonado)');
const itemIt = recTerror.ranking.find((x) => x.titulo === 'It: a coisa');
assert.ok(itemIt?.regras.includes('autor_abandonado(-3)'), 'Livro de autor abandonado deve receber penalidade -3');

// 6. Regra de troca obrigatória para garantir pelo menos 1 joia quando topo não tiver joia
const catSintetico = {
  perfis: { romantico: ['Romance'] },
  generos: {
    Romance: [
      { titulo: 'Comum 1', autor: 'Autor A', asin: '1111111111', isbn10: '1111111111', motivo: 'M1', joia: false },
      { titulo: 'Comum 2', autor: 'Autor A', asin: '2222222222', isbn10: '2222222222', motivo: 'M2', joia: false },
      { titulo: 'Comum 3', autor: 'Autor A', asin: '3333333333', isbn10: '3333333333', motivo: 'M3', joia: false },
      { titulo: 'Joia Especial', autor: 'Autor B', asin: '4444444444', isbn10: '4444444444', motivo: 'M4', joia: true },
    ],
  },
  padrao: [],
};
const metricasSint = {
  concluidos: [],
  abandonados: [],
  autorDoAno: { nome: 'Autor A', obras: 3 },
  generoDoAno: { nome: 'Romance', obras: 3 },
  generos: [{ nome: 'Romance', obras: 3 }],
};
const recSint = calcularRecomendacoes({ metricas: metricasSint, perfil: { id: 'romantico', nome: 'Romântico Incurável' }, catalogo: catSintetico });
assert.equal(recSint.todos[2].titulo, 'Joia Especial', 'Última alternativa deve ser trocada pela joia quando não há joia no top 3');

// 7. Cenário sem nenhum livro / fallback padrão
const recVazio = calcularRecomendacoes({ metricas: { concluidos: [], abandonados: [], generos: [] }, perfil: null });
assert.equal(recVazio.precisaReservaOpenLibrary, true);
assert.equal(recVazio.origem, 'padrao');
validarListaRecomendacoes(recVazio, [], 'Sem match / Padrão');

// Tabela resumida no console (Prompt 10)
const linhas = [
  ['Exemplo Cris 2026', perfilCris.nome, recCris],
  ['Só Romance', perfilRomance.nome, recRomance],
  ['Terror (King abandonado)', perfilTerror.nome, recTerror],
  ['Sem match (Padrão)', 'Padrão', recVazio],
].flatMap(([cenario, perfilNome, r]) =>
  r.todos.map((item, idx) => ({
    cenario,
    perfil: perfilNome,
    posicao: idx === 0 ? 'Destaque' : `Alternativa ${idx}`,
    titulo: item.titulo,
    autor: item.autor,
    genero: item.genero || 'Padrão',
    joia: item.joia ? 'Sim' : 'Não',
    pontos: item.pontos,
    motivo: item.motivoExibido,
    link: item.linkAmazon,
  }))
);

console.table(linhas);
console.log('recommendations.test.js PASSOU! (60 livros no catálogo, campo joia, reserva, afiliado e cenários OK)');
