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

export const PORTUGUESE_CATEGORY_SHELVES: CatalogCategoryConfig[] = [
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
