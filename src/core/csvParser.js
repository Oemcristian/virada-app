import Papa from 'papaparse';
import { normalizarTexto, palpitarGenero, palpitarTipo } from '../data/generos.js';

function limparIsbn(valor) {
  return String(valor || '')
    .replace(/[="]/g, '')
    .trim();
}

function limparTitulo(titulo) {
  return String(titulo || '')
    .replace(/\s*\([^()]*#\d+[^()]*\)\s*$/, '')
    .trim();
}

function parseDataGoodreads(valor) {
  const raw = String(valor || '').trim();
  const match = /^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/.exec(raw);
  if (!match) return null;
  const ano = Number(match[1]);
  const mesNum = Number(match[2]);
  const diaNum = Number(match[3]);
  const d = new Date(ano, mesNum - 1, diaNum);
  if (d.getFullYear() !== ano || d.getMonth() !== mesNum - 1 || d.getDate() !== diaNum) {
    return null;
  }
  const mes = String(mesNum).padStart(2, '0');
  const dia = String(diaNum).padStart(2, '0');
  return {
    ano,
    iso: `${ano}-${mes}-${dia}`,
  };
}

function extrairTrechos(privateNotes) {
  const match = /\d+/.exec(String(privateNotes || ''));
  return match ? Number(match[0]) : 0;
}

function detectarAbandono(bookshelves) {
  const norm = normalizarTexto(bookshelves);
  if (!norm) return false;
  return /\b(abandonado|dnf|dropado)\b/.test(norm);
}

export function criarLivroVazio(ano = new Date().getFullYear()) {
  const hoje = new Date();
  const anoNum = Number(ano) || hoje.getFullYear();
  const mesNum = hoje.getMonth() + 1;
  const ultimoDia = new Date(anoNum, mesNum, 0).getDate();
  const mes = String(mesNum).padStart(2, '0');
  const dia = String(Math.min(hoje.getDate(), ultimoDia)).padStart(2, '0');
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `livro-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    titulo: '',
    autor: '',
    tipo: 'Livro',
    genero: '',
    paginas: null,
    nota: 0,
    data: `${anoNum}-${mes}-${dia}`,
    status: 'Concluído',
    trechos: 0,
    isbn: '',
    capa: '',
    anoPublicacao: null,
    resenha: '',
  };
}

export function parseGoodreadsRegistros(csvText) {
  const parsed = Papa.parse(String(csvText || ''), {
    header: true,
    skipEmptyLines: true,
  });

  const registros = [];

  parsed.data.forEach((row, index) => {
    const shelf = String(row['Exclusive Shelf'] || '').trim().toLowerCase();
    if (shelf !== 'read') return;

    const dataObj = parseDataGoodreads(row['Date Read']);
    if (!dataObj) return;

    const bookshelves = String(row['Bookshelves'] || '').trim();
    const isbn13 = limparIsbn(row['ISBN13']);
    const isbn10 = limparIsbn(row['ISBN']);
    const paginasRaw = parseInt(row['Number of Pages'], 10);
    const anoPubRaw = parseInt(row['Original Publication Year'], 10);
    const notaRaw = Number(row['My Rating']);

    registros.push({
      id: String(row['Book Id'] || `csv-${index}`),
      titulo: limparTitulo(row['Title']),
      autor: String(row['Author'] || '').trim(),
      tipo: palpitarTipo(bookshelves),
      genero: palpitarGenero(bookshelves),
      paginas: Number.isFinite(paginasRaw) && paginasRaw > 0 ? paginasRaw : null,
      nota: Number.isFinite(notaRaw) && notaRaw >= 0 && notaRaw <= 5 ? notaRaw : 0,
      data: dataObj.iso,
      anoLeitura: dataObj.ano,
      status: detectarAbandono(bookshelves) ? 'Abandonado' : 'Concluído',
      trechos: extrairTrechos(row['Private Notes']),
      isbn: isbn13 || isbn10,
      capa: '',
      anoPublicacao: Number.isFinite(anoPubRaw) && anoPubRaw > 0 ? anoPubRaw : null,
      resenha: String(row['My Review'] || '').trim(),
      estantes: bookshelves,
    });
  });

  return registros;
}

export function filtrarPorAno(registros, anoAlvo) {
  const ano = Number(anoAlvo);
  const livrosDoAno = registros.filter((livro) => livro.anoLeitura === ano);
  const livrosAnoAnterior = registros.filter((livro) => livro.anoLeitura === ano - 1);

  const concluidos = livrosDoAno.filter((l) => l.status === 'Concluído').length;
  const abandonados = livrosDoAno.filter((l) => l.status === 'Abandonado').length;

  const anosDisponiveis = [...new Set(registros.map((l) => l.anoLeitura))].sort((a, b) => b - a);

  return {
    ano,
    livrosDoAno,
    livrosAnoAnterior,
    anosDisponiveis,
    resumo: {
      total: livrosDoAno.length,
      concluidos,
      abandonados,
    },
  };
}

export function parseGoodreadsCsv(csvText, anoAlvo = new Date().getFullYear()) {
  const registros = parseGoodreadsRegistros(csvText);
  return {
    registros,
    ...filtrarPorAno(registros, anoAlvo),
  };
}
