import { fmt, formatarAlturaPilha, formatarDiferencaPilha, plural } from '../core/format.js';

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

const GENRE_COLORS = {
  'Fantasia': '#FF48B0',
  'Mangá': '#0078BF',
  'Suspense': '#1A1A2E',
  'Não-Ficção': '#7B4FD6',
  'Filosofia': '#5B6C8F',
  'Ficção Científica': '#00A99D',
  'Biografia': '#FF7A3D',
  'Comédia': '#9FD3F0',
  'Romance': '#FF48B0',
  'Terror': '#1A1A2E',
  'Poesia': '#FF7A3D',
  'Clássico': '#0078BF',
  'Religião': '#7CC4FF',
  'Jovem Adulto': '#7B4FD6',
  'HQ': '#FFE800',
};

const REFS_BAIXAS = [
  { id: 'cadeira', nome: 'cadeira', art: 'uma cadeira', prep: 'uma cadeira', altura: 0.45, color: '#dfe5ea' },
  { id: 'mesa', nome: 'mesa', art: 'uma mesa', prep: 'uma mesa', altura: 0.75, color: '#F6F2E9' },
  { id: 'geladeira', nome: 'geladeira', art: 'uma geladeira', prep: 'uma geladeira', altura: 1.8, color: '#dfe5ea' },
];

const REFS_MEDIAS = [
  { id: 'geladeira', nome: 'geladeira', art: 'uma geladeira', prep: 'uma geladeira', altura: 1.8, color: '#dfe5ea' },
  { id: 'porta', nome: 'porta', art: 'uma porta', prep: 'uma porta', altura: 2.1, color: '#F6F2E9' },
  { id: 'trave', nome: 'trave', art: 'uma trave', prep: 'uma trave', altura: 2.44, color: '#ffffff' },
  { id: 'cesta', nome: 'cesta', art: 'uma cesta', prep: 'uma cesta', altura: 3.05, color: '#FFE800' },
];

const REFS_ALTAS = [
  { id: 'onibus', nome: 'ônibus', art: 'um ônibus', prep: 'um ônibus', altura: 3.2, color: '#FFE800' },
  { id: 'girafa', nome: 'girafa', art: 'uma girafa', prep: 'uma girafa', altura: 5.5, color: '#ffd1ec' },
  { id: 'poste', nome: 'poste', art: 'um poste', prep: 'um poste', altura: 9.0, color: '#dfe5ea' },
];

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

const parseDate = (str) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};

const formatDateLong = (str) => {
  const d = parseDate(str);
  if (!d) return '';
  const dia = d.getDate() === 1 ? '1º' : String(d.getDate());
  return `${dia} de ${MESES_COMPLETOS[d.getMonth()]}`;
};

const renderCover = (book, style = '', extraClass = '') => {
  const cls = extraClass ? `cv ${extraClass}` : 'cv';
  if (book.capa) {
    return `<img class="${cls}" src="${esc(book.capa)}" alt="${esc(book.titulo)}" style="${style}">`;
  }
  return `<div class="${cls} fake" style="${style}"><span>${esc(book.titulo || 'Livro')}</span><i></i><span style="font-weight:600;font-size:.85em">${esc(book.autor || '')}</span></div>`;
};

const renderStars = (nota) => {
  const n = Math.max(0, Math.min(5, Math.round(Number(nota) || 0)));
  const cheias = '★'.repeat(n);
  const vazias = n < 5 ? `<span class="star-empty" aria-hidden="true">${'★'.repeat(5 - n)}</span>` : '';
  return `<span class="stars-wrap" aria-label="${n} de 5 estrelas">${cheias}${vazias}</span>`;
};

function selecionarReferenciasPilha(alturaM) {
  if (alturaM > 3.5) {
    return REFS_ALTAS;
  }
  if (alturaM < 0.72) {
    return REFS_BAIXAS;
  }
  const filtradas = REFS_MEDIAS.filter(
    (r) => r.altura >= alturaM * 0.4 && r.altura <= alturaM * 1.6
  );
  if (filtradas.length >= 2) {
    return filtradas;
  }
  return [...REFS_MEDIAS]
    .sort((a, b) => Math.abs(a.altura - alturaM) - Math.abs(b.altura - alturaM))
    .slice(0, 3)
    .sort((a, b) => a.altura - b.altura);
}

function renderRefSvg(ref, cx, B0, k, box) {
  const h = (v) => B0 - v * k;

  if (ref.id === 'cadeira') {
    const seatY = B0 - 0.45 * k;
    const backY = B0 - 0.85 * k;
    const x = cx - 18;
    const w = 36;
    return (
      `<rect x="${x + 2}" y="${seatY}" width="4" height="${B0 - seatY}" fill="#9aa7b3"/>` +
      `<rect x="${x + w - 6}" y="${seatY}" width="4" height="${B0 - seatY}" fill="#6b7785"/>` +
      `<rect x="${x + 2}" y="${backY}" width="4" height="${seatY - backY}" fill="#c6cfd7"/>` +
      box(x, seatY + 4, w, 6, 10, '#e2a36b', '#a96a37', '#f3c596') +
      box(x, backY + 14, 10, 14, 6, '#e2a36b', '#a96a37', '#f3c596')
    );
  }

  if (ref.id === 'mesa') {
    const topH = 0.75 * k;
    const x = cx - 28;
    const w = 56;
    return (
      `<rect x="${x + 4}" y="${B0 - topH + 6}" width="5" height="${topH - 6}" fill="#8a552c"/>` +
      `<rect x="${x + w - 9}" y="${B0 - topH + 6}" width="5" height="${topH - 6}" fill="#6d411f"/>` +
      box(x, B0 - topH + 8, w, 8, 12, '#d9a06a', '#a96a37', '#f0c495')
    );
  }

  if (ref.id === 'geladeira') {
    const fH = Math.max(24, 1.8 * k - 7);
    const fw = 44;
    const fx = cx - fw / 2 - 4;
    const fd = 14;
    return (
      box(fx, B0, fw, fH, fd, 'url(#gFr)', '#9aa7b3', '#e9eef3', 'rx="1"') +
      `<line x1="${fx}" y1="${B0 - fH * 0.64}" x2="${fx + fw}" y2="${B0 - fH * 0.64}" stroke="#8b97a3" stroke-width="1.5"/>` +
      `<rect x="${fx + fw - 7}" y="${B0 - fH * 0.64 - 22}" width="3" height="16" rx="1.5" fill="#6b7785"/>` +
      `<rect x="${fx + fw - 7}" y="${B0 - fH * 0.64 + 6}" width="3" height="26" rx="1.5" fill="#6b7785"/>` +
      `<rect x="${fx + 5}" y="${B0 - fH + 4}" width="4" height="${Math.max(4, fH - 10)}" rx="2" fill="#fff" opacity=".55"/>` +
      `<rect x="${fx + 2}" y="${B0 - 4}" width="${fw - 4}" height="4" fill="#5b6672"/>`
    );
  }

  if (ref.id === 'porta') {
    const dH = Math.max(30, 2.1 * k - 4);
    const dw = 50;
    const dx = cx - dw / 2 - 2;
    const dd = 8;
    return (
      box(dx, B0, dw, dH, dd, '#efe9dc', '#b9b09c', '#fbf8f1') +
      `<rect x="${dx + 5}" y="${B0 - dH + 5}" width="${dw - 10}" height="${dH - 5}" fill="url(#gDoor)"/>` +
      `<rect x="${dx + 10}" y="${B0 - dH + 12}" width="${dw - 20}" height="${dH * 0.36}" rx="2" fill="none" stroke="#8a552c" stroke-width="1.6" opacity=".7"/>` +
      `<rect x="${dx + 10}" y="${B0 - dH * 0.56}" width="${dw - 20}" height="${dH * 0.48}" rx="2" fill="none" stroke="#8a552c" stroke-width="1.6" opacity=".7"/>` +
      `<circle cx="${dx + dw - 11}" cy="${B0 - dH * 0.5}" r="3.2" fill="url(#gKnob)"/>`
    );
  }

  if (ref.id === 'trave') {
    const gT = h(2.44);
    const gx1 = cx - 44;
    const gx2 = cx + 34;
    const gb = 24;
    const gu = 12;
    return (
      `<polygon points="${gx2},${gT} ${gx2 + gb},${gT - gu} ${gx2 + gb},${B0 - gu} ${gx2},${B0}" fill="url(#net)" opacity=".9"/>` +
      `<polygon points="${gx1},${gT} ${gx1 + gb},${gT - gu} ${gx2 + gb},${gT - gu} ${gx2},${gT}" fill="url(#net)" opacity=".9"/>` +
      `<path d="M${gx1 + gb} ${B0 - gu} V${gT - gu} H${gx2 + gb} V${B0 - gu}" stroke="#9aa3ad" stroke-width="2.5" fill="none"/>` +
      `<rect x="${gx1 - 3}" y="${gT - 3}" width="6" height="${B0 - gT + 3}" rx="3" fill="url(#gPost)"/>` +
      `<rect x="${gx2 - 3}" y="${gT - 3}" width="6" height="${B0 - gT + 3}" rx="3" fill="url(#gPost)"/>` +
      `<rect x="${gx1 - 3}" y="${gT - 3}" width="${gx2 - gx1 + 6}" height="6" rx="3" fill="url(#gBar)"/>`
    );
  }

  if (ref.id === 'cesta') {
    const hR = h(3.05);
    const bT = h(3.95);
    const bB = h(2.9);
    const px = cx + 27;
    const boardX = cx - 27;
    const hoopCx = boardX + 19;
    return (
      `<rect x="${px - 8}" y="${B0 - 8}" width="22" height="8" rx="2" fill="#3b4350"/>` +
      `<rect x="${px}" y="${h(3.7)}" width="7" height="${B0 - h(3.7) - 6}" rx="3" fill="url(#gPole)"/>` +
      `<path d="M${px + 2} ${h(3.62)} L${boardX + 40} ${h(3.42)}" stroke="#5b6472" stroke-width="5" stroke-linecap="round"/>` +
      box(boardX, bB, 40, bB - bT, 6, 'url(#gBoard)', '#b9c0c9', '#ffffff') +
      `<rect x="${boardX + 10}" y="${hR - 24}" width="20" height="16" fill="none" stroke="#e8382b" stroke-width="2"/>` +
      `<rect x="${boardX}" y="${bT}" width="40" height="${bB - bT}" fill="none" stroke="#e8382b" stroke-width="2"/>` +
      `<path d="M${hoopCx - 12} ${hR + 2} L${hoopCx - 8} ${hR + 22} M${hoopCx - 6} ${hR + 3} L${hoopCx - 4} ${hR + 22} M${hoopCx} ${hR + 3} L${hoopCx} ${hR + 22} M${hoopCx + 6} ${hR + 3} L${hoopCx + 4} ${hR + 22} M${hoopCx + 12} ${hR + 2} L${hoopCx + 8} ${hR + 22} M${hoopCx - 9} ${hR + 12} H${hoopCx + 9}" stroke="#fff" stroke-width="1.2" opacity=".8"/>` +
      `<ellipse cx="${hoopCx}" cy="${hR}" rx="14" ry="4.5" fill="none" stroke="#ff6a1a" stroke-width="3.2"/>`
    );
  }

  if (ref.id === 'onibus') {
    const bh = 3.2 * k;
    const w = 64;
    const x = cx - w / 2 - 4;
    return (
      box(x, B0 - 6, w, Math.max(24, bh - 6), 12, '#FFE800', '#c7b200', '#fff799', 'rx="4"') +
      `<rect x="${x + 6}" y="${B0 - bh + 8}" width="${w - 12}" height="${Math.max(8, bh * 0.34)}" rx="3" fill="#1A1A2E" opacity=".85"/>` +
      `<circle cx="${x + 14}" cy="${B0 - 5}" r="6" fill="#1A1A2E"/><circle cx="${x + w - 14}" cy="${B0 - 5}" r="6" fill="#1A1A2E"/>`
    );
  }

  if (ref.id === 'girafa') {
    const gh = 5.5 * k;
    const topY = B0 - gh;
    return (
      `<rect x="${cx - 12}" y="${B0 - gh * 0.45}" width="24" height="${gh * 0.45 - 2}" rx="6" fill="#f7b731"/>` +
      `<rect x="${cx - 4}" y="${topY + 12}" width="9" height="${gh * 0.55}" rx="4" fill="#f7b731"/>` +
      `<ellipse cx="${cx + 2}" cy="${topY + 8}" rx="10" ry="6" fill="#f7b731"/>` +
      `<circle cx="${cx - 1}" cy="${topY + 26}" r="2.5" fill="#8a552c"/><circle cx="${cx + 1}" cy="${topY + 42}" r="2.5" fill="#8a552c"/>`
    );
  }

  // poste (9.0 m)
  const ph = 9.0 * k;
  const topY = B0 - ph;
  return (
    `<rect x="${cx - 3}" y="${topY}" width="6" height="${ph}" rx="3" fill="#9ca3af"/>` +
    `<path d="M${cx} ${topY + 6} Q${cx + 14} ${topY} ${cx + 22} ${topY + 6}" stroke="#9ca3af" stroke-width="4" fill="none"/>` +
    `<ellipse cx="${cx + 22}" cy="${topY + 8}" rx="6" ry="3.5" fill="#FFE800"/>`
  );
}

function renderTowerSvg(alturaM, refs) {
  const m2 = (v) => `${v.toFixed(2).replace('.', ',')} m`;
  const B0 = 262;
  const maxRefH = Math.max(...refs.map((r) => r.altura), alturaM, 0.8);
  const maxScaleH = Math.max(4.0, maxRefH * 1.3);
  const k = refs.some((r) => r.id === 'cesta') && alturaM <= 3.5 && alturaM >= 0.72
    ? 226 / 4.0
    : 226 / maxScaleH;
  const h = (v) => B0 - v * k;

  const text = (x, y, label, color, size = 17, weight = 700) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-family="DM Sans,sans-serif" font-weight="${weight}" fill="${color}">${label}</text>`;

  const lab = (x, name, val, color) =>
    text(x, B0 + 24, name, color) + text(x, B0 + 43, val, 'rgba(255,255,255,.72)', 15, 500);

  const box = (x, yb, w, hh, d, f, sd, tp, extra = '') =>
    `<polygon points="${x + w},${yb - hh} ${x + w + d},${yb - hh - d * 0.5} ${x + w + d},${yb - d * 0.5} ${x + w},${yb}" fill="${sd}"/>` +
    `<polygon points="${x},${yb - hh} ${x + d},${yb - hh - d * 0.5} ${x + w + d},${yb - hh - d * 0.5} ${x + w},${yb - hh}" fill="${tp}"/>` +
    `<rect x="${x}" y="${yb - hh}" width="${w}" height="${hh}" fill="${f}" ${extra}/>`;

  const shd = (cx, rx) => `<ellipse cx="${cx}" cy="${B0 + 1}" rx="${rx}" ry="6" fill="url(#shd)"/>`;

  const itens = [
    ...refs.map((r) => ({ tipo: 'ref', ref: r, altura: r.altura })),
    { tipo: 'voce', altura: alturaM },
  ].sort((a, b) => a.altura - b.altura);

  const totalSlots = itens.length;
  const xStart = totalSlots === 5 ? 44 : 58;
  const xEnd = totalSlots === 5 ? 345 : 342;
  const slotX = (i) =>
    totalSlots === 1 ? 200 : Math.round(xStart + ((xEnd - xStart) * i) / (totalSlots - 1));

  const useExactReferenceCoords =
    totalSlots === 5 &&
    refs.map((r) => r.id).join(',') === 'geladeira,porta,trave,cesta' &&
    Math.abs(alturaM - 2.11) < 0.05;

  const coords = useExactReferenceCoords
    ? [44, 112, 176, 258, 345]
    : itens.map((_, i) => slotX(i));

  const palette = [
    ['#FF48B0', '#b82a7b', '#ff9bd3'],
    ['#0078BF', '#00507f', '#58b4ea'],
    ['#FFE800', '#bfae00', '#fff590'],
    ['#F6F2E9', '#c8c0ae', '#ffffff'],
    ['#7cc4ff', '#4a8fc4', '#c2e4ff'],
    ['#1A1A2E', '#0c0c18', '#3a3a58'],
  ];

  const voceIdx = itens.findIndex((it) => it.tipo === 'voce');
  const voceCx = coords[voceIdx];
  const yT = Math.min(B0 - 6, h(alturaM));

  let stack = '';
  let y = B0;
  let idx = 0;
  while (y > yT + 0.5) {
    const hh = Math.min(6.2, y - yT);
    const w = 40 + ((idx * 7) % 11);
    const c = palette[(idx * 5) % 6];
    const x = voceCx - w / 2 - 6 + (((idx * 3) % 5) - 2);
    stack +=
      box(x, y, w, hh - 0.4, 12, c[0], c[1], c[2]) +
      `<rect x="${x + 1}" y="${y - 1.6}" width="${w - 2}" height="1" fill="#fff" opacity=".45"/>`;
    y -= hh;
    idx += 1;
  }

  const shadows = itens
    .map((it, i) => shd(coords[i], it.ref?.id === 'trave' ? 56 : 34))
    .join('');

  const shapes = itens
    .map((it, i) => {
      if (it.tipo === 'voce') return stack;
      return renderRefSvg(it.ref, coords[i], B0, k, box);
    })
    .join('');

  const labels = itens
    .map((it, i) => {
      if (it.tipo === 'voce') {
        return lab(coords[i] + 2, 'você', formatarAlturaPilha(alturaM), '#FF48B0');
      }
      const refVal = it.ref.altura < 1 ? formatarAlturaPilha(it.ref.altura) : m2(it.ref.altura);
      return lab(coords[i], it.ref.nome, refVal, it.ref.color);
    })
    .join('');

  return `
    <defs>
      <radialGradient id="shd"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="gFr" x1="0" x2="1"><stop offset="0" stop-color="#f7f9fb"/><stop offset=".7" stop-color="#dfe5ea"/><stop offset="1" stop-color="#c6cfd7"/></linearGradient>
      <linearGradient id="gDoor" x1="0" x2="1"><stop offset="0" stop-color="#d9a06a"/><stop offset=".6" stop-color="#c4844c"/><stop offset="1" stop-color="#a96a37"/></linearGradient>
      <radialGradient id="gKnob" cx=".35" cy=".35"><stop offset="0" stop-color="#fff6c2"/><stop offset=".5" stop-color="#e3b23c"/><stop offset="1" stop-color="#8a6413"/></radialGradient>
      <linearGradient id="gPost" x1="0" x2="1"><stop offset="0" stop-color="#c9cfd6"/><stop offset=".35" stop-color="#ffffff"/><stop offset="1" stop-color="#9aa3ad"/></linearGradient>
      <linearGradient id="gBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#aeb5be"/></linearGradient>
      <linearGradient id="gPole" x1="0" x2="1"><stop offset="0" stop-color="#4b5563"/><stop offset=".4" stop-color="#9ca3af"/><stop offset="1" stop-color="#374151"/></linearGradient>
      <linearGradient id="gBoard" x1="0" x2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe3e8"/></linearGradient>
      <pattern id="net" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="rgba(255,255,255,.06)"/><path d="M0 0 H6 M0 0 V6" stroke="rgba(255,255,255,.55)" stroke-width=".8"/></pattern>
      <linearGradient id="gFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE800" stop-opacity=".35"/><stop offset="1" stop-color="#FFE800" stop-opacity="0"/></linearGradient>
    </defs>
    <polygon points="0,${B0} 400,${B0} 400,${B0 + 10} 0,${B0 + 10}" fill="url(#gFloor)"/>
    ${shadows}
    ${shapes}
    <path d="M${voceCx - 28} ${yT - 1.5} H${voceCx + 30}" stroke="#FF48B0" stroke-width="2" stroke-dasharray="4 3"/>
    <rect x="0" y="${B0}" width="400" height="2.5" rx="1" fill="#FFE800"/>
    ${labels}
  `;
}

function montarTextoLinhaDoTempo(m) {
  const ativos = m.porMes.filter((mes) => mes.livros.length > 0);
  if (ativos.length === 0) {
    return 'Cada leitura registrada no seu ritmo ao longo do ano.';
  }
  const primeiro = MESES_COMPLETOS[ativos[0].index];
  const ultimo = MESES_COMPLETOS[ativos[ativos.length - 1].index];
  const pico = [...ativos].sort((a, b) => b.livros.length - a.livros.length)[0];

  if (ativos.length === 1) {
    return `Suas leituras se concentraram em ${primeiro}, com ${pico.livros.length} ${plural(pico.livros.length, 'obra concluída', 'obras concluídas')}.`;
  }

  const todosEmpatados = ativos.every((mes) => mes.livros.length === ativos[0].livros.length);
  if (todosEmpatados) {
    if (ativos[0].livros.length === 1) {
      return `De ${primeiro} a ${ultimo}, uma leitura por mês, constante o ano todo.`;
    }
    return `De ${primeiro} a ${ultimo}, ${ativos[0].livros.length} leituras por mês, constante o ano todo.`;
  }

  return `De ${primeiro} a ${ultimo}, com destaque para ${MESES_COMPLETOS[pico.index]} (${pico.livros.length} ${plural(pico.livros.length, 'obra', 'obras')}).`;
}

function perfilProvisorio(m) {
  const genero = m.generoDoAno?.nome || 'Histórias';
  const count = m.generoDoAno?.obras || m.obras;
  return {
    nome: `${genero} na Veia`,
    texto: `${m.obras} ${plural(m.obras, 'obra concluída', 'obras concluídas')} e ${fmt(m.total)} ${plural(m.total, 'página virada', 'páginas viradas')} ao longo de ${m.ano}.`,
    valor: String(count),
    selo: m.generoDoAno
      ? `de ${m.obras} ${plural(m.obras, 'obra', 'obras')} em ${genero.toLowerCase()}`
      : `${plural(m.obras, 'obra concluída', 'obras concluídas')} em ${m.ano}`,
    traco: null,
    livrosOrbita: m.generoDoAno?.livros?.length ? m.generoDoAno.livros : m.concluidos,
  };
}

export function renderRecommendationCardInnerHtml(recomendacoes) {
  if (!recomendacoes?.destaque) return '';
  const d = recomendacoes.destaque;
  const alts = Array.isArray(recomendacoes.alternativas) ? recomendacoes.alternativas : [];
  const mostrarBlurb = d.motivoCatalogo && d.motivoCatalogo !== d.motivoExibido;

  return `
    <p class="small">Baseado no seu perfil</p>
    <h2 class="d">Sua próxima leitura</h2>
    <div class="rec-main">
      <div class="rec-cover-wrap">
        <div class="cv fake rec-cover-fb"><span>${esc(d.titulo)}</span><i></i><span style="font-weight:600;font-size:.85em">${esc(d.autor || '')}</span></div>
        ${d.capaUrl ? `<img class="cv rec-cover-img" src="${esc(d.capaUrl)}" alt="${esc(d.titulo)}" data-fallback-amazon="${esc(d.capaFallbackAmazon || '')}" data-isbn10="${esc(d.isbn10 || '')}">` : ''}
      </div>
      <div class="rec-info">
        <div class="rec-badges">
          ${d.joia ? `<span class="rec-joia">Joia escondida</span>` : ''}
          ${d.genero ? `<span class="rec-reason">${esc(d.genero)}</span>` : ''}
        </div>
        <h3 class="rec-title">${esc(d.titulo)}</h3>
        <div class="rec-author">${esc(d.autor || '')}</div>
        <p class="rec-blurb">${esc(d.motivoExibido || d.motivoCatalogo || '')}</p>
        ${mostrarBlurb ? `<p class="rec-blurb" style="opacity:.78">${esc(d.motivoCatalogo)}</p>` : ''}
      </div>
    </div>
    <div class="rec-actions">
      <a class="rec-cta" href="${esc(d.linkAmazon)}" target="_blank" rel="sponsored noopener">Ver na Amazon →</a>
      <p class="rec-disclosure">Link de afiliado: posso ganhar uma comissão sem custo extra para você.</p>
      <div class="rec-export-url">paginasviradas.com.br</div>
    </div>
    ${
      alts.length > 0
        ? `
      <div class="rec-alts-wrap">
        <div class="rec-alts-label">Outras 2 ideias para você</div>
        <div class="rec-alts">
          ${alts
            .map(
              (alt) => `
            <a class="rec-alt" href="${esc(alt.linkAmazon)}" target="_blank" rel="sponsored noopener">
              <div class="rec-alt-main">
                <strong>${esc(alt.titulo)}</strong>
                <span>${esc(alt.autor || '')}${alt.motivoExibido ? ` · ${esc(alt.motivoExibido)}` : ''}</span>
              </div>
              <div class="rec-alt-badges">
                ${alt.joia ? `<span class="rec-joia">Joia</span>` : ''}
                <span class="rec-alt-cta">Amazon →</span>
              </div>
            </a>
          `
            )
            .join('')}
        </div>
      </div>
    `
        : ''
    }
  `;
}

export function buildCardsData(m, options = {}) {
  const { fraseDoAno = null, perfil = null, recomendacoes = null } = options;
  const books = m.concluidos || [];
  const cards = [];

  // 1. Capa (sempre)
  const poolCapa = books.filter((b) => b.capa);
  const fonteCapa = poolCapa.length > 0 ? poolCapa : books;
  const preencherLinha = (offset) => {
    if (fonteCapa.length === 0) return '<div class="row"></div>';
    const rotated = [...fonteCapa.slice(offset % fonteCapa.length), ...fonteCapa.slice(0, offset % fonteCapa.length)];
    let seq = [...rotated];
    while (seq.length < 10) {
      seq = [...seq, ...rotated];
    }
    const items = seq.map((b) => renderCover(b)).join('');
    return `<div class="row">${items}${items}</div>`;
  };

  cards.push({
    id: 'cover',
    html: `
      <section class="s cover">
        <div class="wall">${[0, 3, 6, 3, 0].map(preencherLinha).join('')}</div>
        <div class="stamp">
          <i class="ribbon" style="--rb:var(--pink);top:auto;bottom:-70px;right:34px;height:96px"></i>
          <div class="d">Páginas<br>Viradas</div>
          <span class="sub">livros lidos em ${m.ano}</span>
        </div>
      </section>
    `,
  });

  // 2. Páginas Viradas (sempre)
  const mostraLinhaManga = m.pctManga >= 0.2;
  cards.push({
    id: 'pages',
    html: `
      <section class="s pages paper">
        <i class="ribbon" style="--rb:var(--blue);right:auto;left:44px"></i>
        <div class="vstrip"><div class="vnum count" data-to="${Math.max(0, m.total)}">0</div></div>
        <div class="pcol">
          <div><h2 class="d pv">Páginas Viradas</h2><p class="mono">em ${m.ano}</p></div>
          <div class="st"><b class="pk">${fmt(m.porDia)}</b><span class="mono">${plural(m.porDia, 'página', 'páginas')} por dia, em média</span></div>
          <div class="st"><b>${m.obras}</b><span class="mono">${plural(m.obras, 'obra concluída', 'obras concluídas')}</span></div>
          ${
            mostraLinhaManga
              ? `<div class="st"><b>${m.pctMangaInt}%</b><span class="mono">vieram de mangá</span><i class="mbar" style="background:linear-gradient(90deg,var(--pink) 0 ${m.pctMangaInt}%,var(--blue) ${m.pctMangaInt}%)"></i></div>`
              : `<div class="st"><b>${fmt(m.mediaPaginas)}</b><span class="mono">${plural(m.mediaPaginas, 'página', 'páginas')} por obra, em média</span></div>`
          }
          <span class="mnote">e se empilhasse? →</span>
        </div>
      </section>
    `,
  });

  // 3. Pilha / Torre (sempre, tom 100% positivo sem "falta/faltou")
  const alturaRealM = m.alturaExataM ?? m.alturaM;
  const refs = selecionarReferenciasPilha(alturaRealM);
  const refsAbaixo = refs.filter((r) => alturaRealM >= r.altura);
  const maiorSuperada = refsAbaixo[refsAbaixo.length - 1] || null;
  const diferencaZero = (a, b) => Math.round(Math.abs(a - b) * 1000) === 0;
  const anotacaoPilha = maiorSuperada
    ? diferencaZero(alturaRealM, maiorSuperada.altura)
      ? `da mesma altura que ${maiorSuperada.art}!`
      : `${formatarDiferencaPilha(alturaRealM - maiorSuperada.altura)} mais alta que ${maiorSuperada.art}!`
    : `${fmt(m.folhas)} ${plural(m.folhas, 'folha empilhada', 'folhas empilhadas')}!`;

  const blocosPilha = [
    ...refs.slice(0, 3).map((r) => {
      if (alturaRealM >= r.altura) {
        if (diferencaZero(alturaRealM, r.altura)) {
          return ['=', `mesma altura que ${r.art}`];
        }
        return [`+${formatarDiferencaPilha(alturaRealM - r.altura)}`, `que ${r.prep}`];
      }
      const pct = m.total === 0 ? 0 : Math.max(1, Math.round((alturaRealM / r.altura) * 100));
      return [`${pct}%`, `da altura de ${r.art}`];
    }),
    [fmt(m.folhas), plural(m.folhas, 'folha de papel', 'folhas de papel')],
  ];

  cards.push({
    id: 'torre',
    html: `
      <section class="s torre">
        <i class="ribbon" style="--rb:var(--yel)"></i>
        <p class="small">e se empilhasse?</p>
        <h2 class="d">Suas ${fmt(m.total)} ${plural(m.total, 'página', 'páginas')}, uma em cima da outra, dariam</h2>
        <div class="tw-hero">
          <b class="d hero">${formatarAlturaPilha(alturaRealM)}</b>
          <span class="hand">${esc(anotacaoPilha)}</span>
        </div>
        <div class="tw-fig">
          <svg viewBox="0 0 400 310" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Comparação de alturas das páginas empilhadas">
            ${renderTowerSvg(alturaRealM, refs)}
          </svg>
        </div>
        <div class="tw-list">
          ${blocosPilha.map(([b, s]) => `<div><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}
        </div>
        <p class="tw-note">Aprox.: folha de 0,1 mm, 2 páginas por folha.</p>
      </section>
    `,
  });

  // 4. Comparado ao ano anterior (só se houver >= 1 obra no ano anterior)
  if (m.vsAnoAnterior) {
    const { anoAnterior, obrasAnoAnterior, paginasAnoAnterior, razao } = m.vsAnoAnterior;
    const ratioStr = razao.toFixed(1).replace('.', ',');
    const spinesHtml = (arr) =>
      arr.map((c, i) => `<i style="height:${c[1]}%;--c:${c[0]};transition-delay:${i * 45}ms"></i>`).join('');
    const oldSpines = Array.from({ length: obrasAnoAnterior }, (_, i) => ['#1A1A2E40', 70 + (i % 3) * 10]);
    const newSpines = books.map((b, i) => [GENRE_COLORS[b.genero] || '#FF48B0', 62 + ((i * 37) % 5) * 9]);

    const cresceu = m.obras >= obrasAnoAnterior;
    const tituloVs = cresceu
      ? razao >= 1.5
        ? `Comparado a ${anoAnterior}, outro patamar.`
        : `Um passo além de ${anoAnterior}.`
      : 'Um ano mais tranquilo.';
    const diasPorObra = m.obras > 0 ? Math.max(1, Math.round(m.diasDecorridos / m.obras)) : m.diasDecorridos;
    const textoVs = cresceu
      ? `Em ${anoAnterior} foram ${obrasAnoAnterior} ${plural(obrasAnoAnterior, 'obra concluída', 'obras concluídas')} e ${fmt(paginasAnoAnterior)} ${plural(paginasAnoAnterior, 'página', 'páginas')}. Em ${m.ano}, ${m.obras} ${plural(m.obras, 'obra', 'obras')}: ${ratioStr} vezes mais, em média uma a cada ${diasPorObra} ${plural(diasPorObra, 'dia', 'dias')}.`
      : `Em ${anoAnterior} foram ${obrasAnoAnterior} ${plural(obrasAnoAnterior, 'obra concluída', 'obras concluídas')}. Em ${m.ano}, você aproveitou ${m.obras} ${plural(m.obras, 'história', 'histórias')} no seu ritmo, somando ${fmt(m.total)} ${plural(m.total, 'página', 'páginas')}.`;

    cards.push({
      id: 'vs',
      html: `
        <section class="s vs inkc">
          <h2 class="d">${esc(tituloVs)}</h2>
          <p>${esc(textoVs)}</p>
          <div class="xbig">
            <span class="d">${cresceu ? `${ratioStr}×` : m.obras}</span>
            <span class="hand xnote">${cresceu ? `mais obras que em ${anoAnterior}` : `${plural(m.obras, 'obra lida', 'obras lidas')} em ${m.ano}`}</span>
          </div>
          <div class="shelf2">
            <div class="sh"><label>${anoAnterior} <b>${obrasAnoAnterior}</b></label><div class="sp">${spinesHtml(oldSpines)}</div></div>
            <div class="sh"><label>${m.ano} <b>${m.obras}</b></label><div class="sp">${spinesHtml(newSpines)}</div></div>
          </div>
        </section>
      `,
    });
  }

  // 5. Linha do tempo (sempre)
  const tituloTl = `${m.mesesComLeitura} ${plural(m.mesesComLeitura, 'mês', 'meses')} com leitura.`;
  const mesesAtivos = m.porMes.filter((mes) => mes.livros.length > 0);

  const calHtml = mesesAtivos
    .map(
      (mes, i) =>
        `<div class="mo"><small>${mes.nome}</small><div class="st">${mes.livros
          .slice(0, 3)
          .map((b, j) =>
            renderCover(
              b,
              `top:${j * 18}%;left:${j * 18}%;transform:rotate(${j ? 6 : -4}deg);animation-delay:${i * 60 + j * 90}ms`
            )
          )
          .join('')}</div></div>`
    )
    .join('');

  cards.push({
    id: 'tl',
    html: `
      <section class="s tl paper light-ui">
        <i class="ribbon" style="--rb:var(--pink)"></i>
        <h2 class="d">${esc(tituloTl)}</h2>
        <p>${esc(montarTextoLinhaDoTempo(m))}</p>
        <div class="cal" data-months="${mesesAtivos.length}">${calHtml}</div>
      </section>
    `,
  });

  // 6. Autor do ano (só se >= 2 obras)
  if (m.autorDoAno && m.autorDoAno.obras >= 2) {
    const a = m.autorDoAno;
    const pctAutor = a.pctPaginas ?? (m.total > 0 ? Math.round((a.paginas / m.total) * 100) : 0);
    const fanBooks = a.livros.slice(0, 7);
    const fanHtml = fanBooks
      .map((b, i) => {
        const angle = (i - (fanBooks.length - 1) / 2) * 13;
        return renderCover(
          b,
          `transform:rotate(${angle}deg) translateY(${Math.abs(angle) * 0.6}px);z-index:${i}`
        );
      })
      .join('');
    const sagaHtml = a.livros
      .slice(0, 6)
      .map((b) => {
        const d = parseDate(b.data);
        const dtLabel = d ? `${d.getDate()} ${MESES[d.getMonth()]}` : '';
        return `<div><time>${dtLabel}</time><b>${esc(b.titulo)}</b><span>${renderStars(b.nota)}</span></div>`;
      })
      .join('');

    cards.push({
      id: 'author',
      html: `
        <section class="s author paper light-ui">
          <i class="ribbon" style="--rb:var(--yel)"></i>
          <p class="small">Autor do ano</p>
          <h2 class="d" style="font-size:clamp(32px,9.6vw,44px)">${esc(a.nome)}</h2>
          <p>${a.obras} ${plural(a.obras, 'obra', 'obras')} e ${fmt(a.paginas)} ${plural(a.paginas, 'página', 'páginas')}${pctAutor > 0 ? `: ${pctAutor}% das páginas lidas no ano` : ''}.</p>
          <div class="fan">${fanHtml}</div>
          <div class="saga">${sagaHtml}</div>
        </section>
      `,
    });
  }

  // 7. Gênero do ano (só se houver gênero preenchido)
  if (m.generoDoAno) {
    const g = m.generoDoAno;
    const gfanBooks = g.livros.slice(0, 8);
    const gfanHtml = gfanBooks
      .map((b, i) => {
        const angle = (i - (gfanBooks.length - 1) / 2) * 4;
        return renderCover(
          b,
          `--a:${angle}deg;--y:${Math.abs(angle) * 1.2}px;--d:${i * 70}ms;z-index:${i}`
        );
      })
      .join('');
    const topGeneros = m.generos.slice(0, 7);
    const glHtml = topGeneros
      .map(
        (item, i) =>
          `<div class="gr"><span>${esc(item.nome)}</span><div class="t"><i class="grow" style="width:${(item.obras / topGeneros[0].obras) * 100}%;transition-delay:${i * 80}ms"></i></div><b>${item.obras}</b></div>`
      )
      .join('');

    const pctGen = Math.round(g.fracao * 100);
    const resumoGenero =
      m.obras === 1
        ? `${g.obras} ${plural(g.obras, 'obra', 'obras')} (${pctGen}% do ano) e ${fmt(g.paginas)} ${plural(g.paginas, 'página', 'páginas')} nesse universo.`
        : `${g.obras} das ${m.obras} obras (${pctGen}% do ano) e ${fmt(g.paginas)} ${plural(g.paginas, 'página', 'páginas')} nesse universo.`;
    cards.push({
      id: 'genre',
      html: `
        <section class="s genre paper">
          <i class="ribbon" style="--rb:var(--blue)"></i>
          <p class="small">Gênero do ano</p>
          <h2 class="d hero">${esc(g.nome)}</h2>
          <p>${resumoGenero}</p>
          <div class="gfan">${gfanHtml}</div>
          <div class="gl">${glHtml}</div>
        </section>
      `,
    });
  }

  // 8. Mangás (só se pctManga >= 20%)
  if (m.pctManga >= 0.2 && m.listaMangas.length > 0) {
    const topMangas = [...m.listaMangas].sort((a, b) => (b.paginas || 0) - (a.paginas || 0)).slice(0, 3);
    const maxSeriesPages = Math.max(
      ...topMangas.map((x) => x.paginas || 0),
      m.paginasLivros || 0,
      1
    );
    const mangaBarsHtml =
      topMangas
        .map(
          (item) =>
            `<div>${renderCover(item)}<div class="bar" style="height:${Math.max(14, Math.round(((item.paginas || 0) / maxSeriesPages) * 200))}px"></div><b>${fmt(item.paginas || 0)}</b><small>${esc(item.titulo)}</small></div>`
        )
        .join('') +
      (m.livros > 0
        ? `<div><div class="bkStack">${m.listaLivros.slice(0, 16).map((b) => renderCover(b)).join('')}</div><div class="bar bk" style="height:${Math.max(8, Math.round((m.paginasLivros / maxSeriesPages) * 200))}px"></div><b>${fmt(m.paginasLivros)}</b><small>${m.livros} ${plural(m.livros, 'livro', 'livros juntos')}</small></div>`
        : '');

    cards.push({
      id: 'manga',
      html: `
        <section class="s manga">
          <h2 class="d">Os mangás carregaram o placar.</h2>
          <p>${m.mangas} ${plural(m.mangas, 'série', 'séries')}, ${fmt(m.paginasMangas)} ${plural(m.paginasMangas, 'página', 'páginas')}: ${m.pctMangaInt}% de tudo que você leu.</p>
          <div class="mg">${mangaBarsHtml}</div>
        </section>
      `,
    });
  }

  // 9. Top 5 (precisa de >= 3 obras com nota)
  if (m.top5.length >= 3) {
    const rankHtml = m.top5
      .map(
        (b, i) =>
          `<div class="rise" style="transition-delay:${i * 90}ms"><span class="n">${i + 1}</span>${renderCover(b)}<span><b>${esc(b.titulo)}</b><small>${esc(b.autor)}${b.paginas ? ` · ${fmt(b.paginas)} p.` : ''}</small></span><span>${renderStars(b.nota)}</span></div>`
      )
      .join('');

    cards.push({
      id: 'top',
      html: `
        <section class="s top paper">
          <i class="ribbon" style="--rb:var(--blue)"></i>
          <h2 class="d">Seu top ${m.top5.length} do ano</h2>
          <div class="rank">${rankHtml}</div>
        </section>
      `,
    });
  }

  // 10. Trechos marcados (só se trechos > 0)
  if (m.trechos > 0) {
    const lista = m.trechosPorLivro;
    const lider = lista[0];
    const quotesListHtml = lista
      .slice(0, 6)
      .map(
        (b, i) =>
          `<div class="qr">${renderCover(b)}<span>${esc(b.titulo)}<div class="t"><i class="grow" style="width:${(b.trechos / lider.trechos) * 100}%;transition-delay:${i * 80}ms"></i></div></span><b>${b.trechos}</b></div>`
      )
      .join('');

    const textoTrechos =
      m.livrosComTrechos === 1
        ? `${plural(m.trechos, 'trecho marcado', 'trechos marcados')}, todos em ${esc(lider.titulo)}.`
        : `${plural(m.trechos, 'trecho que você marcou', 'trechos que você marcou')} nas páginas dos livros, em ${m.livrosComTrechos} ${plural(m.livrosComTrechos, 'obra', 'obras diferentes')}. ${esc(lider.titulo)} lidera com ${lider.trechos}.`;

    cards.push({
      id: 'marks',
      html: `
        <section class="s marks paper">
          <i class="ribbon" style="--rb:var(--yel)"></i>
          <p class="small">Trechos marcados</p>
          <div class="d num count" data-to="${Math.max(0, m.trechos)}">0</div>
          <p>${textoTrechos}</p>
          <div class="ql">${quotesListHtml}</div>
        </section>
      `,
    });
  }

  // 11. Frase do ano (opcional)
  if (fraseDoAno && String(fraseDoAno.texto || '').trim()) {
    const autorFrase = String(fraseDoAno.autor || '').trim();
    const livroFrase = String(fraseDoAno.livro || '').trim();
    cards.push({
      id: 'quote',
      html: `
        <section class="s quote">
          <i class="ribbon" style="--rb:var(--yel)"></i>
          <p class="small">A frase do ano</p>
          <h2 class="d">Essa ficou marcada.</h2>
          <div class="pagewrap">
            <span class="bigq" aria-hidden="true">“</span>
            <div class="pagecard">
              <span class="runhead"><span>${esc(autorFrase)}</span><span>${esc(livroFrase)}</span></span>
              <mark>${esc(fraseDoAno.texto.trim())}</mark>
            </div>
            <span class="hand pnote">guardada em ${m.ano}</span>
          </div>
          <p>Uma frase que marcou a sua leitura do ano, para levar com você.</p>
        </section>
      `,
    });
  }

  // 12. Mês de ouro (só se mesDeOuro existir)
  if (m.mesDeOuro) {
    const { mesNome, livros: favs, dias, totalNotas5NoAno } = m.mesDeOuro;
    const mesCap = mesNome.charAt(0).toUpperCase() + mesNome.slice(1);
    const datasFav = favs.map((b) => parseDate(b.data)).filter(Boolean);
    const primeiroMes = datasFav.length ? MESES_COMPLETOS[datasFav[0].getMonth()] : mesNome;
    const ultimoMes = datasFav.length ? MESES_COMPLETOS[datasFav[datasFav.length - 1].getMonth()] : mesNome;
    const cruzouMeses = primeiroMes !== ultimoMes;
    const subtituloOuro = cruzouMeses ? 'Fase de ouro' : `${mesCap} de ouro`;
    const periodoTexto = cruzouMeses ? `entre ${primeiroMes} e ${ultimoMes}` : `em ${mesNome}`;
    const tituloOuro =
      favs.length === 2
        ? totalNotas5NoAno === 2
          ? `As duas únicas notas 5 vieram em ${dias} ${plural(dias, 'dia', 'dias')}.`
          : `Duas notas 5 em ${dias} ${plural(dias, 'dia', 'dias')}.`
        : `${favs.length} notas 5 em ${dias} ${plural(dias, 'dia', 'dias')}.`;

    const pairBooks = favs.slice(0, 2);
    cards.push({
      id: 'oct',
      html: `
        <section class="s oct">
          <p class="small">${esc(subtituloOuro)}</p>
          <h2 class="d">${esc(tituloOuro)}</h2>
          <p>${favs.length} ${plural(favs.length, 'leitura inesquecível concentrada', 'leituras inesquecíveis concentradas')} ${esc(periodoTexto)}, todas com nota máxima.</p>
          <div class="pair">
            ${pairBooks
              .map(
                (b) =>
                  `<figure>${renderCover(b)}<figcaption><span class="stars">${renderStars(5)}</span>${esc(b.titulo)}<br>${esc(formatDateLong(b.data))}</figcaption></figure>`
              )
              .join('')}
          </div>
        </section>
      `,
    });
  }

  // 13. Perfil de leitor (sempre)
  const p = perfil || perfilProvisorio(m);
  const tema = p.tema || {};
  const orbPool = (p.livrosOrbita && p.livrosOrbita.length ? p.livrosOrbita : books).slice(0, 14);
  const orbitHtml = orbPool
    .map((b, i) => {
      const deg = (i / Math.max(1, orbPool.length)) * 360;
      return `<div class="orbit-slot" style="transform:rotate(${deg}deg) translateY(calc(-1 * var(--orb-r, min(36vw, 142px)))) rotate(${-deg}deg)"><div class="orbit-item">${renderCover(b)}</div></div>`;
    })
    .join('');

  const typeStyle = [
    tema.bg ? `--bg:${tema.bg}` : '',
    tema.ink ? `--ink:${tema.ink}` : '',
    tema.tex ? `--tex:${tema.tex}` : '',
    tema.texSize ? `--tex-size:${tema.texSize}` : '',
    tema.texOp !== undefined ? `--tex-op:${tema.texOp}` : '',
    tema.accent ? `--accent:${tema.accent}` : '',
    tema.numC ? `--num-c:${tema.numC}` : '',
    tema.numS ? `--num-s:${tema.numS}` : '',
    tema.traitBg ? `--trait-bg:${tema.traitBg}` : '',
    tema.traitFg ? `--trait-fg:${tema.traitFg}` : '',
    tema.ring1 ? `--ring1:${tema.ring1}` : '',
    tema.ring2 ? `--ring2:${tema.ring2}` : '',
  ]
    .filter(Boolean)
    .join(';');

  cards.push({
    id: 'type',
    html: `
      <section class="s type paper light-ui" style="${typeStyle}">
        <div class="type-tex" aria-hidden="true"></div>
        <p class="small">Seu perfil de leitor</p>
        <h2 class="d">${esc(p.nome)}</h2>
        <p>${esc(p.texto)}</p>
        <div class="badge">
          <div class="orbit">${orbitHtml}</div>
          <div>
            <b>${esc(p.valor)}</b>
            <small>${esc(p.selo)}</small>
          </div>
        </div>
        ${
          p.traco
            ? `<div class="trait-box">
                <div class="trait-pill">+ traço: ${esc(p.traco.nome)}</div>
                ${p.traco.texto ? `<p class="trait-desc">${esc(p.traco.texto)}</p>` : ''}
              </div>`
            : ''
        }
      </section>
    `,
  });

  // 13b. Recomendação "Baseado no seu perfil" (Seção 12)
  if (recomendacoes?.destaque) {
    cards.push({
      id: 'rec',
      html: `
        <section class="s paper rec">
          ${renderRecommendationCardInnerHtml(recomendacoes)}
        </section>
      `,
    });
  }

  // 14. Resumo (sempre)
  const autorResumo = m.autorDoAno
    ? m.autorDoAno.nome.split(' ').slice(-1)[0]
    : books[0]?.autor || '—';
  const generoResumo = m.generoDoAno?.nome || 'Variado';
  const destaqueNota = m.top5[0]
    ? {
        valor: m.top5[0].titulo,
        rotulo: Number(m.top5[0].nota) >= 5 ? 'nota máxima' : 'melhor avaliado',
      }
    : books[0]
    ? { valor: [...books].sort((a, b) => (b.paginas || 0) - (a.paginas || 0))[0].titulo, rotulo: 'maior leitura' }
    : { valor: '—', rotulo: 'destaque' };
  const sextoBloco =
    m.trechos > 0
      ? { valor: `${m.trechos} ${plural(m.trechos, 'trecho', 'trechos')}`, rotulo: plural(m.trechos, 'marcado', 'marcados') }
      : { valor: `${fmt(m.porDia)} pág./dia`, rotulo: 'em média' };

  cards.push({
    id: 'end',
    html: `
      <section class="s end paper light-ui">
        <i class="ribbon" style="--rb:var(--pink)"></i>
        <h2 class="d">E a história continua.</h2>
        <div class="card">
          <h3>Páginas Viradas ${m.ano}</h3>
          <div class="strip">${books.slice(0, 18).map((b) => renderCover(b)).join('')}</div>
          <div><b>${fmt(m.total)}</b><small>${plural(m.total, 'página', 'páginas')}</small></div>
          <div><b>${m.obras} ${plural(m.obras, 'obra', 'obras')}</b><small>${plural(m.obras, 'concluída', 'concluídas')}</small></div>
          <div><b>${esc(autorResumo)}</b><small>autor do ano</small></div>
          <div><b>${esc(generoResumo)}</b><small>gênero do ano</small></div>
          <div><b>${esc(destaqueNota.valor)}</b><small>${destaqueNota.rotulo}</small></div>
          <div><b>${esc(sextoBloco.valor)}</b><small>${sextoBloco.rotulo}</small></div>
          <div class="carimbo">lido<br>${m.ano}</div>
        </div>
        <div class="end-wm">faça o seu em paginasviradas.com.br</div>
      </section>
    `,
  });

  return cards;
}

export function buildCardsHtml(metricas, options = {}) {
  return buildCardsData(metricas, options)
    .map((c) => c.html.replace('<section class="s ', `<section data-card-id="${c.id}" class="s `))
    .join('\n');
}
