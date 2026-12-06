import type { MediaItem } from '../types/media';

export interface CatalogCategoryConfig {
  id: string;
  title: string;
  movieGenreExpr: string;
  tvGenreExpr: string;
  seedGenreIds: number[];
  supportedScopes: ('all' | 'movie' | 'tv')[];
  tmdbSort?: string;
  tmdbExtraParams?: Record<string, string | number>;
}

export interface CategoryShelfData {
  id: string;
  title: string;
  items: MediaItem[];
}

export const CHRISTMAS_MOVIE_TMDB_IDS = [
  771,     // Home Alone (Esqueceram de Mim)
  772,     // Home Alone 2: Lost in New York
  10719,   // Elf (Um Duende em Nova York)
  508965,  // Klaus
  360920,  // The Grinch (2018)
  8871,    // How the Grinch Stole Christmas (2000)
  1581,    // The Holiday (O Amor Não Tira Férias)
  527774,  // Christmas Chronicles (Crônicas de Natal) - alt/popular holiday
] as const;

export const CHRISTMAS_TV_TMDB_IDS = [
  88329,   // Hawkeye (Gavião Arqueiro)
  95479,   // Dash & Lily
  194766,  // The Santa Clauses (Meu Papai é Noel)
  94954,   // Home for Christmas (Namorado de Natal)
  114410,  // Over Christmas / Holiday series
] as const;

export const PORTUGUESE_CATEGORY_SHELVES: CatalogCategoryConfig[] = [
  {
    id: 'filmes-de-natal',
    title: 'Filmes de Natal',
    movieGenreExpr: '35|10751|16|14',
    tvGenreExpr: '35|10751',
    seedGenreIds: [10751, 35, 16, 14],
    supportedScopes: ['all', 'movie'],
    tmdbExtraParams: { with_keywords: '207317', 'vote_count.gte': 120 },
  },
  {
    id: 'espetaculos-de-natal',
    title: 'Espetáculos de Natal',
    movieGenreExpr: '35|10751',
    tvGenreExpr: '35|10751|18|10759',
    seedGenreIds: [10751, 35, 10759, 18],
    supportedScopes: ['all', 'tv'],
    tmdbExtraParams: { with_keywords: '207317', 'vote_count.gte': 20 },
  },
  {
    id: 'acao-aventura',
    title: 'Ação e Aventura',
    movieGenreExpr: '28|12',
    tvGenreExpr: '10759',
    seedGenreIds: [28, 12, 10759],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'ficcao-fantasia',
    title: 'Ficção Científica e Fantasia',
    movieGenreExpr: '878|14',
    tvGenreExpr: '10765',
    seedGenreIds: [878, 14, 10765],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'lancamentos-recentes',
    title: 'Lançamentos e Novidades',
    movieGenreExpr: '28|12|878|35|18|27',
    tvGenreExpr: '10759|10765|18|35|9648',
    seedGenreIds: [28, 878, 35, 27, 16],
    supportedScopes: ['all', 'movie', 'tv'],
    tmdbSort: 'primary_release_date.desc',
    tmdbExtraParams: { 'vote_count.gte': 180 },
  },
  {
    id: 'romance',
    title: 'Romance',
    movieGenreExpr: '10749',
    tvGenreExpr: '10749|18',
    seedGenreIds: [10749],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'drama',
    title: 'Drama',
    movieGenreExpr: '18',
    tvGenreExpr: '18',
    seedGenreIds: [18],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'comedia',
    title: 'Comédia',
    movieGenreExpr: '35',
    tvGenreExpr: '35',
    seedGenreIds: [35],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'animacao',
    title: 'Animação',
    movieGenreExpr: '16',
    tvGenreExpr: '16',
    seedGenreIds: [16],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'crime-suspense',
    title: 'Crime e Suspense',
    movieGenreExpr: '80|53',
    tvGenreExpr: '80|9648',
    seedGenreIds: [80, 53, 9648],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'aclamados-critica',
    title: 'Aclamados pela Crítica',
    movieGenreExpr: '18|80|878|53',
    tvGenreExpr: '18|80|10765',
    seedGenreIds: [18, 80, 878],
    supportedScopes: ['all', 'movie', 'tv'],
    tmdbSort: 'vote_average.desc',
    tmdbExtraParams: { 'vote_count.gte': 1500 },
  },
  {
    id: 'terror-misterio',
    title: 'Terror e Mistério',
    movieGenreExpr: '27|9648',
    tvGenreExpr: '9648',
    seedGenreIds: [27, 9648],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'maratonas-viciantes',
    title: 'Maratonas Viciantes',
    movieGenreExpr: '53|80|12',
    tvGenreExpr: '18|80|10765|9648',
    seedGenreIds: [18, 80, 10765, 9648],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'misterio-investigacao',
    title: 'Mistério e Investigação',
    movieGenreExpr: '9648|53',
    tvGenreExpr: '9648|80',
    seedGenreIds: [9648, 53, 80],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'familia',
    title: 'Família',
    movieGenreExpr: '10751',
    tvGenreExpr: '10751',
    seedGenreIds: [10751, 16],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'classicos-imperdiveis',
    title: 'Clássicos Imperdíveis',
    movieGenreExpr: '18|80|12|878',
    tvGenreExpr: '18|80|10759',
    seedGenreIds: [18, 80, 12],
    supportedScopes: ['all', 'movie', 'tv'],
    tmdbSort: 'vote_count.desc',
    tmdbExtraParams: { 'vote_count.gte': 3000 },
  },
];
