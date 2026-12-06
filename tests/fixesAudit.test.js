import assert from 'node:assert/strict';
import { criarLivroVazio, parseGoodreadsCsv } from '../src/core/csvParser.js';
import { calcularMetricas } from '../src/core/metrics.js';
import { calcularPerfil } from '../src/core/profiles.js';
import { isbn13ParaIsbn10, linkAmazonAfiliado } from '../src/core/recommendations.js';
import { carregarRascunho, salvarRascunho } from '../src/core/storage.js';
import { buildCardsData } from '../src/ui/cards.js';

// 1. Datas inválidas no CSV não fazem rollover de mês
{
  const csv = [
    'Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Original Publication Year,Date Read,Exclusive Shelf,Bookshelves,Private Notes',
    '1,Data Inválida Fev,Autor A,,,5,200,2020,2026/02/30,read,romance,',
    '2,Data Inválida Mês,Autor A,,,5,200,2020,2026/13/05,read,romance,',
    '3,Data Válida,Autor A,,,5,200,2020,2026/04/15,read,romance,',
  ].join('\n');
  const parsed = parseGoodreadsCsv(csv, 2026);
  assert.equal(parsed.livrosDoAno.length, 1);
  assert.equal(parsed.livrosDoAno[0].titulo, 'Data Válida');

  const vazio = criarLivroVazio(2025);
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(vazio.data));
}

// 2. Agrupamento de autores case-insensitive e sem repetir número no selo
{
  const livros = [
    { id: '1', titulo: 'Manga A', autor: 'Naoki Urasawa', tipo: 'Mangá', genero: 'Mangá', paginas: 200, nota: 4, data: '2026-09-25', status: 'Concluído' },
    { id: '2', titulo: 'Manga B', autor: 'naoki urasawa', tipo: 'Mangá', genero: 'Mangá', paginas: 200, nota: 4, data: '2026-10-05', status: 'Concluído' },
    { id: '3', titulo: 'Livro Pequeno', autor: 'Outro', tipo: 'Livro', genero: 'Filosofia', paginas: 100, nota: 4, data: '2026-10-10', status: 'Concluído' },
  ];
  const m = calcularMetricas({ livros, ano: 2026, dataReferencia: new Date(2026, 11, 5) });
  assert.equal(m.autorDoAno.obras, 2);
  assert.equal(m.autorDoAno.paginas, 400);

  const cards = buildCardsData(m, { perfil: calcularPerfil(m) });
  const cardAuthor = cards.find((c) => c.id === 'author');
  assert.ok(cardAuthor.html.includes('80% das páginas lidas no ano'), 'Porcentagem deve dividir pelo total (400/500 = 80%)');

  const cardEnd = cards.find((c) => c.id === 'end');
  assert.ok(cardEnd.html.includes('melhor avaliado'), 'Nota < 5 deve usar rótulo melhor avaliado');
  assert.ok(!cardEnd.html.includes('nota máxima'));
}

// 3. Perfil Filosofia + guarda pctMaiorGenero sem gênero + selo sem número duplicado
{
  const livrosFil = [
    { id: 'f1', titulo: 'Meditações', autor: 'Marco Aurélio', tipo: 'Livro', genero: 'Filosofia', paginas: 160, nota: 5, data: '2026-01-10', status: 'Concluído' },
    { id: 'f2', titulo: 'A República', autor: 'Platão', tipo: 'Livro', genero: 'Filosofia', paginas: 320, nota: 5, data: '2026-02-15', status: 'Concluído' },
  ];
  const mFil = calcularMetricas({ livros: livrosFil, ano: 2026, dataReferencia: new Date(2026, 11, 5) });
  const pFil = calcularPerfil(mFil);
  assert.equal(pFil.nome, 'Pensador de Poltrona');
  assert.ok(!pFil.selo.startsWith(pFil.valor), 'Selo não deve repetir o número em destaque');

  const semGenero = [
    { id: 'sg1', titulo: 'Sem Gênero', autor: 'Autor X', tipo: 'Livro', genero: '', paginas: 300, nota: 4, data: '2026-03-01', status: 'Concluído' },
  ];
  const mSg = calcularMetricas({ livros: semGenero, ano: 2026, dataReferencia: new Date(2026, 11, 5) });
  const pSg = calcularPerfil(mSg);
  assert.equal(pSg.traco, null, 'Traço Curioso Sem Rótulo não deve disparar sem gêneros');
}

// 4. Mês de ouro multi-mês + Pilha 0 cm (mesma altura que referência 2,10 m = 42.000 pág.)
{
  const livrosJanela = [
    { id: 'o1', titulo: 'Livro 1', autor: 'Autor 1', tipo: 'Livro', genero: 'Romance', paginas: 21000, nota: 5, data: '2026-09-25', status: 'Concluído' },
    { id: 'o2', titulo: 'Livro 2', autor: 'Autor 2', tipo: 'Livro', genero: 'Romance', paginas: 21000, nota: 5, data: '2026-10-05', status: 'Concluído' },
  ];
  const m = calcularMetricas({ livros: livrosJanela, ano: 2026, dataReferencia: new Date(2026, 11, 5) });
  assert.equal(m.alturaM, 2.1);
  const cards = buildCardsData(m);
  const cardOct = cards.find((c) => c.id === 'oct');
  assert.ok(cardOct.html.includes('Fase de ouro'), 'Janela cruzando meses deve usar Fase de ouro');
  assert.ok(cardOct.html.includes('entre setembro e outubro'));

  const cardTorre = cards.find((c) => c.id === 'torre');
  assert.ok(cardTorre.html.includes('da mesma altura que'), 'Empate exato em 2,10m não deve exibir 0 cm');
  assert.ok(!cardTorre.html.includes('0 cm mais alta'));
}

// 5. Recomendações: ISBN-13 com X no meio rejeitado e ASIN validado
{
  assert.equal(isbn13ParaIsbn10('97812X4567890'), '');
  assert.equal(linkAmazonAfiliado('bad-asin'), '');
  assert.ok(linkAmazonAfiliado('6586015316').includes('dp/6586015316'));
}

// 6. Storage: NaN sanitizado e fallback remove qualquer data: URL (inclusive < 120KB)
{
  const map = new Map();
  const quotaSmall = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (String(v).length > 800) throw new Error('QuotaExceededError');
      map.set(k, String(v));
    },
    removeItem: (k) => map.delete(k),
  };

  const res = salvarRascunho(
    {
      ano: 2026,
      livros: [{ id: '1', titulo: 'Livro 1', paginas: 'abc', anoPublicacao: 'xyz', capa: `data:image/png;base64,${'B'.repeat(900)}` }],
      livrosAnoAnterior: [{ id: '2', titulo: 'Antigo', capa: `data:image/png;base64,${'C'.repeat(400)}` }],
    },
    { storage: quotaSmall }
  );
  assert.equal(res.ok, true);
  assert.equal(res.capasRemovidas, true);
  const loaded = carregarRascunho({ storage: quotaSmall });
  assert.equal(loaded.livros[0].paginas, null);
  assert.equal(loaded.livros[0].anoPublicacao, null);
  assert.equal(loaded.livros[0].capa, '');
  assert.equal(loaded.livrosAnoAnterior[0].capa, '');
}

console.log('fixesAudit.test.js PASSOU! (6 grupos de regressão verificados)');
