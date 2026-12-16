# REFLIX (Android)

Native Android streaming catalog, multi-profile management, and Media3 ExoPlayer client built with Kotlin, Jetpack Compose, Material 3, Firebase Auth/Firestore, and Stremio addon integration.

## Novo layout (app mobile)

A interface principal foi redesenhada no estilo de app de streaming mobile:

- **Barra superior fixa** com logo, título da tela e avatar do perfil (tema, configurações, trocar perfil, sair).
- **Barra inferior** com 4 abas: Início, Buscar, Minha Lista e Downloads.
- **Início**: chips *Filmes / Séries / Animes / Categorias*, card de destaque vertical (Assistir / Mais info), Continuar assistindo, Top 10 com números vazados, plataformas e prateleiras com **Ver tudo**.
- Código novo: `src/styles/app-shell.css` e os componentes `AppTopBar`, `BottomNav`, `HomeChips`, `HeroCard`, `SectionHeader`, `HorizontalRail`, `CatalogGrid`, `ViewAllPage`, `SearchPage`, `DownloadsPage` e `SnowOverlay` em `src/components/`.
- `FloatingHeader` e `FeaturedSpotlight` (layout antigo) continuam no repositório, mas não são mais usados pelo `App.tsx`.
- **Animes** usa `/api/catalog?category=home&genre=16&origin=ja`. O parâmetro `origin` (idioma original) é novo em `server.ts`; sem redeploy do servidor a aba mostra animações de qualquer país.
- App Android (`app/`): tema escuro, barras do sistema na cor do app, sem zoom de pinça e teclado que redimensiona a tela (busca).

## Features

- **Google Sign-In & Invite-Only Access**: Authenticates via Jetpack Credential Manager (`GetSignInWithGoogleOption`) and enforces server-side membership and VIP roles in Cloud Firestore (`/allowed_users`, `/vip_users`, `/users/{uid}/profiles`).
- **Cloud Profiles & Parental Controls**: Up to 5 profiles per account with classic/franchise/character avatars, animated 4-digit PIN lock (`SHA-256`), Kids mode filtering, language preferences, and per-profile DataStore watchlist, continue watching, and taste recommendations.
- **Catalog, Top 10 & Platform Showcases**: Browse curated & live TMDB shelves, ranked Top 10 (`Movies`, `Series`, `All`), interactive genre filters, real-time search, and dedicated Apple TV+, Prime Video, Netflix, Disney+, HBO Max, and Paramount+ hubs.
- **Native Media3 ExoPlayer & Stremio Addons**: Plays direct `.mp4`/`.m3u8` trailers and Stremio addon streams (FenixFlix built-in + custom `manifest.json` installation) with audio boost (`LoudnessEnhancer` 100%–500%), window brightness, playback speed, aspect ratio toggles, landscape fullscreen, season/episode switching, and VIP `DownloadManager` queueing.

## Configuration

Add your `TMDB_API_KEY` (v3 API key or v4 Read Access Token) using the **Secrets panel in AI Studio** (`TMDB_API_KEY` is exposed to the app via the Secrets Gradle Plugin and `BuildConfig.TMDB_API_KEY`). When no key is configured, the catalog gracefully falls back to bundled curated titles and metadata.
