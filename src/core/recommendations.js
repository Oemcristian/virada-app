import catalogoPadrao from '../data/recomendacoes.json' with { type: 'json' };
import { AMAZON_TAG } from '../config.js';
import { normalizarTexto } from '../data/generos.js';
import { obterDoCache } from './covers.js';
import { plural } from './format.js';

const SUBJECT_EN_POR_GENERO = {
  romance: 'romance',
  terror: 'horror',
  suspense: 'thriller',
  fantasia: 'fantasy',
  'ficcao cientifica': 'science_fiction',
  'nao ficcao': 'nonfiction',
  biografia: 'biography',
  poesia: 'poetry',
  classico: 'classics',
  comedia: 'humor',
  religiao: 'religion',
  'jovem adulto': 'young_adult',
  manga: 'manga',
  hq: 'comics',
  filosofia: 'philosophy',
};

export function normalizarGeneroRec(genero) {
  const norm = normalizarTexto(genero);
  if (!norm) return '';
  if (norm === 'shonen / manga' || norm === 'shonen' || norm === 'manga') {
    return 'manga';
  }
  return norm;
}

export function limparTituloBase(titulo) {
  return normalizarTexto(titulo)
    .replace(/\s*\([^()]*\)\s*$/g, '')
    .replace(/\s*[:–—-]\s*.+$/, '')
    .replace(/\s+vol\.?\s*\d+$/i, '')
    .replace(/\s*#\d+.*$/, '')
    .trim();
}

export function isbn13ParaIsbn10(isbn) {
  const clean = String(isbn || '').replace(/[^0-9Xx]/g, '').toUpperCase();
  if (/^\d{9}[\dX]$/.test(clean)) return clean;
  if (/^978\d{10}$/.test(clean)) {
    const core = clean.slice(3, 12);
    let sum = 0;
    for (let i = 0; i < 9; i += 1) {
      sum += (10 - i) * Number(core[i]);
    }
    const rem = (11 - (sum % 11)) % 11;
    const check = rem === 10 ? 'X' : String(rem);
    return `${core}${check}`;
  }
  return '';
}

export function linkAmazonAfiliado(asin, tag = AMAZON_TAG) {
  const cleanAsin = String(asin || '').trim();
  if (!/^[A-Za-z0-9]{10}$/.test(cleanAsin)) return '';
  return `https://www.amazon.com.br/dp/${encodeURIComponent(cleanAsin)}?tag=${encodeURIComponent(tag)}`;
}

export function capaRecomendacaoOpenLibrary(item) {
  const isbn = String(item?.isbn10 || item?.asin || '').replace(/[^0-9Xx]/g, '');
  if (!isbn) return '';
  return `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`;
}

export function capaRecomendacaoAmazon(item) {
  const isbn = String(item?.isbn10 || item?.asin || '').replace(/[^0-9Xx]/g, '');
  if (!isbn) return '';
  return `https://images-na.ssl-images-amazon.com/images/P/${isbn}.01.MZZZZZZZ.jpg`;
}

function coletarConjuntoLidos(livros = []) {
  const isbns = new Set();
  const titulos = new Set();

  for (const livro of livros) {
    if (!livro) continue;
    const candidatosIsbn = [livro.isbn, livro.isbn10, livro.asin];
    for (const raw of candidatosIsbn) {
      const clean = String(raw || '').replace(/[^0-9Xx]/g, '').toUpperCase();
      if (!clean) continue;
      isbns.add(clean);
      const conv = isbn13ParaIsbn10(clean);
      if (conv) isbns.add(conv);
    }

    const tFull = normalizarTexto(livro.titulo);
    const tBase = limparTituloBase(livro.titulo);
    if (tFull) titulos.add(tFull);
    if (tBase) titulos.add(tBase);
  }

  return { isbns, titulos };
}

function livroJaFoiLido(item, lidosSet) {
  const isbnsItem = [item.isbn10, item.asin]
    .map((x) => String(x || '').replace(/[^0-9Xx]/g, '').toUpperCase())
    .filter(Boolean);

  for (const code of isbnsItem) {
    if (lidosSet.isbns.has(code)) return true;
  }

  const tFull = normalizarTexto(item.titulo);
  const tBase = limparTituloBase(item.titulo);
  if (tFull && lidosSet.titulos.has(tFull)) return true;
  if (tBase && lidosSet.titulos.has(tBase)) return true;
  return false;
}

function enriquecerItemSaida(item, extras = {}) {
  const asin = String(item.asin || item.isbn10 || '').trim();
  const isbn10 = String(item.isbn10 || item.asin || '').trim();
  const cached = obterDoCache({ titulo: item.titulo, autor: item.autor, isbn: isbn10 || asin });
  const olUrl = item.coverId
    ? `https://covers.openlibrary.org/b/id/${item.coverId}-L.jpg`
    : capaRecomendacaoOpenLibrary({ isbn10, asin });
  return {
    titulo: item.titulo,
    autor: item.autor,
    asin,
    isbn10,
    genero: extras.genero || item.genero || '',
    joia: Boolean(item.joia),
    motivoCatalogo: item.motivo || '',
    motivoExibido: extras.motivoExibido || item.motivo || '',
    pontos: extras.pontos ?? 0,
    regras: extras.regras || [],
    linkAmazon: linkAmazonAfiliado(asin),
    capaUrl: cached?.capa || olUrl,
    capaFallbackAmazon: capaRecomendacaoAmazon({ isbn10, asin }),
  };
}

export function calcularRecomendacoes({
  metricas = {},
  perfil = null,
  livrosLidos = [],
  catalogo = catalogoPadrao,
} = {}) {
  const todosLidos = [
    ...(Array.isArray(livrosLidos) ? livrosLidos : []),
    ...(Array.isArray(metricas.concluidos) ? metricas.concluidos : []),
    ...(Array.isArray(metricas.abandonados) ? metricas.abandonados : []),
    ...(Array.isArray(metricas.vsAnoAnterior?.livrosAnoAnterior)
      ? metricas.vsAnoAnterior.livrosAnoAnterior
      : []),
  ];

  const lidosSet = coletarConjuntoLidos(todosLidos);

  const autoresAbandonados = new Set(
    (metricas.abandonados || [])
      .map((l) => normalizarTexto(l.autor))
      .filter(Boolean)
  );

  const autorDoAnoNome = String(metricas.autorDoAno?.nome || '').trim();
  const autorDoAnoNorm = normalizarTexto(autorDoAnoNome);
  const autorDoAnoQtd = metricas.autorDoAno?.obras || 0;

  const generoDoAnoNome = String(metricas.generoDoAno?.nome || '').trim();
  const generoDoAnoNorm = normalizarGeneroRec(generoDoAnoNome);

  const segundoGeneroObj = Array.isArray(metricas.generos) ? metricas.generos[1] : null;
  const segundoGeneroNome = String(segundoGeneroObj?.nome || '').trim();
  const segundoGeneroNorm = normalizarGeneroRec(segundoGeneroNome);

  const generosPerfil = new Set(
    (catalogo.perfis?.[perfil?.id] || []).map((g) => normalizarGeneroRec(g))
  );

  const avaliados = [];
  const vistos = new Set();
  let indiceCatalogo = 0;

  for (const [generoNomeRaw, lista] of Object.entries(catalogo.generos || {})) {
    const generoDisplay = generoNomeRaw === 'Shonen / Mangá' ? 'Mangá' : generoNomeRaw;
    const generoNorm = normalizarGeneroRec(generoNomeRaw);

    for (const item of lista || []) {
      const idxAtual = indiceCatalogo;
      indiceCatalogo += 1;

      if (livroJaFoiLido(item, lidosSet)) continue;

      const dedupeKey = `${String(item.asin || '').toUpperCase()}|${normalizarTexto(item.titulo)}`;
      if (vistos.has(dedupeKey)) continue;
      vistos.add(dedupeKey);

      const autorNorm = normalizarTexto(item.autor);
      let pontos = 0;
      const regras = [];
      let melhorRegra = null;

      if (autorDoAnoNorm && autorNorm === autorDoAnoNorm) {
        pontos += 5;
        regras.push('autor(+5)');
        melhorRegra = {
          peso: 5,
          texto: `Porque você leu ${autorDoAnoQtd} ${plural(autorDoAnoQtd, 'livro', 'livros')} de ${autorDoAnoNome}`,
        };
      }

      if (generoDoAnoNorm && generoNorm === generoDoAnoNorm) {
        pontos += 3;
        regras.push('genero_ano(+3)');
        if (!melhorRegra || 3 > melhorRegra.peso) {
          melhorRegra = {
            peso: 3,
            texto: `Porque ${generoDoAnoNome} foi o seu gênero do ano`,
          };
        }
      } else if (segundoGeneroNorm && generoNorm === segundoGeneroNorm) {
        pontos += 2;
        regras.push('segundo_genero(+2)');
        if (!melhorRegra || 2 > melhorRegra.peso) {
          melhorRegra = {
            peso: 2,
            texto: `Porque ${segundoGeneroNome} foi um dos seus gêneros favoritos`,
          };
        }
      }

      if (generosPerfil.has(generoNorm)) {
        pontos += 2;
        regras.push('perfil(+2)');
        if (!melhorRegra || 2 > melhorRegra.peso) {
          melhorRegra = {
            peso: 2,
            texto: perfil?.nome
              ? `Combina com o seu perfil ${perfil.nome}`
              : `Combina com o seu perfil de leitura`,
          };
        }
      }

      const afinidade = pontos;

      if (autorNorm && autoresAbandonados.has(autorNorm)) {
        pontos -= 3;
        regras.push('autor_abandonado(-3)');
      }

      if (item.joia === true && afinidade > 0) {
        pontos += 2;
        regras.push('joia(+2)');
      }

      avaliados.push({
        ...enriquecerItemSaida(item, {
          genero: generoDisplay,
          pontos,
          regras,
          motivoExibido: melhorRegra ? melhorRegra.texto : item.motivo,
        }),
        indiceCatalogo: idxAtual,
      });
    }
  }

  avaliados.sort((a, b) => b.pontos - a.pontos || a.indiceCatalogo - b.indiceCatalogo);

  const temMatchPositivo = avaliados.some((item) => item.pontos > 0);
  let escolhidos = [];
  let origem = 'catalogo';

  if (temMatchPositivo) {
    escolhidos = avaliados.slice(0, 3);
  } else {
    origem = 'padrao';
    const padraoNaoLidos = (catalogo.padrao || [])
      .filter((item) => !livroJaFoiLido(item, lidosSet))
      .map((item) => enriquecerItemSaida(item, { pontos: item.joia ? 2 : 0, regras: ['padrao'] }));
    escolhidos = (padraoNaoLidos.length > 0 ? padraoNaoLidos : (catalogo.padrao || []).map((i) => enriquecerItemSaida(i))).slice(0, 3);
  }

  // Regra da joia (Seção 12.2): entre os 3, pelo menos 1 precisa ser joia: true
  if (escolhidos.length > 0 && !escolhidos.some((item) => item.joia)) {
    const escolhidosAsins = new Set(escolhidos.slice(0, 2).map((x) => x.asin));
    const joiaCandidata =
      avaliados.find((x) => x.joia && !escolhidosAsins.has(x.asin)) ||
      (catalogo.padrao || [])
        .filter((x) => x.joia && !livroJaFoiLido(x, lidosSet) && !escolhidosAsins.has(x.asin))
        .map((x) => enriquecerItemSaida(x, { pontos: 2, regras: ['joia_reserva'] }))[0];

    if (joiaCandidata) {
      if (escolhidos.length >= 3) {
        escolhidos[2] = joiaCandidata;
      } else {
        escolhidos.push(joiaCandidata);
      }
    }
  }

  return {
    origem,
    precisaReservaOpenLibrary: !temMatchPositivo,
    destaque: escolhidos[0] || null,
    alternativas: escolhidos.slice(1, 3),
    todos: escolhidos,
    ranking: avaliados,
  };
}

export async function buscarRecomendacaoReservaOpenLibrary(generoNome, livrosLidos = [], { signal } = {}) {
  const norm = normalizarGeneroRec(generoNome);
  const subject = SUBJECT_EN_POR_GENERO[norm];
  if (!subject) return null;

  const lidosSet = coletarConjuntoLidos(livrosLidos);

  try {
    const url = `https://openlibrary.org/search.json?subject=${encodeURIComponent(subject)}&language=por&sort=rating&fields=title,author_name,isbn,cover_i&limit=20`;
    const resp = await fetch(url, { signal });
    if (!resp.ok) return null;
    const json = await resp.json();
    const docs = Array.isArray(json.docs) ? json.docs : [];

    for (const doc of docs) {
      const isbns = Array.isArray(doc.isbn) ? doc.isbn : [];
      const isbnBr = isbns.find((c) => /^(97885|97865)/.test(String(c || '').replace(/[^0-9]/g, '')));
      if (!isbnBr) continue;
      const isbn10 = isbn13ParaIsbn10(isbnBr);
      if (!isbn10) continue;

      const candidato = {
        titulo: String(doc.title || '').trim(),
        autor: Array.isArray(doc.author_name) && doc.author_name[0] ? String(doc.author_name[0]).trim() : '',
        asin: isbn10,
        isbn10,
        coverId: doc.cover_i || null,
        motivo: `Sugestão em português muito bem avaliada em ${generoNome}.`,
        joia: false,
      };

      if (!candidato.titulo || livroJaFoiLido(candidato, lidosSet)) continue;
      return enriquecerItemSaida(candidato, {
        genero: generoNome,
        pontos: 1,
        regras: ['openlibrary_reserva'],
        motivoExibido: `Porque ${generoNome} foi destaque na sua leitura`,
      });
    }
    return null;
  } catch {
    return null;
  }
}
