import { normalizarTexto } from '../data/generos.js';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_COMPLETOS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

function parseIsoDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
  if (!match) return null;
  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const d = new Date(ano, mes - 1, dia);
  if (d.getFullYear() !== ano || d.getMonth() !== mes - 1 || d.getDate() !== dia) {
    return null;
  }
  return d;
}

function isAnoBissexto(ano) {
  return (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
}

function calcularDiasDecorridos(ano, dataReferencia) {
  const refAno = dataReferencia.getFullYear();
  if (ano < refAno) {
    return isAnoBissexto(ano) ? 366 : 365;
  }
  if (ano > refAno) {
    return 1;
  }
  const inicio = new Date(ano, 0, 1);
  const hoje = new Date(refAno, dataReferencia.getMonth(), dataReferencia.getDate());
  return Math.max(1, Math.round((hoje - inicio) / 864e5) + 1);
}

function calcularMesDeOuro(concluidos) {
  const notas5 = concluidos
    .filter((l) => Number(l.nota) === 5 && parseIsoDate(l.data))
    .map((l) => ({ livro: l, date: parseIsoDate(l.data) }))
    .sort((a, b) => a.date - b.date);

  if (notas5.length < 2) return null;

  // Primeiro verifica o mês com mais notas 5 (desde que >= 2)
  const porMes = new Map();
  for (const item of notas5) {
    const m = item.date.getMonth();
    if (!porMes.has(m)) porMes.set(m, []);
    porMes.get(m).push(item);
  }

  let melhorMes = null;
  for (const [mesIndex, itens] of porMes.entries()) {
    if (itens.length < 2) continue;
    if (!melhorMes || itens.length > melhorMes.itens.length) {
      melhorMes = { mesIndex, itens };
    }
  }

  if (melhorMes) {
    const itens = melhorMes.itens;
    const dias = Math.max(
      1,
      Math.round((itens[itens.length - 1].date - itens[0].date) / 864e5)
    );
    return {
      mesIndex: melhorMes.mesIndex,
      mesNome: MESES_COMPLETOS[melhorMes.mesIndex],
      livros: itens.map((i) => i.livro),
      dias,
      totalNotas5NoAno: notas5.length,
    };
  }

  // Caso não haja 2 no mesmo mês, busca a maior janela de até 30 dias com >= 2 notas 5
  let melhorJanela = null;
  for (let i = 0; i < notas5.length; i += 1) {
    const janela = [notas5[i]];
    for (let j = i + 1; j < notas5.length; j += 1) {
      const diff = Math.round((notas5[j].date - notas5[i].date) / 864e5);
      if (diff <= 30) {
        janela.push(notas5[j]);
      } else {
        break;
      }
    }
    if (janela.length >= 2) {
      const dias = Math.max(
        1,
        Math.round((janela[janela.length - 1].date - janela[0].date) / 864e5)
      );
      if (
        !melhorJanela ||
        janela.length > melhorJanela.itens.length ||
        (janela.length === melhorJanela.itens.length && dias < melhorJanela.dias)
      ) {
        melhorJanela = { itens: janela, dias };
      }
    }
  }

  if (!melhorJanela) return null;

  const mesIndex = melhorJanela.itens[0].date.getMonth();
  return {
    mesIndex,
    mesNome: MESES_COMPLETOS[mesIndex],
    livros: melhorJanela.itens.map((i) => i.livro),
    dias: melhorJanela.dias,
    totalNotas5NoAno: notas5.length,
  };
}

export function chaveLivro(livro) {
  const titulo = normalizarTexto(livro?.titulo);
  if (!titulo) return '';
  const autor = normalizarTexto(livro?.autor);
  return `${titulo}|${autor}`;
}

export function deduplicarLivros(livros = []) {
  const vistos = new Set();
  const resultado = [];
  for (const livro of livros || []) {
    if (!livro || String(livro.titulo || '').trim().length === 0) continue;
    const chave = chaveLivro(livro);
    if (!chave || vistos.has(chave)) continue;
    vistos.add(chave);
    resultado.push(livro);
  }
  return resultado;
}

export function encontrarIndicesDuplicados(livros = []) {
  const vistos = new Set();
  const duplicados = new Set();
  (livros || []).forEach((livro, idx) => {
    const chave = chaveLivro(livro);
    if (!chave) return;
    if (vistos.has(chave)) {
      duplicados.add(idx);
    } else {
      vistos.add(chave);
    }
  });
  return duplicados;
}

export function calcularMetricas({
  livros = [],
  livrosAnoAnterior = [],
  ano = new Date().getFullYear(),
  dataReferencia = new Date(),
}) {
  const todosDoAno = deduplicarLivros(livros);
  const concluidos = todosDoAno.filter((l) => l.status === 'Concluído');
  const abandonados = todosDoAno.filter((l) => l.status === 'Abandonado');

  const pag = (l) => (Number.isFinite(Number(l.paginas)) && Number(l.paginas) > 0 ? Number(l.paginas) : 0);

  const total = concluidos.reduce((sum, l) => sum + pag(l), 0);
  const diasDecorridos = calcularDiasDecorridos(Number(ano), dataReferencia);
  const porDia = Math.round(total / diasDecorridos);
  const obras = concluidos.length;
  const concluidosComPaginas = concluidos.filter((l) => pag(l) > 0);
  const obrasComPaginas = concluidosComPaginas.length;

  const listaLivros = concluidos.filter((l) => l.tipo === 'Livro');
  const listaMangas = concluidos.filter((l) => l.tipo === 'Mangá');
  const listaHqs = concluidos.filter((l) => l.tipo === 'HQ');

  const paginasLivros = listaLivros.reduce((sum, l) => sum + pag(l), 0);
  const paginasMangas = listaMangas.reduce((sum, l) => sum + pag(l), 0);
  const paginasHqs = listaHqs.reduce((sum, l) => sum + pag(l), 0);

  const pctManga = total > 0 ? paginasMangas / total : 0;
  const pctMangaInt = Math.round(pctManga * 100);

  const folhas = Math.round(total / 2);
  const alturaExataM = folhas * 0.0001;
  const alturaM = Number(alturaExataM.toFixed(2));
  const alturaCm = Number((folhas * 0.01).toFixed(1));

  // Autor do ano & maior série (proxy: obras do mesmo autor)
  const autoresMap = new Map();
  for (const livro of concluidos) {
    const autor = String(livro.autor || '').trim();
    if (!autor) continue;
    const autorKey = normalizarTexto(autor) || autor;
    if (!autoresMap.has(autorKey)) {
      autoresMap.set(autorKey, { nome: autor, obras: 0, paginas: 0, livros: [] });
    }
    const entry = autoresMap.get(autorKey);
    entry.obras += 1;
    entry.paginas += pag(livro);
    entry.livros.push(livro);
  }
  const autoresOrdenados = [...autoresMap.values()]
    .map((entry) => ({
      ...entry,
      pctPaginas: total > 0 ? Math.round((entry.paginas / total) * 100) : 0,
    }))
    .sort((a, b) => b.obras - a.obras || b.paginas - a.paginas);
  const autorDoAno = autoresOrdenados[0] || null;
  const maiorSerie = autorDoAno ? autorDoAno.obras : 0;
  const maiorSerieAutor = autorDoAno ? autorDoAno.nome : '';

  // Gênero do ano & distribuição
  const generosMap = new Map();
  for (const livro of concluidos) {
    const genero = String(livro.genero || '').trim();
    if (!genero) continue;
    if (!generosMap.has(genero)) {
      generosMap.set(genero, { nome: genero, obras: 0, paginas: 0, livros: [] });
    }
    const entry = generosMap.get(genero);
    entry.obras += 1;
    entry.paginas += pag(livro);
    entry.livros.push(livro);
  }
  const generos = [...generosMap.values()]
    .map((g) => ({
      ...g,
      fracao: obras > 0 ? g.obras / obras : 0,
    }))
    .sort((a, b) => b.obras - a.obras || b.paginas - a.paginas);

  const generoDoAno = generos[0] || null;
  const pctMaiorGenero = generoDoAno ? generoDoAno.fracao : 0;

  // Top 5 (ordenado por nota desc, empate por páginas desc)
  const comNota = concluidos.filter((l) => Number(l.nota) > 0);
  const top5 = [...comNota]
    .sort((a, b) => Number(b.nota) - Number(a.nota) || pag(b) - pag(a))
    .slice(0, 5);

  const notaMedia =
    comNota.length > 0
      ? Number((comNota.reduce((sum, l) => sum + Number(l.nota), 0) / comNota.length).toFixed(1))
      : null;

  // Por mês (jan..dez)
  const mesAtual = dataReferencia.getFullYear() === Number(ano) ? dataReferencia.getMonth() : 11;
  const porMes = MESES.map((nome, index) => ({
    index,
    nome,
    livros: [],
    futuro: Number(ano) > dataReferencia.getFullYear() || (Number(ano) === dataReferencia.getFullYear() && index > mesAtual),
  }));

  for (const livro of concluidos) {
    const d = parseIsoDate(livro.data);
    if (!d) continue;
    porMes[d.getMonth()].livros.push(livro);
  }

  const mesesComLeitura = porMes.filter((m) => m.livros.length >= 1).length;

  // Mês de ouro
  const mesDeOuro = calcularMesDeOuro(concluidos);

  // Trechos marcados (inclui abandonados)
  const trechosPorLivro = todosDoAno
    .filter((l) => Number(l.trechos) > 0)
    .sort((a, b) => Number(b.trechos) - Number(a.trechos));
  const trechos = todosDoAno.reduce((sum, l) => sum + (Number(l.trechos) || 0), 0);
  const livrosComTrechos = trechosPorLivro.length;

  // Comparação com ano anterior (concluídos)
  const concluidosAnterior = deduplicarLivros(livrosAnoAnterior || []).filter(
    (l) => l.status === 'Concluído'
  );
  const obrasAnoAnterior = concluidosAnterior.length;
  const paginasAnoAnterior = concluidosAnterior.reduce((sum, l) => sum + pag(l), 0);
  const vsAnoAnterior =
    obrasAnoAnterior >= 1
      ? {
          anoAnterior: Number(ano) - 1,
          obrasAnoAnterior,
          paginasAnoAnterior,
          livrosAnoAnterior: concluidosAnterior,
          razao: Number((obras / obrasAnoAnterior).toFixed(1)),
        }
      : null;

  // Médias e clássicos (soma das páginas ÷ número de livros que TÊM páginas)
  const mediaPaginas = obrasComPaginas > 0 ? Math.round(total / obrasComPaginas) : 0;
  const mediaPaginasLivros = mediaPaginas;
  const classicosCount = concluidos.filter(
    (l) => Number.isFinite(Number(l.anoPublicacao)) && Number(l.anoPublicacao) > 0 && Number(l.anoPublicacao) < 1950
  ).length;
  const pctClassicos = obras > 0 ? classicosCount / obras : 0;

  return {
    ano: Number(ano),
    diasDecorridos,
    concluidos,
    abandonados,
    total,
    porDia,
    obras,
    obrasComPaginas,
    livros: listaLivros.length,
    mangas: listaMangas.length,
    hqs: listaHqs.length,
    listaLivros,
    listaMangas,
    listaHqs,
    paginasLivros,
    paginasMangas,
    paginasHqs,
    pctManga,
    pctMangaInt,
    folhas,
    alturaM,
    alturaExataM,
    alturaCm,
    autorDoAno,
    generoDoAno,
    generos,
    pctMaiorGenero,
    top5,
    notaMedia,
    porMes,
    mesesComLeitura,
    mesDeOuro,
    trechos,
    trechosPorLivro,
    livrosComTrechos,
    vsAnoAnterior,
    maiorSerie,
    maiorSerieAutor,
    mediaPaginas,
    mediaPaginasLivros,
    pctClassicos,
  };
}
