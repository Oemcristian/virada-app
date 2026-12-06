import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGoodreadsCsv } from '../src/core/csvParser.js';
import { calcularMetricas } from '../src/core/metrics.js';
import { calcularPerfil } from '../src/core/profiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const refDate = new Date(2026, 11, 5);

// 1. Exemplo da Cris (2026) -> Explorador de Mundos + Maratonista de Sagas
const exemploCsv = fs.readFileSync(
  path.resolve(__dirname, '../dados/exemplo-cris-goodreads.csv'),
  'utf-8'
);
const parsedExemplo = parseGoodreadsCsv(exemploCsv, 2026);
const metExemplo = calcularMetricas({
  livros: parsedExemplo.livrosDoAno,
  livrosAnoAnterior: parsedExemplo.livrosAnoAnterior,
  ano: 2026,
  dataReferencia: refDate,
});
const perfExemplo = calcularPerfil(metExemplo);
assert.equal(perfExemplo.nome, 'Explorador de Mundos');
assert.equal(perfExemplo.valor, '12');
assert.equal(perfExemplo.traco?.nome, 'Maratonista de Sagas');

// 2. Muito Romance -> Romântico Incurável
const romanceCsv = fs.readFileSync(
  path.resolve(__dirname, './fixtures/romance-sem-manga.csv'),
  'utf-8'
);
const parsedRomance = parseGoodreadsCsv(romanceCsv, 2026);
const metRomance = calcularMetricas({ livros: parsedRomance.livrosDoAno, ano: 2026, dataReferencia: refDate });
const perfRomance = calcularPerfil(metRomance);
assert.equal(perfRomance.nome, 'Romântico Incurável');
assert.equal(perfRomance.traco?.nome, 'Maratonista de Sagas');

// 3. Muito Terror -> Colecionador de Calafrios
const terrorCsv = [
  'Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Original Publication Year,Date Read,Exclusive Shelf,Bookshelves,Private Notes',
  '1,O Iluminado,Stephen King,,,5,464,1977,2026/01/10,read,terror,',
  '2,It: A Coisa,Stephen King,,,5,1104,1986,2026/03/15,read,horror,',
  '3,Drácula,Bram Stoker,,,4,416,1897,2026/05/20,read,terror,',
  '4,Saboroso Cadáver,Agustina Bazterrica,,,4,192,2017,2026/08/10,read,horror,',
  '5,A Assombração da Casa da Colina,Shirley Jackson,,,3,240,1959,2026/10/31,read,terror,',
].join('\n');
const parsedTerror = parseGoodreadsCsv(terrorCsv, 2026);
const metTerror = calcularMetricas({ livros: parsedTerror.livrosDoAno, ano: 2026, dataReferencia: refDate });
const perfTerror = calcularPerfil(metTerror);
assert.equal(perfTerror.nome, 'Colecionador de Calafrios');
assert.equal(perfTerror.traco?.nome, 'Devorador de Calhamaços');

// 4. Muito Suspense -> Detetive de Sofá
const suspenseCsv = [
  'Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Original Publication Year,Date Read,Exclusive Shelf,Bookshelves,Private Notes',
  '1,Garota Exemplar,Gillian Flynn,,,5,448,2012,2026/01/12,read,thriller,',
  '2,A Paciente Silenciosa,Alex Michaelides,,,5,350,2019,2026/03/18,read,suspense,',
  '3,O Colecionador,John Fowles,,,4,304,1963,2026/06/22,read,mystery,',
  '4,Objetos Cortantes,Gillian Flynn,,,4,256,2006,2026/09/05,read,suspense,',
  '5,Assassinato no Expresso do Oriente,Agatha Christie,,,5,240,1934,2026/11/10,read,policial,',
].join('\n');
const parsedSuspense = parseGoodreadsCsv(suspenseCsv, 2026);
const metSuspense = calcularMetricas({ livros: parsedSuspense.livrosDoAno, ano: 2026, dataReferencia: refDate });
const perfSuspense = calcularPerfil(metSuspense);
assert.equal(perfSuspense.nome, 'Detetive de Sofá');
assert.equal(perfSuspense.traco?.nome, 'Coração Mole');

// 5. Fallback para Perfil Padrão (Leitor de Corpo e Alma)
const variadoCsv = [
  'Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Original Publication Year,Date Read,Exclusive Shelf,Bookshelves,Private Notes',
  '1,Livro A,Autor A,,,4,300,2020,2026/01/10,read,fantasia,',
  '2,Livro B,Autor B,,,4,300,2020,2026/02/10,read,romance,',
  '3,Livro C,Autor C,,,4,300,2020,2026/03/10,read,suspense,',
  '4,Livro D,Autor D,,,4,300,2020,2026/04/10,read,nao-ficcao,',
  '5,Livro E,Autor E,,,4,300,2020,2026/05/10,read,poesia,',
  '6,Livro F,Autor F,,,4,300,2020,2026/06/10,read,comedia,',
].join('\n');
const parsedVar = parseGoodreadsCsv(variadoCsv, 2026);
const metVar = calcularMetricas({ livros: parsedVar.livrosDoAno, ano: 2026, dataReferencia: refDate });
const perfVar = calcularPerfil(metVar);
assert.equal(perfVar.nome, 'Leitor de Corpo e Alma');
assert.equal(perfVar.traco?.nome, 'Curioso Sem Rótulo');

console.table([
  { cenario: 'Exemplo Cris 2026', perfil: perfExemplo.nome, traco: perfExemplo.traco?.nome },
  { cenario: 'Muito Romance', perfil: perfRomance.nome, traco: perfRomance.traco?.nome },
  { cenario: 'Muito Terror', perfil: perfTerror.nome, traco: perfTerror.traco?.nome },
  { cenario: 'Muito Suspense', perfil: perfSuspense.nome, traco: perfSuspense.traco?.nome },
  { cenario: 'Leitor Eclético', perfil: perfVar.nome, traco: perfVar.traco?.nome },
]);
console.log('profiles.test.js PASSOU!');
