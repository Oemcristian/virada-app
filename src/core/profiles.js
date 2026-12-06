import perfisData from '../data/perfis.json' with { type: 'json' };
import { PERFIL_TEMAS } from '../data/perfilTemas.js';
import { fmt, plural } from './format.js';

function compararOperador(valorAtual, op, alvo) {
  if (valorAtual === null || valorAtual === undefined || Number.isNaN(valorAtual)) {
    return false;
  }
  switch (op) {
    case '>=':
      return valorAtual >= alvo;
    case '<=':
      return valorAtual <= alvo;
    case '<':
      return valorAtual < alvo;
    case '>':
      return valorAtual > alvo;
    case '===':
    case '==':
      return valorAtual === alvo;
    default:
      return false;
  }
}

function avaliarRegra(regra, metricas) {
  const concluidos = metricas.concluidos || [];
  const total = metricas.obras || 0;
  if (total === 0) return { ok: false, n: 0, pct: 0, livros: [] };

  if (Array.isArray(regra.generos)) {
    const lista = concluidos.filter((l) => regra.generos.includes(l.genero));
    const fracao = lista.length / total;
    return {
      ok: fracao >= regra.min,
      n: lista.length,
      pct: Math.round(fracao * 100),
      livros: lista,
    };
  }

  if (Array.isArray(regra.tipos)) {
    const lista = concluidos.filter((l) => regra.tipos.includes(l.tipo));
    const fracao = lista.length / total;
    return {
      ok: fracao >= regra.min,
      n: lista.length,
      pct: Math.round(fracao * 100),
      livros: lista,
    };
  }

  if (regra.metrica) {
    if (
      (regra.metrica === 'mediaPaginasLivros' || regra.metrica === 'mediaPaginas') &&
      !(metricas.obrasComPaginas > 0)
    ) {
      return { ok: false, n: 0, pct: 0, livros: [] };
    }
    if (regra.metrica === 'pctMaiorGenero' && (!metricas.generos || metricas.generos.length < 2)) {
      return { ok: false, n: 0, pct: 0, livros: [] };
    }
    const val = metricas[regra.metrica];
    const ok = compararOperador(val, regra.op, regra.valor);
    const pct =
      regra.metrica === 'pctClassicos' || regra.metrica === 'pctMaiorGenero'
        ? Math.round((val || 0) * 100)
        : 0;
    const livrosFiltrados =
      regra.metrica === 'pctClassicos'
        ? concluidos.filter((l) => l.anoPublicacao && l.anoPublicacao < 1950)
        : concluidos;
    return {
      ok,
      n: livrosFiltrados.length,
      pct,
      valor: val,
      livros: livrosFiltrados,
    };
  }

  return { ok: false, n: 0, pct: 0, livros: [] };
}

function preencherLacunas(template, vars) {
  const comPlural = String(template || '').replace(
    /\{p:(\w+):([^|}]+)\|([^}]+)\}/g,
    (_, key, sing, plur) => plural(vars[key], sing, plur)
  );
  return comPlural.replace(/\{(\w+)\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : ''
  );
}

export function calcularPerfil(metricas) {
  const total = metricas.obras || 0;
  const paginas = fmt(metricas.total || 0);

  let principal = null;
  let matchPrincipal = { n: total, pct: 100, livros: metricas.concluidos || [] };

  for (const perfil of perfisData.perfis) {
    const res = avaliarRegra(perfil.regra, metricas);
    if (res.ok) {
      principal = perfil;
      matchPrincipal = res;
      break;
    }
  }

  if (!principal) {
    principal = perfisData.perfilPadrao;
    matchPrincipal = {
      n: total,
      pct: 100,
      livros: metricas.concluidos || [],
    };
  }

  const vars = {
    n: matchPrincipal.n,
    total,
    pct: matchPrincipal.pct,
    valor:
      principal.regra?.metrica === 'pctClassicos'
        ? `${matchPrincipal.pct}%`
        : matchPrincipal.n,
    autor: metricas.autorDoAno?.nome || '',
    genero: metricas.generoDoAno?.nome || '',
    paginas,
    paginasNum: metricas.total || 0,
  };

  let traco = null;
  for (const cand of perfisData.tracos) {
    if (cand.id === principal.id) continue;
    const res = avaliarRegra(cand.regra, metricas);
    if (res.ok) {
      const rawVal = res.valor;
      const valorFmt =
        cand.regra.metrica === 'notaMedia'
          ? Number(rawVal).toFixed(1).replace('.', ',')
          : fmt(rawVal);
      traco = {
        id: cand.id,
        nome: cand.nome,
        texto: preencherLacunas(cand.texto, {
          valor: valorFmt,
          valorNum: rawVal,
          autor: metricas.maiorSerieAutor || metricas.autorDoAno?.nome || '',
          pct: res.pct,
          n: res.n,
          total,
          paginas,
          paginasNum: metricas.total || 0,
        }),
      };
      break;
    }
  }

  const tema = PERFIL_TEMAS[principal.id] || PERFIL_TEMAS.leitor;
  const valorDestaque =
    principal.regra?.metrica === 'pctClassicos'
      ? `${matchPrincipal.pct}%`
      : String(matchPrincipal.n);

  let textoPrincipal = principal.texto;
  if (principal.id === 'explorador' && (metricas.mangas || 0) <= 1) {
    textoPrincipal =
      'Sagas envolventes e universos fantásticos: você gosta de se mudar para um mundo e ficar lá.';
  }

  return {
    id: principal.id,
    nome: principal.nome,
    texto: preencherLacunas(textoPrincipal, vars),
    selo: preencherLacunas(principal.selo, vars),
    valor: valorDestaque,
    cor: principal.cor,
    tema,
    traco,
    livrosOrbita:
      matchPrincipal.livros.length > 0
        ? matchPrincipal.livros
        : metricas.concluidos || [],
  };
}
