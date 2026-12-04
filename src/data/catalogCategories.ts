import type { MediaItem } from '../types/media';

export interface CatalogCategoryConfig {
  id: string;
  title: string;
  movieGenreExpr: string;
  tvGenreExpr: string;
  seedGenreIds: number[];
  supportedScopes: ('all' | 'movie' | 'tv')[];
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
    id: 'terror-misterio',
    title: 'Terror e Mistério',
    movieGenreExpr: '27|9648',
    tvGenreExpr: '9648',
    seedGenreIds: [27, 9648],
    supportedScopes: ['all', 'movie', 'tv'],
  },
  {
    id: 'familia',
    title: 'Família',
    movieGenreExpr: '10751',
    tvGenreExpr: '10751',
    seedGenreIds: [10751],
    supportedScopes: ['all', 'movie', 'tv'],
  },
];
