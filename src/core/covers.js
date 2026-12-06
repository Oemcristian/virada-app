import { normalizarTexto, palpitarGenero, palpitarTipo } from '../data/generos.js';

const CACHE_KEY = 'pv_meta_cache_v3';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 dias

function lerCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function gravarCache(cache) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignora cota cheia ou modo privado
  }
}

function chavesCache(livro) {
  const keys = [];
  const isbn = String(livro.isbn || '').replace(/[^0-9Xx]/g, '');
  if (isbn) keys.push(`isbn:${isbn}`);
  const t = normalizarTexto(livro.titulo);
  const a = normalizarTexto(livro.autor);
  if (t) keys.push(`title:${t}|${a}`);
  return keys;
}

export function obterDoCache(livro) {
  const cache = lerCache();
  const agora = Date.now();
  for (const k of chavesCache(livro)) {
    const item = cache[k];
    if (item && agora - (item.ts || 0) < CACHE_TTL_MS) {
      return item;
    }
  }
  return null;
}

export function salvarNoCache(livro, dados) {
  const cache = lerCache();
  const agora = Date.now();
  for (const [k, v] of Object.entries(cache)) {
    if (!v || agora - (v.ts || 0) >= CACHE_TTL_MS) {
      delete cache[k];
    }
  }
  const existente = obterDoCache(livro) || {};
  const entry = {
    capa: dados.capa || existente.capa || '',
    paginas: dados.paginas || existente.paginas || null,
    genero: dados.genero || existente.genero || '',
    anoPublicacao: dados.anoPublicacao || existente.anoPublicacao || null,
    tipo: dados.tipo || existente.tipo || '',
    ts: agora,
  };
  for (const k of chavesCache(livro)) {
    cache[k] = entry;
  }
  gravarCache(cache);
}

function isIsbnBrasileiro(isbn) {
  const clean = String(isbn || '').replace(/[^0-9Xx]/g, '');
  return (
    (clean.length === 13 && /^(97885|97865)/.test(clean)) ||
    (clean.length === 10 && /^(85|65)/.test(clean))
  );
}

const STOPWORDS = new Set(['a', 'o', 'os', 'as', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'um', 'uma', 'no', 'na', 'por', 'the', 'of', 'and', 'in']);

function tokensSignificativos(str) {
  return normalizarTexto(str)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

function correspondeAutor(autorBuscado, autoresCandidato) {
  const normBusca = normalizarTexto(autorBuscado);
  if (!normBusca) return true;
  const candTexto = normalizarTexto(
    Array.isArray(autoresCandidato) ? autoresCandidato.join(' ') : autoresCandidato
  );
  if (!candTexto) return false;
  const partes = normBusca.split(' ').filter((w) => w.length >= 2);
  const sobrenome = partes[partes.length - 1];
  return candTexto.includes(sobrenome) || partes.some((p) => p.length >= 4 && candTexto.includes(p));
}

function limparSubtitulo(titulo) {
  return String(titulo || '')
    .replace(/\s*[:–—-]\s*.+$/, '')
    .replace(/\s*#\d+.*$/, '')
    .trim();
}

function correspondeTitulo(tituloBuscado, tituloCandidato) {
  const tBuscado = tokensSignificativos(tituloBuscado);
  const candNorm = normalizarTexto(tituloCandidato).replace(/[^a-z0-9\s]/g, ' ');
  if (tBuscado.length === 0 || !candNorm) return false;

  const hits = tBuscado.filter((tok) => candNorm.includes(tok)).length;
  if (hits / tBuscado.length >= 0.6) return true;

  const semSub = tokensSignificativos(limparSubtitulo(tituloBuscado));
  if (semSub.length > 0 && semSub.length < tBuscado.length) {
    const subHits = semSub.filter((tok) => candNorm.includes(tok)).length;
    return subHits / semSub.length >= 0.8;
  }
  return false;
}

function correspondeLivro(livro, candTitulo, candAutores) {
  return (
    correspondeTitulo(livro.titulo, candTitulo) &&
    correspondeAutor(livro.autor, candAutores)
  );
}

export function testarImagem(url, timeoutMs = 6500) {
  if (!url || typeof Image === 'undefined') return Promise.resolve(false);
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    img.onload = () => finish(img.naturalWidth > 20 && img.naturalHeight > 20);
    img.onerror = () => finish(false);
    img.src = url;
  });
}

function normalizarUrlGoogleBooks(url) {
  if (!url) return '';
  return String(url)
    .replace(/^http:\/\//i, 'https://')
    .replace(/&edge=curl/gi, '');
}

async function buscarBrasilApiPorIsbn(isbn) {
  const clean = String(isbn || '').replace(/[^0-9Xx]/g, '');
  if (!clean || !isIsbnBrasileiro(clean)) return null;
  try {
    const resp = await fetch(`https://brasilapi.com.br/api/isbn/v1/${clean}`);
    if (!resp.ok) return null;
    const data = await resp.json();
    const subjects = Array.isArray(data.subjects) ? data.subjects.join(' ') : '';
    const paginas = Number.isFinite(data.page_count) && data.page_count > 0 ? data.page_count : null;
    const anoPublicacao = Number.isFinite(data.year) && data.year > 0 ? data.year : null;
    const genero = palpitarGenero(subjects);
    const tituloOficial = data.title ? String(data.title).trim() : '';
    let capa = '';
    if (data.cover_url) {
      const candidate = String(data.cover_url).replace(/^http:\/\//i, 'https://');
      if (await testarImagem(candidate)) {
        capa = candidate;
      }
    }
    return { capa, paginas, anoPublicacao, genero, tituloOficial };
  } catch {
    return null;
  }
}

async function consultarAppleBooksTermo(livro, term) {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=ebook&country=br&limit=6`;
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const json = await resp.json();
    const results = Array.isArray(json.results) ? json.results : [];

    for (const item of results) {
      if (!correspondeLivro(livro, item.trackName, item.artistName)) continue;

      const thumb = item.artworkUrl100 || item.artworkUrl60 || '';
      if (!thumb) continue;

      const hiRes = String(thumb).replace(/\/\d+x\d+bb\./, '/600x600bb.');
      const capa = (await testarImagem(hiRes))
        ? hiRes
        : (await testarImagem(thumb))
        ? thumb
        : '';

      if (capa) {
        const yearMatch = /^(\d{4})/.exec(String(item.releaseDate || ''));
        const genresText = Array.isArray(item.genres) ? item.genres.join(' ') : '';
        return {
          capa,
          paginas: null,
          anoPublicacao: yearMatch ? Number(yearMatch[1]) : null,
          genero: palpitarGenero(genresText),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function buscarAppleBooksBr(livro, tituloAlternativo = '') {
  const titulo = String(livro.titulo || '').trim();
  const autor = String(livro.autor || '').trim();
  if (!titulo) return null;

  const tentativas = [
    [titulo, autor].filter(Boolean).join(' '),
    tituloAlternativo && tituloAlternativo !== titulo ? [tituloAlternativo, autor].filter(Boolean).join(' ') : '',
    limparSubtitulo(titulo) !== titulo ? [limparSubtitulo(titulo), autor].filter(Boolean).join(' ') : '',
  ].filter(Boolean);

  for (const term of tentativas) {
    const res = await consultarAppleBooksTermo(livro, term);
    if (res) return res;
  }
  return null;
}

async function buscarGoogleBooks(livro, query, { preferirPt = true, validarMatch = true } = {}) {
  try {
    const langParam = preferirPt ? '&langRestrict=pt' : '';
    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}${langParam}&maxResults=5`;
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const json = await resp.json();
    const items = Array.isArray(json.items) ? json.items : [];
    if (items.length === 0) return null;

    const filtrados = validarMatch
      ? items.filter((it) => {
          const v = it.volumeInfo || {};
          return correspondeLivro(livro, v.title, v.authors || []);
        })
      : items;

    if (filtrados.length === 0) return null;

    const ordenado = [...filtrados].sort((a, b) => {
      const va = a.volumeInfo || {};
      const vb = b.volumeInfo || {};
      const temCapa = (v) =>
        Boolean(
          v.imageLinks?.medium ||
            v.imageLinks?.small ||
            v.imageLinks?.thumbnail ||
            v.imageLinks?.smallThumbnail
        );
      const score = (v) =>
        (v.language === 'pt' || v.language === 'pt-BR' ? 4 : 0) +
        (temCapa(v) ? 2 : 0) +
        (v.pageCount ? 1 : 0);
      return score(vb) - score(va);
    });

    const melhorPaginas =
      ordenado
        .map((it) => it.volumeInfo?.pageCount)
        .find((p) => Number.isFinite(p) && p > 0) || null;
    const melhorAno =
      ordenado
        .map((it) => {
          const m = /^(\d{4})/.exec(String(it.volumeInfo?.publishedDate || ''));
          return m ? Number(m[1]) : null;
        })
        .find(Boolean) || null;
    const melhorGenero =
      ordenado
        .map((it) => palpitarGenero((it.volumeInfo?.categories || []).join(' ')))
        .find(Boolean) || '';

    for (const item of ordenado) {
      const v = item.volumeInfo || {};
      const rawThumb =
        v.imageLinks?.medium ||
        v.imageLinks?.small ||
        v.imageLinks?.thumbnail ||
        v.imageLinks?.smallThumbnail ||
        '';
      const capa = normalizarUrlGoogleBooks(rawThumb);
      const paginas = (Number.isFinite(v.pageCount) && v.pageCount > 0 ? v.pageCount : null) || melhorPaginas;
      const yearMatch = /^(\d{4})/.exec(String(v.publishedDate || ''));
      const anoPublicacao = (yearMatch ? Number(yearMatch[1]) : null) || melhorAno;
      const categorias = Array.isArray(v.categories) ? v.categories.join(' ') : '';
      const genero = palpitarGenero(categorias) || melhorGenero;

      if (capa && (await testarImagem(capa))) {
        return { capa, paginas, anoPublicacao, genero };
      }
    }

    const first = ordenado[0]?.volumeInfo;
    if (first) {
      const yearMatch = /^(\d{4})/.exec(String(first.publishedDate || ''));
      return {
        capa: '',
        paginas: (Number.isFinite(first.pageCount) && first.pageCount > 0 ? first.pageCount : null) || melhorPaginas,
        anoPublicacao: (yearMatch ? Number(yearMatch[1]) : null) || melhorAno,
        genero: palpitarGenero((first.categories || []).join(' ')) || melhorGenero,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function buscarOpenLibraryPorIsbn(isbn) {
  const clean = String(isbn || '').replace(/[^0-9Xx]/g, '');
  if (!clean) return '';
  const url = `https://covers.openlibrary.org/b/isbn/${clean}-L.jpg?default=false`;
  const ok = await testarImagem(url);
  return ok ? url : '';
}

async function buscarOpenLibraryPorQuery(livro, query) {
  try {
    if (!query) return null;
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&fields=title,author_name,cover_i,number_of_pages_median,subject,first_publish_year,language,isbn&limit=6`;
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const json = await resp.json();
    const docs = Array.isArray(json.docs) ? json.docs : [];
    const compativeis = docs.filter((d) => correspondeLivro(livro, d.title, d.author_name || []));
    if (compativeis.length === 0) return null;

    // Prioriza edição em português ('por') ou com ISBN brasileiro
    const ordenado = [...compativeis].sort((a, b) => {
      const score = (d) => {
        const langs = Array.isArray(d.language) ? d.language : [];
        const isbns = Array.isArray(d.isbn) ? d.isbn : [];
        return (
          (langs.includes('por') ? 4 : 0) +
          (isbns.some(isIsbnBrasileiro) ? 3 : 0) +
          (d.cover_i ? 2 : 0) +
          (d.number_of_pages_median ? 1 : 0)
        );
      };
      return score(b) - score(a);
    });

    const melhor = ordenado[0];
    const subjects = Array.isArray(melhor.subject) ? melhor.subject.join(' ') : '';
    const paginas =
      Number.isFinite(melhor.number_of_pages_median) && melhor.number_of_pages_median > 0
        ? Math.round(melhor.number_of_pages_median)
        : null;
    const anoPublicacao =
      Number.isFinite(melhor.first_publish_year) && melhor.first_publish_year > 0
        ? melhor.first_publish_year
        : null;
    const genero = palpitarGenero(subjects);
    const tipo = palpitarTipo(subjects);

    let capa = '';
    for (const doc of ordenado.slice(0, 3)) {
      const isbnPt = (doc.isbn || []).find(isIsbnBrasileiro);
      if (isbnPt) {
        const br = await buscarBrasilApiPorIsbn(isbnPt);
        if (br?.capa) {
          capa = br.capa;
          break;
        }
        capa = await buscarOpenLibraryPorIsbn(isbnPt);
        if (capa) break;
      }
    }

    if (!capa) {
      for (const doc of ordenado) {
        if (doc.cover_i) {
          const candidate = `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
          if (await testarImagem(candidate)) {
            capa = candidate;
            break;
          }
        }
      }
    }

    return { capa, paginas, anoPublicacao, genero, tipo };
  } catch {
    return null;
  }
}

export async function buscarMetadadosLivro(livro, { forcar = false } = {}) {
  const cached = !forcar ? obterDoCache(livro) : null;
  if (cached && cached.capa && (cached.paginas || livro.paginas)) {
    return cached;
  }

  let capa = cached?.capa || '';
  let paginas = cached?.paginas || null;
  let genero = cached?.genero || '';
  let anoPublicacao = cached?.anoPublicacao || null;
  let tipo = cached?.tipo || '';

  const isbn = String(livro.isbn || '').replace(/[^0-9Xx]/g, '');
  const titulo = String(livro.titulo || '').trim();
  const autor = String(livro.autor || '').trim();

  let tituloOficialBr = '';

  // 1. Se tiver ISBN brasileiro: tenta BrasilAPI, depois Open Library por ISBN
  if (isbn && isIsbnBrasileiro(isbn) && (!capa || !paginas)) {
    const br = await buscarBrasilApiPorIsbn(isbn);
    if (br) {
      capa = capa || br.capa;
      paginas = paginas || br.paginas;
      anoPublicacao = anoPublicacao || br.anoPublicacao;
      genero = genero || br.genero;
      tituloOficialBr = br.tituloOficial || '';
    }
    if (!capa) {
      capa = await buscarOpenLibraryPorIsbn(isbn);
    }
  }

  // 2. Apple Books Brasil (edicoes em portugues com CORS aberto e alta resolucao)
  if (!capa && titulo) {
    const apple = await buscarAppleBooksBr(livro, tituloOficialBr);
    if (apple) {
      capa = capa || apple.capa;
      anoPublicacao = anoPublicacao || apple.anoPublicacao;
      genero = genero || apple.genero;
    }
  }

  // 3. Google Books (ISBN ou titulo+autor, inclusive para buscar paginas mesmo se ja houver capa)
  if ((!capa || !paginas) && isbn) {
    const gbIsbn = await buscarGoogleBooks(livro, `isbn:${isbn}`, {
      preferirPt: false,
      validarMatch: false,
    });
    if (gbIsbn) {
      capa = capa || gbIsbn.capa;
      paginas = paginas || gbIsbn.paginas;
      anoPublicacao = anoPublicacao || gbIsbn.anoPublicacao;
      genero = genero || gbIsbn.genero;
    }
  }

  if ((!capa || !paginas) && titulo) {
    const qNatural = [titulo, autor].filter(Boolean).join(' ');
    const gbPt = await buscarGoogleBooks(livro, qNatural, {
      preferirPt: true,
      validarMatch: true,
    });
    if (gbPt) {
      capa = capa || gbPt.capa;
      paginas = paginas || gbPt.paginas;
      anoPublicacao = anoPublicacao || gbPt.anoPublicacao;
      genero = genero || gbPt.genero;
    }
    if (!paginas && !livro.paginas) {
      const gbAny = await buscarGoogleBooks(livro, qNatural, {
        preferirPt: false,
        validarMatch: true,
      });
      if (gbAny) {
        capa = capa || gbAny.capa;
        paginas = paginas || gbAny.paginas;
        anoPublicacao = anoPublicacao || gbAny.anoPublicacao;
        genero = genero || gbAny.genero;
      }
    }
  }

  // 4. Se ISBN nao-BR e ainda sem capa, tenta Open Library por ISBN
  if (!capa && isbn && !isIsbnBrasileiro(isbn)) {
    capa = await buscarOpenLibraryPorIsbn(isbn);
  }

  // 5. Open Library Search com validacao estrita de titulo + autor
  const precisaMetadados =
    !capa || (!paginas && !livro.paginas) || (!genero && !livro.genero) || (!anoPublicacao && !livro.anoPublicacao);
  if (precisaMetadados && titulo) {
    const ol = await buscarOpenLibraryPorQuery(livro, [titulo, autor].filter(Boolean).join(' '));
    if (ol) {
      capa = capa || ol.capa;
      paginas = paginas || ol.paginas;
      anoPublicacao = anoPublicacao || ol.anoPublicacao;
      genero = genero || ol.genero;
      tipo = tipo || ol.tipo;
    }
  }

  const resultado = { capa, paginas, genero, anoPublicacao, tipo };
  if (capa || paginas || genero || anoPublicacao) {
    salvarNoCache(livro, resultado);
  }
  return resultado;
}

export async function buscarPaginasLivro(livro) {
  if (!livro) return { paginas: null, genero: '', anoPublicacao: null };
  const cached = obterDoCache(livro);
  if (cached?.paginas && Number(cached.paginas) > 0) {
    return {
      paginas: cached.paginas,
      genero: cached.genero || '',
      anoPublicacao: cached.anoPublicacao || null,
    };
  }

  let paginas = null;
  let genero = cached?.genero || '';
  let anoPublicacao = cached?.anoPublicacao || null;

  const isbn = String(livro.isbn || '').replace(/[^0-9Xx]/g, '');
  const titulo = String(livro.titulo || '').trim();
  const autor = String(livro.autor || '').trim();

  if (isbn && isIsbnBrasileiro(isbn)) {
    const br = await buscarBrasilApiPorIsbn(isbn);
    if (br) {
      paginas = paginas || br.paginas;
      genero = genero || br.genero;
      anoPublicacao = anoPublicacao || br.anoPublicacao;
    }
  }

  if (!paginas && isbn) {
    const gbIsbn = await buscarGoogleBooks(livro, `isbn:${isbn}`, {
      preferirPt: false,
      validarMatch: false,
    });
    if (gbIsbn) {
      paginas = paginas || gbIsbn.paginas;
      genero = genero || gbIsbn.genero;
      anoPublicacao = anoPublicacao || gbIsbn.anoPublicacao;
    }
  }

  if (!paginas && titulo) {
    const qNatural = [titulo, autor].filter(Boolean).join(' ');
    const gbPt = await buscarGoogleBooks(livro, qNatural, {
      preferirPt: true,
      validarMatch: true,
    });
    if (gbPt) {
      paginas = paginas || gbPt.paginas;
      genero = genero || gbPt.genero;
      anoPublicacao = anoPublicacao || gbPt.anoPublicacao;
    }
    if (!paginas) {
      const gbAny = await buscarGoogleBooks(livro, qNatural, {
        preferirPt: false,
        validarMatch: true,
      });
      if (gbAny) {
        paginas = paginas || gbAny.paginas;
        genero = genero || gbAny.genero;
        anoPublicacao = anoPublicacao || gbAny.anoPublicacao;
      }
    }
  }

  if (!paginas && titulo) {
    const ol = await buscarOpenLibraryPorQuery(livro, [titulo, autor].filter(Boolean).join(' '));
    if (ol) {
      paginas = paginas || ol.paginas;
      genero = genero || ol.genero;
      anoPublicacao = anoPublicacao || ol.anoPublicacao;
    }
  }

  if (paginas || genero || anoPublicacao) {
    salvarNoCache(livro, { paginas, genero, anoPublicacao });
  }
  return { paginas, genero, anoPublicacao };
}

const SUGESTOES_CACHE = new Map();

function extrairIsbnGoogle(industryIdentifiers) {
  const list = Array.isArray(industryIdentifiers) ? industryIdentifiers : [];
  const isbn13 = list.find((i) => i.type === 'ISBN_13')?.identifier;
  if (isbn13) return String(isbn13).replace(/[^0-9Xx]/g, '');
  const isbn10 = list.find((i) => i.type === 'ISBN_10')?.identifier;
  return isbn10 ? String(isbn10).replace(/[^0-9Xx]/g, '') : '';
}

function chaveSugestao(item) {
  const titNorm = normalizarTexto(limparSubtitulo(item.titulo));
  const autorPartes = normalizarTexto(item.autor).split(/\s+/).filter(Boolean);
  const sobrenome = autorPartes[autorPartes.length - 1] || '';
  return `${titNorm}|${sobrenome}`;
}

async function sugerirAppleBooksBr(query, signal) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=ebook&country=br&limit=8`;
  const resp = await fetch(url, { signal });
  if (!resp.ok) return [];
  const json = await resp.json();
  const results = Array.isArray(json.results) ? json.results : [];
  return results
    .filter((item) => item.trackName)
    .map((item) => {
      const thumb = item.artworkUrl100 || item.artworkUrl60 || '';
      const capa = thumb ? String(thumb).replace(/\/\d+x\d+bb\./, '/600x600bb.') : '';
      const genresText = Array.isArray(item.genres) ? item.genres.join(' ') : '';
      const yearMatch = /^(\d{4})/.exec(String(item.releaseDate || ''));
      const titulo = String(item.trackName || '').trim();
      return {
        titulo,
        autor: String(item.artistName || '').trim(),
        capa,
        paginas: null,
        isbn: '',
        anoPublicacao: yearMatch ? Number(yearMatch[1]) : null,
        genero: palpitarGenero(genresText),
        tipo: palpitarTipo(`${genresText} ${titulo}`),
        fonte: 'apple',
      };
    });
}

async function sugerirGoogleBooksPt(query, signal) {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&langRestrict=pt&maxResults=6`;
  const resp = await fetch(url, { signal });
  if (!resp.ok) return [];
  const json = await resp.json();
  const items = Array.isArray(json.items) ? json.items : [];
  return items
    .filter((it) => it.volumeInfo?.title)
    .map((it) => {
      const v = it.volumeInfo || {};
      const rawThumb =
        v.imageLinks?.thumbnail ||
        v.imageLinks?.smallThumbnail ||
        v.imageLinks?.small ||
        '';
      const categorias = Array.isArray(v.categories) ? v.categories.join(' ') : '';
      const yearMatch = /^(\d{4})/.exec(String(v.publishedDate || ''));
      const titulo = String(v.title || '').trim();
      return {
        titulo,
        autor: Array.isArray(v.authors) && v.authors[0] ? String(v.authors[0]).trim() : '',
        capa: normalizarUrlGoogleBooks(rawThumb),
        paginas: Number.isFinite(v.pageCount) && v.pageCount > 0 ? v.pageCount : null,
        isbn: extrairIsbnGoogle(v.industryIdentifiers),
        anoPublicacao: yearMatch ? Number(yearMatch[1]) : null,
        genero: palpitarGenero(categorias),
        tipo: palpitarTipo(`${categorias} ${titulo}`),
        fonte: 'google',
      };
    });
}

async function sugerirOpenLibrary(query, signal) {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&fields=title,author_name,cover_i,number_of_pages_median,subject,first_publish_year,isbn&limit=6`;
  const resp = await fetch(url, { signal });
  if (!resp.ok) return [];
  const json = await resp.json();
  const docs = Array.isArray(json.docs) ? json.docs : [];
  return docs
    .filter((d) => d.title)
    .map((d) => {
      const subjects = Array.isArray(d.subject) ? d.subject.join(' ') : '';
      const titulo = String(d.title || '').trim();
      const isbns = Array.isArray(d.isbn) ? d.isbn : [];
      const isbnBr = isbns.find(isIsbnBrasileiro) || isbns[0] || '';
      return {
        titulo,
        autor: Array.isArray(d.author_name) && d.author_name[0] ? String(d.author_name[0]).trim() : '',
        capa: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '',
        paginas:
          Number.isFinite(d.number_of_pages_median) && d.number_of_pages_median > 0
            ? Math.round(d.number_of_pages_median)
            : null,
        isbn: String(isbnBr).replace(/[^0-9Xx]/g, ''),
        anoPublicacao:
          Number.isFinite(d.first_publish_year) && d.first_publish_year > 0 ? d.first_publish_year : null,
        genero: palpitarGenero(subjects),
        tipo: palpitarTipo(`${subjects} ${titulo}`),
        fonte: 'openlibrary',
      };
    });
}

function mesclarSugestoes(listas) {
  const mapa = new Map();

  for (const lista of listas) {
    for (const item of lista) {
      if (!item?.titulo) continue;
      const chave = chaveSugestao(item);
      const existente = mapa.get(chave);
      if (!existente) {
        mapa.set(chave, { ...item });
      } else {
        if (!existente.capa && item.capa) {
          existente.capa = item.capa;
        } else if (item.fonte === 'apple' && item.capa) {
          existente.capa = item.capa;
        }
        if (!existente.autor && item.autor) existente.autor = item.autor;
        if (!existente.paginas && item.paginas) existente.paginas = item.paginas;
        if (!existente.isbn && item.isbn) existente.isbn = item.isbn;
        if (!existente.genero && item.genero) existente.genero = item.genero;
        if ((!existente.tipo || existente.tipo === 'Livro') && item.tipo && item.tipo !== 'Livro') {
          existente.tipo = item.tipo;
        }
        if (!existente.anoPublicacao && item.anoPublicacao) {
          existente.anoPublicacao = item.anoPublicacao;
        }
      }
    }
  }

  return Array.from(mapa.values()).sort((a, b) => {
    const score = (x) =>
      (x.capa ? 4 : 0) +
      (x.fonte === 'apple' ? 2 : 0) +
      (x.paginas ? 1 : 0) +
      (x.autor ? 1 : 0);
    return score(b) - score(a);
  });
}

export async function buscarSugestoesLivros(query, { signal, limit = 6 } = {}) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  const cacheKey = normalizarTexto(q);
  if (SUGESTOES_CACHE.has(cacheKey)) {
    return SUGESTOES_CACHE.get(cacheKey).slice(0, limit);
  }

  const [appleRes, googleRes] = await Promise.allSettled([
    sugerirAppleBooksBr(q, signal),
    sugerirGoogleBooksPt(q, signal),
  ]);

  if (signal?.aborted) return [];

  const appleItems = appleRes.status === 'fulfilled' ? appleRes.value : [];
  const googleItems = googleRes.status === 'fulfilled' ? googleRes.value : [];

  let combinados = mesclarSugestoes([appleItems, googleItems]);

  if (combinados.length === 0 && !signal?.aborted) {
    try {
      const olItems = await sugerirOpenLibrary(q, signal);
      combinados = mesclarSugestoes([olItems]);
    } catch {
      combinados = [];
    }
  }

  if (!signal?.aborted && combinados.length > 0) {
    SUGESTOES_CACHE.set(cacheKey, combinados);
  }

  return combinados.slice(0, limit);
}

export async function enriquecerLivros(
  livros,
  { onBookUpdate, onProgress, concurrency = 2, isCancelled } = {}
) {
  const alvos = livros
    .map((livro, index) => ({ livro, index }))
    .filter(
      ({ livro }) =>
        (!livro.capa && !livro.capaManual && (livro.titulo || livro.isbn)) ||
        (!livro.paginas && (livro.titulo || livro.isbn)) ||
        (!livro.genero && (livro.titulo || livro.isbn))
    );

  if (alvos.length === 0) return;

  let concluidos = 0;
  onProgress?.(0, alvos.length);

  let cursor = 0;
  const worker = async () => {
    while (cursor < alvos.length) {
      if (isCancelled?.()) return;
      const atual = alvos[cursor];
      cursor += 1;
      const { livro, index } = atual;

      const meta = await buscarMetadadosLivro(livro);
      if (isCancelled?.()) return;

      let mudou = false;
      if (meta.capa && !livro.capa && !livro.capaManual) {
        livro.capa = meta.capa;
        mudou = true;
      }
      if (
        meta.paginas &&
        !livro._paginasManual &&
        !livro._paginasErro &&
        (!livro.paginas || Number(livro.paginas) <= 0)
      ) {
        livro.paginas = meta.paginas;
        mudou = true;
      }
      if (meta.genero && !livro.genero) {
        livro.genero = meta.genero;
        mudou = true;
      }
      if (meta.anoPublicacao && !livro.anoPublicacao) {
        livro.anoPublicacao = meta.anoPublicacao;
        mudou = true;
      }

      concluidos += 1;
      if (mudou) {
        onBookUpdate?.(index, livro);
      }
      onProgress?.(concluidos, alvos.length);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, alvos.length) }, () => worker())
  );
}
