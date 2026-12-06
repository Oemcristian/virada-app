export const TIPOS = ['Livro', 'Mangá', 'HQ'];

export const GENEROS = [
  'Romance',
  'Terror',
  'Suspense',
  'Fantasia',
  'Ficção Científica',
  'Não-Ficção',
  'Filosofia',
  'Biografia',
  'Poesia',
  'Clássico',
  'Comédia',
  'Religião',
  'Jovem Adulto',
  'Mangá',
  'HQ',
];

export const REGRAS_GENERO = [
  { genero: 'Romance', palavras: ['romance', 'love', 'amor', 'romantic', 'romcom'] },
  { genero: 'Terror', palavras: ['horror', 'terror', 'ghost', 'haunted', 'monstro', 'sobrenatural'] },
  { genero: 'Suspense', palavras: ['thriller', 'mystery', 'misterio', 'crime', 'detective', 'policial', 'suspense'] },
  { genero: 'Fantasia', palavras: ['fantasy', 'fantasia', 'magic', 'magia', 'dragons', 'epic'] },
  { genero: 'Ficção Científica', palavras: ['science fiction', 'sci-fi', 'sci fi', 'ficcao cientifica', 'dystopia', 'distopia', 'space'] },
  { genero: 'Filosofia', palavras: ['philosophy', 'filosofia', 'estoicismo', 'stoicism', 'etica', 'metafisica'] },
  { genero: 'Não-Ficção', palavras: ['nonfiction', 'non-fiction', 'nao-ficcao', 'nao ficcao', 'self-help', 'autoajuda', 'business', 'history', 'ciencia', 'ensaio'] },
  { genero: 'Biografia', palavras: ['biography', 'autobiography', 'memoir', 'biografia', 'memorias', 'autobiografico'] },
  { genero: 'Poesia', palavras: ['poetry', 'poesia', 'poems'] },
  { genero: 'Clássico', palavras: ['classics', 'classico'] },
  { genero: 'Comédia', palavras: ['humor', 'comedy', 'comedia'] },
  { genero: 'Religião', palavras: ['religion', 'christian', 'faith', 'espiritualidade', 'religiao'] },
  { genero: 'Jovem Adulto', palavras: ['young adult', 'ya', 'juvenil'] },
  { genero: 'Mangá', palavras: ['manga', 'shonen', 'shojo', 'seinen', 'quadrinho japones'] },
  { genero: 'HQ', palavras: ['comics', 'graphic novel', 'hq', 'quadrinhos'] },
];

export function normalizarTexto(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function contemPalavra(textoNormalizado, palavra) {
  const termo = normalizarTexto(palavra);
  if (!termo) return false;
  const escapado = termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escapado}([^a-z0-9]|$)`).test(textoNormalizado);
}

export function palpitarGenero(texto) {
  const norm = normalizarTexto(texto);
  if (!norm) return '';
  for (const regra of REGRAS_GENERO) {
    if (regra.palavras.some((p) => contemPalavra(norm, p))) {
      return regra.genero;
    }
  }
  return '';
}

export function palpitarTipo(texto) {
  const norm = normalizarTexto(texto);
  if (!norm) return 'Livro';
  if (['manga', 'shonen', 'shojo', 'seinen'].some((p) => contemPalavra(norm, p))) {
    return 'Mangá';
  }
  if (['comics', 'graphic novel', 'hq', 'quadrinhos'].some((p) => contemPalavra(norm, p))) {
    return 'HQ';
  }
  return 'Livro';
}
