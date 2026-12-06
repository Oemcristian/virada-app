import assert from 'node:assert/strict';
import { buscarSugestoesLivros } from '../src/core/covers.js';

const originalFetch = globalThis.fetch;

try {
  // 1. Consulta curta (< 2 caracteres) retorna [] sem chamar fetch
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    throw new Error('Não deveria chamar fetch para consulta curta');
  };
  const curta = await buscarSugestoesLivros('a');
  assert.deepEqual(curta, []);
  assert.equal(fetchCalls, 0);

  // 2. Mesclagem Apple Books BR + Google Books PT (capa alta Apple + páginas/ISBN Google) e cache
  let callsMescla = 0;
  globalThis.fetch = async (url) => {
    callsMescla += 1;
    const u = String(url);
    if (u.includes('itunes.apple.com')) {
      return {
        ok: true,
        async json() {
          return {
            results: [
              {
                trackName: 'Dom Casmurro',
                artistName: 'Machado de Assis',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/x/100x100bb.jpg',
                genres: ['Clássicos', 'Ficção'],
                releaseDate: '2012-03-01T00:00:00Z',
              },
            ],
          };
        },
      };
    }
    if (u.includes('googleapis.com')) {
      return {
        ok: true,
        async json() {
          return {
            items: [
              {
                volumeInfo: {
                  title: 'Dom Casmurro',
                  authors: ['Machado de Assis'],
                  pageCount: 256,
                  publishedDate: '1899',
                  categories: ['Fiction'],
                  industryIdentifiers: [{ type: 'ISBN_13', identifier: '9788535910663' }],
                  imageLinks: {
                    thumbnail: 'http://books.google.com/books/content?id=abc&printsec=frontcover&img=1&edge=curl',
                  },
                },
              },
              {
                volumeInfo: {
                  title: 'Dom Casmurro em quadrinhos',
                  authors: ['Ivan Jaf'],
                  pageCount: 80,
                },
              },
            ],
          };
        },
      };
    }
    return { ok: false };
  };

  const sug1 = await buscarSugestoesLivros('Dom Casmurro');
  assert.equal(callsMescla, 2);
  assert.equal(sug1.length, 2);
  assert.equal(sug1[0].titulo, 'Dom Casmurro');
  assert.equal(sug1[0].autor, 'Machado de Assis');
  assert.equal(sug1[0].capa, 'https://is1-ssl.mzstatic.com/image/thumb/x/600x600bb.jpg');
  assert.equal(sug1[0].paginas, 256);
  assert.equal(sug1[0].isbn, '9788535910663');

  // Cache hit não dispara novas requisições
  const sug1Cached = await buscarSugestoesLivros('  dom casmurro ');
  assert.equal(callsMescla, 2);
  assert.equal(sug1Cached[0].paginas, 256);

  // 3. Fallback para Open Library quando Apple Books e Google Books falham
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('openlibrary.org')) {
      return {
        ok: true,
        async json() {
          return {
            docs: [
              {
                title: 'Vidas Secas',
                author_name: ['Graciliano Ramos'],
                cover_i: 12345,
                number_of_pages_median: 176,
                first_publish_year: 1938,
                subject: ['Brazilian fiction'],
                isbn: ['9788501012074'],
              },
            ],
          };
        },
      };
    }
    return { ok: false };
  };

  const sugOl = await buscarSugestoesLivros('Vidas Secas');
  assert.equal(sugOl.length, 1);
  assert.equal(sugOl[0].titulo, 'Vidas Secas');
  assert.equal(sugOl[0].autor, 'Graciliano Ramos');
  assert.equal(sugOl[0].capa, 'https://covers.openlibrary.org/b/id/12345-M.jpg');
  assert.equal(sugOl[0].paginas, 176);
  assert.equal(sugOl[0].isbn, '9788501012074');

  console.log('coversAutocomplete.test.js: PASS (mescla, cache e fallback OK)');
} finally {
  globalThis.fetch = originalFetch;
}
