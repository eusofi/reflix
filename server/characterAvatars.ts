import { isValidCharacterAvatarUrl } from '../src/utils/accessControl';

export interface CharacterAvatarItem {
  id: string;
  label: string;
  character: string;
  imageUrl: string;
  fit?: 'cover' | 'contain';
}

export interface CharacterAvatarGroup {
  id: string;
  title: string;
  avatars: CharacterAvatarItem[];
}

interface TvMazeCastRow {
  person?: { id?: number; name?: string };
  character?: {
    id?: number;
    name?: string;
    image?: { medium?: string | null; original?: string | null } | null;
  };
}

interface FandomQueryResponse {
  query?: {
    pages?: Record<
      string,
      {
        pageid?: number;
        title?: string;
        thumbnail?: { source?: string };
      }
    >;
  };
}

interface AniListResponse {
  data?: {
    Media?: {
      title?: { romaji?: string | null; english?: string | null };
      characters?: {
        nodes?: {
          id?: number;
          name?: { full?: string | null };
          image?: { large?: string | null; medium?: string | null } | null;
        }[];
      };
    } | null;
  };
}

export function cleanCharacterTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\/2021 film$/i, '')
    .replace(/\s*\((HBO series|TV series|Earth-\d+|New Earth)\)$/i, '')
    .trim();
}

export function formatFandomCharacterLabel(rawTitle: string): string {
  const clean = cleanCharacterTitle(rawTitle);
  if (clean === 'Tom Riddle') return 'Lord Voldemort';
  if (clean === 'Ronald Weasley') return 'Ron Weasley';
  if (clean === 'Din Grogu') return 'Grogu';
  if (clean === 'Kal-El') return 'Superman';
  return clean;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = 7000
): Promise<T | null> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'REFLIX-Character-Avatars/1.0',
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchTvMazeCharacterGroup(
  showId: number,
  groupTitle: string,
  limit = 12
): Promise<CharacterAvatarGroup | null> {
  const cast = await fetchJsonWithTimeout<TvMazeCastRow[]>(
    `https://api.tvmaze.com/shows/${showId}/cast`
  );
  if (!Array.isArray(cast) || cast.length === 0) return null;

  const seenUrls = new Set<string>();
  const seenNames = new Set<string>();
  const avatars: CharacterAvatarItem[] = [];

  for (const row of cast) {
    const charName = row.character?.name?.trim();
    const imgUrl =
      row.character?.image?.medium?.trim() ||
      row.character?.image?.original?.trim() ||
      '';
    if (!charName || !isValidCharacterAvatarUrl(imgUrl)) continue;
    const normName = charName.toLowerCase();
    if (seenUrls.has(imgUrl) || seenNames.has(normName)) continue;
    seenUrls.add(imgUrl);
    seenNames.add(normName);

    const actorName = row.person?.name?.trim();
    avatars.push({
      id: `tvmaze-${showId}-${row.character?.id ?? avatars.length}`,
      label: actorName ? `${charName} (${actorName})` : charName,
      character: charName,
      imageUrl: imgUrl,
      fit: 'cover',
    });
    if (avatars.length >= limit) break;
  }

  if (avatars.length === 0) return null;
  return {
    id: `tvmaze-${showId}`,
    title: groupTitle,
    avatars,
  };
}

export async function fetchFandomCharacterAvatars(
  domain: string,
  titles: { pageTitle: string; displayName?: string; fit?: 'cover' | 'contain' }[],
  groupId: string
): Promise<CharacterAvatarItem[]> {
  if (titles.length === 0) return [];
  const rawTitles = titles.map((t) => t.pageTitle).join('|');
  const url = `https://${domain}/api.php?action=query&titles=${encodeURIComponent(
    rawTitles
  )}&redirects=1&prop=pageimages&pithumbsize=300&format=json`;
  const data = await fetchJsonWithTimeout<FandomQueryResponse>(url);
  const pages = Object.values(data?.query?.pages ?? {});
  if (pages.length === 0) return [];

  const metaByKey = new Map<
    string,
    { displayName?: string; fit?: 'cover' | 'contain'; order: number }
  >();
  titles.forEach((t, idx) => {
    metaByKey.set(t.pageTitle.replace(/_/g, ' ').toLowerCase(), {
      displayName: t.displayName,
      fit: t.fit,
      order: idx,
    });
  });

  const resolved: { order: number; item: CharacterAvatarItem }[] = [];
  const seenUrls = new Set<string>();

  for (const page of pages) {
    const imgUrl = page.thumbnail?.source?.trim();
    const rawPageTitle = page.title?.trim();
    if (!imgUrl || !rawPageTitle || !isValidCharacterAvatarUrl(imgUrl)) continue;
    if (seenUrls.has(imgUrl)) continue;
    seenUrls.add(imgUrl);

    const meta = metaByKey.get(rawPageTitle.toLowerCase());
    const label = meta?.displayName || formatFandomCharacterLabel(rawPageTitle);
    resolved.push({
      order: meta?.order ?? 999,
      item: {
        id: `${groupId}-${page.pageid ?? label.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        label,
        character: label,
        imageUrl: imgUrl,
        fit: meta?.fit ?? 'cover',
      },
    });
  }

  resolved.sort((a, b) => a.order - b.order);
  return resolved.map((entry) => entry.item);
}

export async function getPresetCharacterAvatarGroups(): Promise<CharacterAvatarGroup[]> {
  const [
    hotdGroup,
    gotCastGroup,
    gotExtra,
    tlouAvatars,
    duneAvatars,
    stCastGroup,
    stExtra,
    peakyGroup,
    sopranosGroup,
    hpAvatars,
  ] = await Promise.all([
    fetchTvMazeCharacterGroup(44778, 'House of the Dragon', 10),
    fetchTvMazeCharacterGroup(82, 'Game of Thrones', 10),
    fetchFandomCharacterAvatars(
      'gameofthrones.fandom.com',
      [{ pageTitle: 'Night_King', displayName: 'Night King' }],
      'got-extra'
    ),
    fetchFandomCharacterAvatars(
      'thelastofus.fandom.com',
      [
        { pageTitle: 'Ellie Williams (HBO series)', displayName: 'Ellie Williams' },
        { pageTitle: 'Joel Miller (HBO series)', displayName: 'Joel Miller' },
        { pageTitle: 'Tommy Miller (HBO series)', displayName: 'Tommy Miller' },
        { pageTitle: 'Dina (HBO series)', displayName: 'Dina' },
        { pageTitle: 'Abby Anderson (HBO series)', displayName: 'Abby Anderson' },
        { pageTitle: 'Tess (HBO series)', displayName: 'Tess' },
        { pageTitle: 'Marlene (HBO series)', displayName: 'Marlene' },
        { pageTitle: 'Bill (HBO series)', displayName: 'Bill' },
        { pageTitle: 'Sarah Miller (HBO series)', displayName: 'Sarah Miller' },
        { pageTitle: 'Infected (HBO series)', displayName: 'Infected' },
      ],
      'tlou-hbo'
    ),
    fetchFandomCharacterAvatars(
      'dune.fandom.com',
      [
        { pageTitle: 'Paul Atreides/2021 film', displayName: 'Paul Atreides' },
        { pageTitle: 'Chani Kynes/2021 film', displayName: 'Chani' },
        { pageTitle: 'Jessica Atreides/2021 film', displayName: 'Lady Jessica' },
        { pageTitle: 'Feyd-Rautha Harkonnen/2021 film', displayName: 'Feyd-Rautha' },
        { pageTitle: 'Vladimir Harkonnen/2021 film', displayName: 'Barão Harkonnen' },
        { pageTitle: 'Duncan Idaho/2021 film', displayName: 'Duncan Idaho' },
        { pageTitle: 'Gurney Halleck/2021 film', displayName: 'Gurney Halleck' },
        { pageTitle: 'Stilgar/2021 film', displayName: 'Stilgar' },
        { pageTitle: 'Gaius Helen Mohiam/2021 film', displayName: 'Gaius Helen Mohiam' },
      ],
      'dune-film'
    ),
    fetchTvMazeCharacterGroup(2993, 'Stranger Things', 19),
    fetchFandomCharacterAvatars(
      'strangerthings.fandom.com',
      [{ pageTitle: 'The_Demogorgon', displayName: 'Demogorgon' }],
      'st-extra'
    ),
    fetchTvMazeCharacterGroup(269, 'Peaky Blinders', 8),
    fetchTvMazeCharacterGroup(527, 'The Sopranos', 8),
    fetchFandomCharacterAvatars(
      'harrypotter.fandom.com',
      [
        { pageTitle: 'Harry_Potter', displayName: 'Harry Potter' },
        { pageTitle: 'Hermione_Granger', displayName: 'Hermione Granger' },
        { pageTitle: 'Ronald_Weasley', displayName: 'Ron Weasley' },
        { pageTitle: 'Tom_Riddle', displayName: 'Lord Voldemort' },
        { pageTitle: 'Severus_Snape', displayName: 'Severus Snape' },
        { pageTitle: 'Minerva_McGonagall', displayName: 'Minerva McGonagall' },
        { pageTitle: 'Luna_Lovegood', displayName: 'Luna Lovegood' },
        { pageTitle: 'Rubeus_Hagrid', displayName: 'Hagrid' },
        { pageTitle: 'Dementor', displayName: 'Dementador' },
        { pageTitle: 'Albus_Dumbledore', displayName: 'Albus Dumbledore' },
        { pageTitle: 'Draco_Malfoy', displayName: 'Draco Malfoy' },
        { pageTitle: 'Sorting_Hat', displayName: 'Chapéu Seletor', fit: 'contain' },
        { pageTitle: 'Gryffindor', displayName: 'Grifinória', fit: 'contain' },
        { pageTitle: 'Slytherin', displayName: 'Sonserina', fit: 'contain' },
        { pageTitle: 'Ravenclaw', displayName: 'Corvinal', fit: 'contain' },
        { pageTitle: 'Hufflepuff', displayName: 'Lufa-Lufa', fit: 'contain' },
        { pageTitle: 'Fawkes', displayName: 'Fawkes' },
        { pageTitle: 'Hedwig', displayName: 'Edwiges', fit: 'contain' },
      ],
      'harry-potter'
    ),
  ]);

  const groups: CharacterAvatarGroup[] = [];

  if (hotdGroup) groups.push(hotdGroup);

  if (gotCastGroup) {
    const mergedGot = [...gotCastGroup.avatars.slice(0, 6), ...gotExtra, ...gotCastGroup.avatars.slice(6, 9)];
    groups.push({
      id: 'got',
      title: 'Game of Thrones',
      avatars: mergedGot,
    });
  }

  if (tlouAvatars.length > 0) {
    groups.push({
      id: 'the-last-of-us',
      title: 'The Last of Us',
      avatars: tlouAvatars,
    });
  }

  if (duneAvatars.length > 0) {
    groups.push({
      id: 'dune',
      title: 'Dune',
      avatars: duneAvatars,
    });
  }

  if (stCastGroup) {
    const mergedSt = [...stCastGroup.avatars.slice(0, 12), ...stExtra, ...stCastGroup.avatars.slice(12)];
    groups.push({
      id: 'stranger-things',
      title: 'Stranger Things',
      avatars: mergedSt.slice(0, 20),
    });
  }

  if (peakyGroup) groups.push(peakyGroup);
  if (sopranosGroup) groups.push(sopranosGroup);

  if (hpAvatars.length > 0) {
    groups.push({
      id: 'harry-potter',
      title: 'Harry Potter',
      avatars: hpAvatars,
    });
  }

  return groups;
}

const FRANCHISE_FANDOM_PACKS: {
  keywords: string[];
  title: string;
  domain: string;
  characters: { pageTitle: string; displayName?: string; fit?: 'cover' | 'contain' }[];
}[] = [
  {
    keywords: ['batman', 'dc', 'coringa', 'joker', 'superman', 'gotham', 'cavaleiro das trevas'],
    title: 'DC / Batman',
    domain: 'dc.fandom.com',
    characters: [
      { pageTitle: 'Bruce Wayne (New Earth)', displayName: 'Batman (Bruce Wayne)' },
      { pageTitle: 'Joker (New Earth)', displayName: 'Coringa (Joker)' },
      { pageTitle: 'Kal-El (New Earth)', displayName: 'Superman' },
      { pageTitle: 'Selina Kyle (New Earth)', displayName: 'Mulher-Gato' },
      { pageTitle: 'Harleen Quinzel (Prime Earth)', displayName: 'Arlequina' },
      { pageTitle: 'Diana Prince (New Earth)', displayName: 'Mulher-Maravilha' },
      { pageTitle: 'Dick Grayson (New Earth)', displayName: 'Asa Noturna' },
      { pageTitle: 'Oswald Cobblepot (New Earth)', displayName: 'Pinguim' },
    ],
  },
  {
    keywords: ['spider', 'homem-aranha', 'homem aranha', 'marvel', 'vingadores', 'avengers', 'iron man', 'homem de ferro', 'wanda'],
    title: 'Marvel',
    domain: 'marvel.fandom.com',
    characters: [
      { pageTitle: 'Peter Parker (Earth-199999)', displayName: 'Homem-Aranha (Peter Parker)' },
      { pageTitle: 'Anthony Stark (Earth-199999)', displayName: 'Homem de Ferro (Tony Stark)' },
      { pageTitle: 'Wanda Maximoff (Earth-199999)', displayName: 'Feiticeira Escarlate' },
      { pageTitle: 'Steven Rogers (Earth-199999)', displayName: 'Capitão América' },
      { pageTitle: 'Thor Odinson (Earth-199999)', displayName: 'Thor' },
      { pageTitle: 'Stephen Strange (Earth-199999)', displayName: 'Doutor Estranho' },
      { pageTitle: 'Natasha Romanoff (Earth-199999)', displayName: 'Viúva Negra' },
      { pageTitle: 'Loki Laufeyson (Earth-199999)', displayName: 'Loki' },
    ],
  },
  {
    keywords: ['star wars', 'mandalorian', 'vader', 'jedi', 'ahsoka', 'grogu'],
    title: 'Star Wars',
    domain: 'starwars.fandom.com',
    characters: [
      { pageTitle: 'Anakin Skywalker', displayName: 'Darth Vader / Anakin' },
      { pageTitle: 'Luke Skywalker', displayName: 'Luke Skywalker' },
      { pageTitle: 'Ahsoka Tano', displayName: 'Ahsoka Tano' },
      { pageTitle: 'Din Grogu', displayName: 'Grogu' },
      { pageTitle: 'Din Djarin', displayName: 'O Mandaloriano' },
      { pageTitle: 'Obi-Wan Kenobi', displayName: 'Obi-Wan Kenobi' },
      { pageTitle: 'Leia Organa', displayName: 'Princesa Leia' },
      { pageTitle: 'Yoda', displayName: 'Mestre Yoda' },
    ],
  },
  {
    keywords: ['breaking bad', 'better call saul', 'heisenberg', 'walter white', 'saul'],
    title: 'Breaking Bad',
    domain: 'breakingbad.fandom.com',
    characters: [
      { pageTitle: 'Walter White', displayName: 'Walter White / Heisenberg' },
      { pageTitle: 'Jesse Pinkman', displayName: 'Jesse Pinkman' },
      { pageTitle: 'Jimmy McGill', displayName: 'Saul Goodman' },
      { pageTitle: 'Gustavo Fring', displayName: 'Gustavo Fring' },
      { pageTitle: 'Mike Ehrmantraut', displayName: 'Mike Ehrmantraut' },
      { pageTitle: 'Hank Schrader', displayName: 'Hank Schrader' },
      { pageTitle: 'Skyler White', displayName: 'Skyler White' },
      { pageTitle: 'Kim Wexler', displayName: 'Kim Wexler' },
    ],
  },
  {
    keywords: ['harry potter', 'hogwarts', 'voldemort', 'animais fantasticos'],
    title: 'Harry Potter',
    domain: 'harrypotter.fandom.com',
    characters: [
      { pageTitle: 'Harry_Potter', displayName: 'Harry Potter' },
      { pageTitle: 'Hermione_Granger', displayName: 'Hermione Granger' },
      { pageTitle: 'Ronald_Weasley', displayName: 'Ron Weasley' },
      { pageTitle: 'Tom_Riddle', displayName: 'Lord Voldemort' },
      { pageTitle: 'Severus_Snape', displayName: 'Severus Snape' },
      { pageTitle: 'Albus_Dumbledore', displayName: 'Albus Dumbledore' },
      { pageTitle: 'Gryffindor', displayName: 'Grifinória', fit: 'contain' },
      { pageTitle: 'Slytherin', displayName: 'Sonserina', fit: 'contain' },
    ],
  },
  {
    keywords: ['dune', 'duna', 'atreides', 'paul'],
    title: 'Dune',
    domain: 'dune.fandom.com',
    characters: [
      { pageTitle: 'Paul Atreides/2021 film', displayName: 'Paul Atreides' },
      { pageTitle: 'Chani Kynes/2021 film', displayName: 'Chani' },
      { pageTitle: 'Jessica Atreides/2021 film', displayName: 'Lady Jessica' },
      { pageTitle: 'Feyd-Rautha Harkonnen/2021 film', displayName: 'Feyd-Rautha' },
      { pageTitle: 'Vladimir Harkonnen/2021 film', displayName: 'Barão Harkonnen' },
      { pageTitle: 'Stilgar/2021 film', displayName: 'Stilgar' },
    ],
  },
];

async function searchAniListCharacterGroup(
  query: string
): Promise<CharacterAvatarGroup | null> {
  const graphqlQuery = `
    query ($search: String) {
      Media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
        title { romaji english }
        characters(sort: ROLE, perPage: 12) {
          nodes {
            id
            name { full }
            image { large medium }
          }
        }
      }
    }
  `;
  const data = await fetchJsonWithTimeout<AniListResponse>(
    'https://graphql.anilist.co',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: graphqlQuery, variables: { search: query } }),
    },
    6000
  );
  const media = data?.data?.Media;
  if (!media) return null;
  const mediaTitle = media.title?.english || media.title?.romaji || query;

  // Avoid attaching unrelated anime when user clearly asked for a live-action franchise
  const qTokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const titleLower = `${media.title?.english ?? ''} ${media.title?.romaji ?? ''}`.toLowerCase();
  const strongMatch = qTokens.some((token) => titleLower.includes(token));
  if (!strongMatch) return null;

  const avatars: CharacterAvatarItem[] = [];
  for (const node of media.characters?.nodes ?? []) {
    const imgUrl = node.image?.large?.trim() || node.image?.medium?.trim() || '';
    const charName = node.name?.full?.trim();
    if (!charName || !isValidCharacterAvatarUrl(imgUrl)) continue;
    avatars.push({
      id: `anilist-${node.id ?? avatars.length}`,
      label: charName,
      character: charName,
      imageUrl: imgUrl,
      fit: 'cover',
    });
  }
  if (avatars.length === 0) return null;
  return {
    id: `anilist-${mediaTitle.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    title: mediaTitle,
    avatars,
  };
}

export async function searchOfficialCharacterAvatars(
  rawQuery: string,
  localizedHint?: string
): Promise<CharacterAvatarGroup[]> {
  const query = rawQuery.trim();
  if (!query) return [];

  const combinedNeedle = `${query} ${localizedHint ?? ''}`.toLowerCase();
  const matchedFranchises = FRANCHISE_FANDOM_PACKS.filter((pack) =>
    pack.keywords.some((kw) => combinedNeedle.includes(kw))
  ).slice(0, 2);

  const searchTermForTvMaze =
    localizedHint && localizedHint.trim().length > 0 ? localizedHint.trim() : query;

  const [franchiseResults, tvMazeShows, aniListGroup] = await Promise.all([
    Promise.all(
      matchedFranchises.map(async (pack) => {
        const avatars = await fetchFandomCharacterAvatars(
          pack.domain,
          pack.characters,
          `fandom-${pack.domain}`
        );
        return avatars.length > 0
          ? { id: `fandom-${pack.domain}`, title: pack.title, avatars }
          : null;
      })
    ),
    fetchJsonWithTimeout<{ show?: { id?: number; name?: string } }[]>(
      `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(searchTermForTvMaze)}`
    ),
    searchAniListCharacterGroup(searchTermForTvMaze),
  ]);

  const groups: CharacterAvatarGroup[] = [];
  const seenGroupTitles = new Set<string>();

  for (const fg of franchiseResults) {
    if (!fg) continue;
    const key = fg.title.toLowerCase();
    if (!seenGroupTitles.has(key)) {
      seenGroupTitles.add(key);
      groups.push(fg);
    }
  }

  const topTvShows = (Array.isArray(tvMazeShows) ? tvMazeShows : [])
    .filter((entry) => Boolean(entry.show?.id && entry.show?.name))
    .slice(0, 3);

  const tvGroups = await Promise.all(
    topTvShows.map((entry) =>
      fetchTvMazeCharacterGroup(entry.show!.id!, entry.show!.name!, 15)
    )
  );

  for (const tg of tvGroups) {
    if (!tg) continue;
    const key = tg.title.toLowerCase();
    if (!seenGroupTitles.has(key)) {
      seenGroupTitles.add(key);
      groups.push(tg);
    }
  }

  if (aniListGroup && !seenGroupTitles.has(aniListGroup.title.toLowerCase())) {
    groups.push(aniListGroup);
  }

  return groups;
}
