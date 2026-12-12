# REFLIX (Android)

Native Android streaming catalog, multi-profile management, and Media3 ExoPlayer client built with Kotlin, Jetpack Compose, Material 3, Firebase Auth/Firestore, and Stremio addon integration.

## Features

- **Google Sign-In & Invite-Only Access**: Authenticates via Jetpack Credential Manager (`GetSignInWithGoogleOption`) and enforces server-side membership and VIP roles in Cloud Firestore (`/allowed_users`, `/vip_users`, `/users/{uid}/profiles`).
- **Cloud Profiles & Parental Controls**: Up to 5 profiles per account with classic/franchise/character avatars, animated 4-digit PIN lock (`SHA-256`), Kids mode filtering, language preferences, and per-profile DataStore watchlist, continue watching, and taste recommendations.
- **Catalog, Top 10 & Platform Showcases**: Browse curated & live TMDB shelves, ranked Top 10 (`Movies`, `Series`, `All`), interactive genre filters, real-time search, and dedicated Apple TV+, Prime Video, Netflix, Disney+, HBO Max, and Paramount+ hubs.
- **Native Media3 ExoPlayer & Stremio Addons**: Plays direct `.mp4`/`.m3u8` trailers and Stremio addon streams (FenixFlix built-in + custom `manifest.json` installation) with audio boost (`LoudnessEnhancer` 100%–500%), window brightness, playback speed, aspect ratio toggles, landscape fullscreen, season/episode switching, and VIP `DownloadManager` queueing.

## Configuration

Add your `TMDB_API_KEY` (v3 API key or v4 Read Access Token) using the **Secrets panel in AI Studio** (`TMDB_API_KEY` is exposed to the app via the Secrets Gradle Plugin and `BuildConfig.TMDB_API_KEY`). When no key is configured, the catalog gracefully falls back to bundled curated titles and metadata.
