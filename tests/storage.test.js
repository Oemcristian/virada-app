import assert from 'node:assert/strict';
import {
  DRAFT_KEY,
  carregarRascunho,
  contarLivrosRascunho,
  limparRascunho,
  salvarRascunho,
  temDadosNoRascunho,
} from '../src/core/storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

// 1. Round-trip completo de rascunho
{
  const storage = createMemoryStorage();
  const rascunho = {
    ano: 2026,
    livros: [
      {
        id: 'manual-1',
        titulo: 'Dom Casmurro',
        autor: 'Machado de Assis',
        tipo: 'Livro',
        genero: 'Clássico',
        paginas: 256,
        nota: 5,
        data: '2026-04-12',
        status: 'Concluído',
        trechos: 2,
        isbn: '',
        capa: 'https://exemplo.com/dom-casmurro.jpg',
        anoPublicacao: 1899,
      },
      {
        id: 'manual-2',
        titulo: 'Torto Arado',
        autor: 'Itamar Vieira Junior',
        tipo: 'Livro',
        genero: 'Romance',
        paginas: 264,
        nota: 5,
        data: '2026-06-03',
        status: 'Concluído',
        trechos: 4,
        isbn: '9786580309313',
        capa: '',
        anoPublicacao: 2019,
      },
    ],
    livrosAnoAnterior: [],
    fraseDoAno: {
      texto: 'Capitu, isto é, uma criatura mui particular.',
      livro: 'Dom Casmurro',
      autor: 'Machado de Assis',
    },
  };

  const saved = salvarRascunho(rascunho, { storage });
  assert.equal(saved.ok, true);
  assert.equal(saved.capasRemovidas, false);

  const loaded = carregarRascunho({ storage });
  assert.ok(loaded, 'Rascunho salvo deve ser carregado');
  assert.equal(loaded.ano, 2026);
  assert.equal(loaded.livros.length, 2);
  assert.equal(loaded.livros[0].titulo, 'Dom Casmurro');
  assert.equal(loaded.livros[1].paginas, 264);
  assert.equal(loaded.fraseDoAno.livro, 'Dom Casmurro');
  assert.equal(contarLivrosRascunho(loaded), 2);
  assert.equal(limparRascunho({ storage }), true);
  assert.equal(carregarRascunho({ storage }), null);
}

// 2. Rascunho apenas com 1 livro vazio não é considerado retomável
{
  const storage = createMemoryStorage();
  const vazio = {
    ano: 2026,
    livros: [
      {
        id: 'empty-1',
        titulo: '',
        autor: '',
        tipo: 'Livro',
        genero: '',
        paginas: null,
        nota: 0,
        data: '2026-01-01',
        status: 'Concluído',
        trechos: 0,
        isbn: '',
        capa: '',
      },
    ],
    fraseDoAno: { texto: '', livro: '', autor: '' },
  };
  assert.equal(temDadosNoRascunho(vazio), false);
  salvarRascunho(vazio, { storage });
  assert.equal(carregarRascunho({ storage }), null);
}

// 3. Fallback de cota (QuotaExceededError) preserva livros e capas por URL removendo dataURL gigante
{
  const map = new Map();
  const quotaStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (String(v).length > 150_000) {
        throw new Error('QuotaExceededError');
      }
      map.set(k, String(v));
    },
    removeItem: (k) => map.delete(k),
  };

  const dataUrlGigante = `data:image/png;base64,${'A'.repeat(160_000)}`;
  const res = salvarRascunho(
    {
      ano: 2026,
      livros: [
        {
          id: '1',
          titulo: 'Livro com capa enviada',
          autor: 'Autora A',
          capa: dataUrlGigante,
          paginas: 200,
        },
        {
          id: '2',
          titulo: 'Livro com capa URL',
          autor: 'Autor B',
          capa: 'https://covers.example.com/b.jpg',
          paginas: 180,
        },
      ],
    },
    { storage: quotaStorage },
  );

  assert.equal(res.ok, true);
  assert.equal(res.capasRemovidas, true);

  const loaded = carregarRascunho({ storage: quotaStorage });
  assert.equal(loaded.livros.length, 2);
  assert.equal(loaded.livros[0].titulo, 'Livro com capa enviada');
  assert.equal(loaded.livros[0].capa, '');
  assert.equal(loaded.livros[1].capa, 'https://covers.example.com/b.jpg');
}

// 4. JSON corrompido ou storage que lança SecurityError não quebram a aplicação
{
  const brokenJsonStorage = createMemoryStorage();
  brokenJsonStorage.setItem(DRAFT_KEY, '{invalido');
  assert.equal(carregarRascunho({ storage: brokenJsonStorage }), null);

  const throwingStorage = {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('SecurityError');
    },
    removeItem() {
      throw new Error('SecurityError');
    },
  };

  assert.deepEqual(salvarRascunho({ ano: 2026, livros: [{ titulo: 'Teste' }] }, { storage: throwingStorage }), {
    ok: false,
    capasRemovidas: false,
  });
  assert.equal(carregarRascunho({ storage: throwingStorage }), null);
  assert.equal(limparRascunho({ storage: throwingStorage }), false);
  assert.equal(carregarRascunho({ storage: null }), null);
}

console.log('storage.test.js: PASS (4 cenários verificados)');
