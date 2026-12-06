import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGoodreadsCsv } from '../src/core/csvParser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const csvPath = path.resolve(__dirname, '../dados/exemplo-cris-goodreads.csv');
const csvText = fs.readFileSync(csvPath, 'utf-8');

const res2026 = parseGoodreadsCsv(csvText, 2026);

assert.equal(res2026.resumo.total, 19, 'Devem existir 19 livros em 2026');
assert.equal(res2026.resumo.concluidos, 18, 'Devem existir 18 concluídos em 2026');
assert.equal(res2026.resumo.abandonados, 1, 'Deve existir 1 abandonado em 2026');
assert.equal(res2026.livrosAnoAnterior.length, 5, 'Devem existir 5 registros em 2025');
assert.equal(
  res2026.livrosAnoAnterior.filter((l) => l.status === 'Concluído').length,
  4,
  'Devem existir 4 concluídos em 2025'
);

const warren = res2026.livrosDoAno.find((l) => l.titulo.includes('Demonologistas'));
assert.ok(warren, 'Ed & Lorraine Warren deve estar presente');
assert.equal(warren.status, 'Abandonado');
assert.equal(warren.paginas, null, 'Páginas vazias devem vir como null');
assert.equal(warren.genero, 'Suspense');
assert.equal(warren.trechos, 3);

const bleach = res2026.livrosDoAno.find((l) => l.titulo === 'Bleach');
assert.equal(bleach.tipo, 'Mangá');
assert.equal(bleach.genero, 'Mangá');
assert.equal(bleach.isbn, '9786559603343');

const cueca = res2026.livrosDoAno.find((l) => l.titulo.includes('Capitão Cueca'));
assert.equal(cueca.tipo, 'HQ');
assert.equal(cueca.genero, 'Comédia');

const dobra = res2026.livrosDoAno.find((l) => l.titulo === 'Uma dobra no tempo');
assert.equal(dobra.genero, 'Ficção Científica');
assert.equal(dobra.trechos, 11);

// Teste de remoção de "(Series, #n)" do título
const sampleSeriesCsv = [
  'Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Original Publication Year,Date Read,Exclusive Shelf,Bookshelves,Private Notes',
  '"O Império Final (Mistborn, #1)",Brandon Sanderson,="","=""9788580448641""",4,608,2006,2026/06/16,read,fantasia,5',
].join('\n');
const resSeries = parseGoodreadsCsv(sampleSeriesCsv, 2026);
assert.equal(resSeries.livrosDoAno[0].titulo, 'O Império Final');
assert.equal(resSeries.livrosDoAno[0].anoPublicacao, 2006);

console.log('csvParser.test.js PASSOU:', {
  total2026: res2026.resumo.total,
  concluidos2026: res2026.resumo.concluidos,
  abandonados2026: res2026.resumo.abandonados,
  total2025: res2026.livrosAnoAnterior.length,
});
