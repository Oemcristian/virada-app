import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGoodreadsCsv } from '../src/core/csvParser.js';
import { calcularMetricas } from '../src/core/metrics.js';
import { calcularPerfil } from '../src/core/profiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const csvPath = path.resolve(__dirname, '../dados/exemplo-cris-goodreads.csv');
const csvText = fs.readFileSync(csvPath, 'utf-8');

const parsed = parseGoodreadsCsv(csvText, 2026);
const m = calcularMetricas({
  livros: parsed.livrosDoAno,
  livrosAnoAnterior: parsed.livrosAnoAnterior,
  ano: 2026,
  dataReferencia: new Date(2026, 11, 5), // 5 de dezembro de 2026
});
const p = calcularPerfil(m);

const fmt = (n) => Number(n).toLocaleString('pt-BR');

const top5Titles = m.top5.map((l) => l.titulo);

assert.equal(m.obras, 18);
assert.equal(m.livros + m.mangas, 17);
assert.equal(m.hqs, 1);
assert.equal(m.total, 42134);
assert.equal(m.porDia, 124);
assert.equal(m.alturaM, 2.11);
assert.equal(m.folhas, 21067);
assert.equal(m.autorDoAno.nome, 'Brandon Sanderson');
assert.equal(m.autorDoAno.obras, 6);
assert.equal(m.autorDoAno.paginas, 3328);
assert.equal(m.generoDoAno.nome, 'Fantasia');
assert.equal(m.generoDoAno.obras, 8);
assert.deepEqual(top5Titles, [
  'O Nome do Vento',
  'A Guerra dos Tronos',
  'Bleach',
  'Naruto',
  'O Herói das Eras',
]);
assert.equal(m.notaMedia, 3.4);
assert.equal(m.trechos, 75);
assert.ok(m.vsAnoAnterior);
assert.equal(m.vsAnoAnterior.razao, 4.5);
assert.ok(m.mesDeOuro);
assert.equal(m.mesDeOuro.mesNome, 'outubro');
assert.equal(m.mesDeOuro.dias, 18);
assert.equal(p.nome, 'Explorador de Mundos');
assert.equal(p.traco?.nome, 'Maratonista de Sagas');

const tabela = [
  { item: 'Obras concluídas', esperado: '18 (17 + 1 HQ)', obtido: `${m.obras} (${m.livros + m.mangas} + ${m.hqs} HQ)` },
  { item: 'Total de páginas', esperado: '42.134', obtido: fmt(m.total) },
  { item: 'Páginas por dia (5/dez)', esperado: '124', obtido: String(m.porDia) },
  { item: 'Altura da pilha', esperado: '2,11 m', obtido: `${m.alturaM.toFixed(2).replace('.', ',')} m` },
  { item: 'Folhas', esperado: '21.067', obtido: fmt(m.folhas) },
  {
    item: 'Autor do ano',
    esperado: 'Brandon Sanderson, 6 livros, 3.328 páginas',
    obtido: `${m.autorDoAno.nome}, ${m.autorDoAno.obras} livros, ${fmt(m.autorDoAno.paginas)} páginas`,
  },
  { item: 'Gênero do ano', esperado: 'Fantasia (8)', obtido: `${m.generoDoAno.nome} (${m.generoDoAno.obras})` },
  {
    item: 'Top 5',
    esperado: 'O Nome do Vento, A Guerra dos Tronos, Bleach, Naruto, O Herói das Eras',
    obtido: top5Titles.join(', '),
  },
  { item: 'Nota média', esperado: '3,4', obtido: m.notaMedia.toFixed(1).replace('.', ',') },
  { item: 'Trechos', esperado: '75', obtido: String(m.trechos) },
  { item: 'Comparação com 2025', esperado: '4,5×', obtido: `${m.vsAnoAnterior.razao.toFixed(1).replace('.', ',')}×` },
  {
    item: 'Perfil principal',
    esperado: 'Explorador de Mundos (traço: Maratonista de Sagas)',
    obtido: `${p.nome} (traço: ${p.traco?.nome})`,
  },
];

console.table(tabela);
console.log('acceptance.test.js PASSOU!');
