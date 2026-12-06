import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGoodreadsCsv } from '../src/core/csvParser.js';
import { calcularMetricas } from '../src/core/metrics.js';
import { buildCardsData } from '../src/ui/cards.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const refDate = new Date(2026, 11, 5);

// Cenário A: CSV de exemplo (2026) com frase do ano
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

const cardsExemploSemFrase = buildCardsData(metExemplo);
assert.deepEqual(
  cardsExemploSemFrase.map((c) => c.id),
  ['cover', 'pages', 'torre', 'vs', 'tl', 'author', 'genre', 'manga', 'top', 'marks', 'oct', 'type', 'end']
);

const cardsExemploComFrase = buildCardsData(metExemplo, {
  fraseDoAno: {
    texto: 'O medo golpeia mais profundamente que as espadas.',
    livro: 'A Guerra dos Tronos',
    autor: 'George R. R. Martin',
  },
});
assert.deepEqual(
  cardsExemploComFrase.map((c) => c.id),
  ['cover', 'pages', 'torre', 'vs', 'tl', 'author', 'genre', 'manga', 'top', 'marks', 'quote', 'oct', 'type', 'end']
);

const htmlExemplo = cardsExemploComFrase.map((c) => c.html).join('\n');
assert.ok(htmlExemplo.includes('42.134'));
assert.ok(htmlExemplo.includes('2,11 m'));
assert.ok(htmlExemplo.includes('4,5×'));
assert.ok(htmlExemplo.includes('Brandon Sanderson'));
assert.ok(htmlExemplo.includes('Fantasia'));
assert.ok(!/falta|faltam|faltou|undefined|NaN/i.test(htmlExemplo));

// Cenário B: CSV só de Romance, sem mangá, sem ano anterior, sem trechos
const romanceCsv = fs.readFileSync(
  path.resolve(__dirname, './fixtures/romance-sem-manga.csv'),
  'utf-8'
);
const parsedRomance = parseGoodreadsCsv(romanceCsv, 2026);
const metRomance = calcularMetricas({
  livros: parsedRomance.livrosDoAno,
  livrosAnoAnterior: parsedRomance.livrosAnoAnterior,
  ano: 2026,
  dataReferencia: refDate,
});
const cardsRomance = buildCardsData(metRomance);
const idsRomance = cardsRomance.map((c) => c.id);

assert.deepEqual(idsRomance, ['cover', 'pages', 'torre', 'tl', 'author', 'genre', 'top', 'type', 'end']);
assert.ok(!idsRomance.includes('vs'), 'Sem ano anterior, card vs deve sumir');
assert.ok(!idsRomance.includes('manga'), 'Sem mangá, card manga deve sumir');
assert.ok(!idsRomance.includes('marks'), 'Sem trechos, card marks deve sumir');
assert.ok(!idsRomance.includes('quote'), 'Sem frase, card quote deve sumir');
assert.ok(!idsRomance.includes('oct'), 'Apenas 1 nota 5, card oct deve sumir');

const htmlRomance = cardsRomance.map((c) => c.html).join('\n');
assert.ok(!htmlRomance.includes('vieram de mangá'), 'Card 2 não deve exibir linha de mangá');
assert.ok(htmlRomance.includes('Jane Austen'), 'Autor do ano deve ser Jane Austen');
assert.ok(htmlRomance.includes('Romance'), 'Gênero do ano deve ser Romance');
assert.ok(htmlRomance.includes('cadeira'), 'Pilha baixa deve usar referências pequenas');
assert.ok(htmlRomance.includes('pág./dia'), 'Resumo sem trechos deve mostrar pág./dia');
assert.ok(!/falta|faltam|faltou|undefined|NaN/i.test(htmlRomance));

// Cenário C: Ano anterior maior (deve mostrar "Um ano mais tranquilo." sem drama)
const metMenor = calcularMetricas({
  livros: parsedRomance.livrosDoAno.slice(0, 2),
  livrosAnoAnterior: parsedRomance.livrosDoAno,
  ano: 2026,
  dataReferencia: refDate,
});
const cardsMenor = buildCardsData(metMenor);
const vsCard = cardsMenor.find((c) => c.id === 'vs');
assert.ok(vsCard && vsCard.html.includes('Um ano mais tranquilo.'));

console.log('dynamicCards.test.js PASSOU:', {
  cardsExemploSemFrase: cardsExemploSemFrase.length,
  cardsExemploComFrase: cardsExemploComFrase.length,
  cardsRomance: cardsRomance.length,
  idsRomance,
});
