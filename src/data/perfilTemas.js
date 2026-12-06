const svgUri = (w, h, inner, stroke = '#ffffff') => {
  const parsed = inner.replaceAll("'", '"').replaceAll('__STROKE__', stroke);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${parsed}</svg>`;
  return `url('data:image/svg+xml,${encodeURIComponent(svg)}')`;
};

export const PERFIL_TEMAS = {
  romantico: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FFE80088, transparent 62%), linear-gradient(170deg, #FF48B0, #ff6b8b)',
    ink: '#ffffff',
    accent: '#0078BF',
    numC: '#FF48B0',
    numS: '#0078BF',
    tex: svgUri(
      72,
      72,
      `<path d='M18 22c-2-3-7-3-9 0-2 3-1 7 9 13 10-6 11-10 9-13-2-3-7-3-9 0z'/>` +
        `<path d='M52 50c-1.5-2.3-5.2-2.3-6.7 0-1.5 2.3-.7 5.2 6.7 9.8 7.4-4.6 8.2-7.5 6.7-9.8-1.5-2.3-5.2-2.3-6.7 0z' opacity='.75'/>`
    ),
    texSize: '72px 72px',
    texOp: 0.2,
  },
  terror: {
    bg: 'radial-gradient(95% 55% at 50% 60%, #FF48B066, transparent 62%), linear-gradient(170deg, #1A1A2E, #2e1547)',
    ink: '#ffffff',
    accent: '#FF48B0',
    numC: '#1A1A2E',
    numS: '#FF48B0',
    tex: svgUri(
      84,
      84,
      `<path d='M24 14a11 11 0 1 0 11 14 8.5 8.5 0 1 1-11-14z'/>` +
        `<path d='M60 44v24M48 56h24M51 47l18 18M69 47L51 65' opacity='.65'/>` +
        `<circle cx='60' cy='56' r='6' opacity='.65'/>`
    ),
    texSize: '84px 84px',
    texOp: 0.17,
  },
  detetive: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FFE80088, transparent 62%), linear-gradient(170deg, #0078BF, #132a5e)',
    ink: '#ffffff',
    accent: '#FF48B0',
    numC: '#0078BF',
    numS: '#FF48B0',
    tex: svgUri(
      80,
      80,
      `<circle cx='24' cy='24' r='8'/><path d='M30 30l7 7'/>` +
        `<path d='M48 56c4-4 10-4 14 0' stroke-dasharray='2 4'/>` +
        `<circle cx='64' cy='22' r='2' fill='__STROKE__' stroke='none'/>`
    ),
    texSize: '80px 80px',
    texOp: 0.2,
  },
  futuro: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #7cc4ffaa, transparent 62%), linear-gradient(170deg, #0078BF, #00A99D)',
    ink: '#ffffff',
    accent: '#FF48B0',
    numC: '#0078BF',
    numS: '#7cc4ff',
    tex: svgUri(
      84,
      84,
      `<ellipse cx='28' cy='28' rx='15' ry='6' transform='rotate(-22 28 28)'/>` +
        `<circle cx='28' cy='28' r='4.5'/>` +
        `<path d='M64 52v10M59 57h10'/><circle cx='62' cy='18' r='1.8' fill='__STROKE__' stroke='none'/>`
    ),
    texSize: '84px 84px',
    texOp: 0.2,
  },
  otaku: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FFE80099, transparent 62%), linear-gradient(170deg, #FF48B0, #6a2cff)',
    ink: '#ffffff',
    accent: '#0078BF',
    numC: '#FF48B0',
    numS: '#6a2cff',
    tex: svgUri(
      72,
      72,
      `<path d='M8 18h26M14 24h22M40 50h24M44 56h18'/>` +
        `<path d='M54 14l2.5 5 5.5.8-4 3.8 1 5.4-5-2.6-5 2.6 1-5.4-4-3.8 5.5-.8z' opacity='.8'/>`
    ),
    texSize: '72px 72px',
    texOp: 0.2,
  },
  hq: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FF48B055, transparent 62%), linear-gradient(170deg, #FFE800, #ff7a3d)',
    ink: '#1A1A2E',
    accent: '#0078BF',
    traitBg: '#1A1A2E',
    traitFg: '#FFE800',
    ring1: '#1A1A2E26',
    ring2: '#1A1A2E14',
    numC: '#0078BF',
    numS: '#FF48B0',
    isLight: true,
    tex: svgUri(
      82,
      82,
      `<path d='M12 16h24a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H22l-6 5v-5h-4a5 5 0 0 1-5-5V21a5 5 0 0 1 5-5z'/>` +
        `<circle cx='62' cy='58' r='2' fill='__STROKE__' stroke='none'/><circle cx='52' cy='58' r='2' fill='__STROKE__' stroke='none'/>` +
        `<circle cx='57' cy='66' r='2' fill='__STROKE__' stroke='none'/>`,
      '#1A1A2E'
    ),
    texSize: '82px 82px',
    texOp: 0.14,
  },
  explorador: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FFE800, transparent 62%), linear-gradient(170deg, #FF48B0, #0078BF)',
    ink: '#ffffff',
    accent: '#FF48B0',
    numC: '#0078BF',
    numS: '#FF48B0',
    tex: svgUri(
      88,
      88,
      `<path d='M24 10l3 9 9 3-9 3-3 9-3-9-9-3 9-3z'/>` +
        `<path d='M44 68l12-16 8 10 6-7 10 13z' opacity='.8'/>`
    ),
    texSize: '88px 88px',
    texOp: 0.2,
  },
  filosofo: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FFE80066, transparent 62%), linear-gradient(170deg, #1A1A2E, #3c4d73)',
    ink: '#ffffff',
    accent: '#FFE800',
    numC: '#3c4d73',
    numS: '#FFE800',
    tex: svgUri(
      84,
      84,
      `<circle cx='24' cy='24' r='9'/><path d='M24 15v-3M14 24h-3M37 24h-3'/>` +
        `<path d='M48 56c0-5 4-9 9-9s9 4 9 9c0 3-2 5-3 7H51c-1-2-3-4-3-7z' opacity='.75'/>`
    ),
    texSize: '84px 84px',
    texOp: 0.18,
  },
  aprendiz: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #7cc4ff88, transparent 62%), linear-gradient(170deg, #0078BF, #0d4f6b)',
    ink: '#ffffff',
    accent: '#FFE800',
    numC: '#0078BF',
    numS: '#7cc4ff',
    tex: svgUri(
      80,
      80,
      `<path d='M24 14a9 9 0 0 0-5 16.5V34h10v-3.5A9 9 0 0 0 24 14zM20 38h8'/>` +
        `<path d='M50 52h20M50 59h14M50 66h18' opacity='.75'/>`
    ),
    texSize: '80px 80px',
    texOp: 0.2,
  },
  biografias: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FFE80099, transparent 62%), linear-gradient(170deg, #ff7a3d, #d62f8f)',
    ink: '#ffffff',
    accent: '#0078BF',
    numC: '#d62f8f',
    numS: '#FFE800',
    tex: svgUri(
      84,
      84,
      `<rect x='14' y='14' width='22' height='28' rx='4'/>` +
        `<circle cx='25' cy='24' r='4.5'/><path d='M18 37c1.5-4 12.5-4 14 0'/>` +
        `<rect x='52' y='48' width='18' height='22' rx='3' opacity='.7'/>`
    ),
    texSize: '84px 84px',
    texOp: 0.2,
  },
  poeta: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FFE80088, transparent 62%), linear-gradient(170deg, #6a2cff, #FF48B0)',
    ink: '#ffffff',
    accent: '#6a2cff',
    numC: '#6a2cff',
    numS: '#FF48B0',
    tex: svgUri(
      86,
      86,
      `<path d='M14 36C18 22 28 14 38 12c-2 10-10 20-24 24zm0 0l-4 4'/>` +
        `<path d='M46 58c4-3 8-3 12 0s8 3 12 0' opacity='.8'/>`
    ),
    texSize: '86px 86px',
    texOp: 0.2,
  },
  classicos: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FFE80066, transparent 62%), linear-gradient(170deg, #1A1A2E, #004f80)',
    ink: '#ffffff',
    accent: '#FF48B0',
    numC: '#1A1A2E',
    numS: '#0078BF',
    tex: svgUri(
      84,
      84,
      `<path d='M16 18h20M18 22v18M26 22v18M34 22v18M15 40h22'/>` +
        `<path d='M52 56c4-6 12-6 16 0-4 6-12 6-16 0z' opacity='.75'/>`
    ),
    texSize: '84px 84px',
    texOp: 0.16,
  },
  humor: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #ffffff88, transparent 62%), linear-gradient(170deg, #FFE800, #FF48B0)',
    ink: '#1A1A2E',
    accent: '#FF48B0',
    traitBg: '#1A1A2E',
    traitFg: '#FFE800',
    ring1: '#1A1A2E26',
    ring2: '#1A1A2E14',
    numC: '#FF48B0',
    numS: '#0078BF',
    isLight: true,
    tex: svgUri(
      78,
      78,
      `<circle cx='24' cy='24' r='11'/><path d='M19 26c2 3.5 8 3.5 10 0'/>` +
        `<circle cx='20' cy='21' r='1.2' fill='__STROKE__' stroke='none'/><circle cx='28' cy='21' r='1.2' fill='__STROKE__' stroke='none'/>` +
        `<path d='M58 50v10M53 55h10' opacity='.8'/>`,
      '#1A1A2E'
    ),
    texSize: '78px 78px',
    texOp: 0.14,
  },
  fe: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FFE80088, transparent 62%), linear-gradient(170deg, #4aa3e8, #0078BF)',
    ink: '#ffffff',
    accent: '#FF48B0',
    numC: '#0078BF',
    numS: '#7cc4ff',
    tex: svgUri(
      84,
      84,
      `<circle cx='26' cy='26' r='6'/><path d='M26 12v4M26 36v4M12 26h4M36 26h4M16 16l3 3M33 33l3 3M36 16l-3 3M19 33l-3 3'/>` +
        `<path d='M58 54l2 5 5 2-5 2-2 5-2-5-5-2 5-2z' opacity='.75'/>`
    ),
    texSize: '84px 84px',
    texOp: 0.2,
  },
  jovem: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FFE80099, transparent 62%), linear-gradient(170deg, #ff3d8b, #2340ff)',
    ink: '#ffffff',
    accent: '#0078BF',
    numC: '#ff3d8b',
    numS: '#2340ff',
    tex: svgUri(
      76,
      76,
      `<path d='M22 14l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z'/>` +
        `<path d='M54 50c-3-4-8-2-8 3 0 4 8 9 8 9s8-5 8-9c0-5-5-7-8-3z' opacity='.75'/>`
    ),
    texSize: '76px 76px',
    texOp: 0.2,
  },
  leitor: {
    bg: 'radial-gradient(100% 60% at 50% 60%, #FF48B077, transparent 62%), linear-gradient(170deg, #0078BF, #4a2ab8)',
    ink: '#ffffff',
    accent: '#FF48B0',
    numC: '#0078BF',
    numS: '#FF48B0',
    tex: svgUri(
      84,
      84,
      `<path d='M12 22c5-2 10-2 14 1v16c-4-3-9-3-14-1V22zm28 0c-5-2-10-2-14 1v16c4-3 9-3 14-1V22z'/>` +
        `<path d='M52 56c3-1.5 6-1.5 9 1v10c-3-2-6-2-9-1V56zm18 0c-3-1.5-6-1.5-9 1v10c3-2 6-2 9-1V56z' opacity='.7'/>`
    ),
    texSize: '84px 84px',
    texOp: 0.2,
  },
};
