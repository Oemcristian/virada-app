const DRAFT_KEY = 'pv_draft_v1';
const MAX_DATA_URL_LENGTH = 120_000;

function resolveStorage(customStorage) {
  if (customStorage !== undefined) return customStorage;
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizarFrase(frase) {
  if (!frase || typeof frase !== 'object') {
    return { texto: '', livro: '', autor: '' };
  }
  return {
    texto: String(frase.texto || ''),
    livro: String(frase.livro || ''),
    autor: String(frase.autor || ''),
  };
}

function normalizarLivro(livro) {
  if (!livro || typeof livro !== 'object') return null;
  return {
    id: String(livro.id || ''),
    titulo: String(livro.titulo || ''),
    autor: String(livro.autor || ''),
    tipo: String(livro.tipo || 'Livro'),
    genero: String(livro.genero || ''),
    paginas: livro.paginas === '' || livro.paginas === null || livro.paginas === undefined ? null : Number(livro.paginas),
    nota: Number(livro.nota) || 0,
    data: String(livro.data || ''),
    status: String(livro.status || 'Concluído'),
    trechos: Number(livro.trechos) || 0,
    isbn: String(livro.isbn || ''),
    capa: String(livro.capa || ''),
    anoPublicacao:
      livro.anoPublicacao === '' || livro.anoPublicacao === null || livro.anoPublicacao === undefined
        ? null
        : Number(livro.anoPublicacao),
    resenha: String(livro.resenha || ''),
  };
}

export function temDadosNoRascunho(rascunho) {
  if (!rascunho || !Array.isArray(rascunho.livros)) return false;
  if (rascunho.fraseDoAno && String(rascunho.fraseDoAno.texto || '').trim()) return true;
  if (rascunho.livros.length > 1) return true;
  return rascunho.livros.some(
    (l) =>
      String(l?.titulo || '').trim() ||
      String(l?.autor || '').trim() ||
      Number(l?.paginas) > 0 ||
      String(l?.capa || '').trim() ||
      String(l?.genero || '').trim(),
  );
}

export function contarLivrosRascunho(rascunho) {
  if (!rascunho || !Array.isArray(rascunho.livros)) return 0;
  const preenchidos = rascunho.livros.filter(
    (l) => String(l?.titulo || '').trim() || String(l?.autor || '').trim() || Number(l?.paginas) > 0,
  ).length;
  return preenchidos > 0 ? preenchidos : rascunho.livros.length;
}

function montarPayload(rascunho, { reduzirCapasDataUrl = false } = {}) {
  const ano = Number(rascunho?.ano) || new Date().getFullYear();
  const livros = Array.isArray(rascunho?.livros)
    ? rascunho.livros.map(normalizarLivro).filter(Boolean).map((livro) => {
        if (reduzirCapasDataUrl && livro.capa.startsWith('data:') && livro.capa.length > MAX_DATA_URL_LENGTH) {
          return { ...livro, capa: '' };
        }
        return livro;
      })
    : [];

  const livrosAnoAnterior = Array.isArray(rascunho?.livrosAnoAnterior)
    ? rascunho.livrosAnoAnterior.map(normalizarLivro).filter(Boolean)
    : [];

  return {
    ano,
    livros,
    livrosAnoAnterior,
    fraseDoAno: normalizarFrase(rascunho?.fraseDoAno),
    salvoEm: new Date().toISOString(),
  };
}

export function salvarRascunho(rascunho, { storage } = {}) {
  const store = resolveStorage(storage);
  if (!store) return { ok: false, capasRemovidas: false };

  const payload = montarPayload(rascunho);
  try {
    store.setItem(DRAFT_KEY, JSON.stringify(payload));
    return { ok: true, capasRemovidas: false };
  } catch {
    try {
      const payloadEnxuto = montarPayload(rascunho, { reduzirCapasDataUrl: true });
      store.setItem(DRAFT_KEY, JSON.stringify(payloadEnxuto));
      return { ok: true, capasRemovidas: true };
    } catch {
      return { ok: false, capasRemovidas: false };
    }
  }
}

export function carregarRascunho({ storage } = {}) {
  const store = resolveStorage(storage);
  if (!store) return null;

  try {
    const raw = store.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.livros)) {
      return null;
    }
    const payload = montarPayload(parsed);
    payload.salvoEm = String(parsed.salvoEm || payload.salvoEm);
    if (!temDadosNoRascunho(payload)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function limparRascunho({ storage } = {}) {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    store.removeItem(DRAFT_KEY);
    return true;
  } catch {
    return false;
  }
}

export { DRAFT_KEY };
