import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { getAccountAccess } from "@/lib/supabase/authorization";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export const dynamic = "force-dynamic";

type CatalogEntity = {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  previewUrl?: string;
  appleMusicUrl?: string;
  spotifyUrl?: string;
  payload?: Record<string, unknown>;
};
type CatalogItem = {
  id: string;
  title: string;
  subtitle?: string;
  artistName?: string;
  imageUrl?: string;
  previewUrl?: string;
  appleMusicUrl?: string;
  spotifyUrl?: string;
};
type Track = {
  id: string;
  title: string;
  artistName: string;
  artistId: string;
  artworkUrl?: string;
  previewUrl: string;
  appleMusicUrl?: string;
  spotifyUrl?: string;
  popularityRank: number;
  genre?: string;
  isFeaturing?: boolean;
};

const CATEGORY_TERMS: Record<string, string> = {
  "Italian Hits": "hit italiane",
  "International Hits": "international pop hits",
  Eurovision: "Eurovision Song Contest",
  Sanremo: "Festival di Sanremo",
  Disney: "Disney soundtrack songs",
  TikTok: "TikTok viral hits",
  "Summer Hits": "summer hits",
};
const LANGUAGE_TERMS: Record<string, string> = {
  Italiano: "italian",
  Inglese: "english",
  Spagnolo: "spanish",
  Francese: "french",
  Tedesco: "german",
  Portoghese: "portuguese",
  Giapponese: "japanese",
  Coreano: "korean",
};

function normalize(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function shuffle<T>(values: T[]): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function questionCount(config: Record<string, unknown>) {
  const value = Number(config.questionCount ?? 10);
  return Number.isFinite(value) ? Math.max(5, Math.min(50, Math.round(value))) : 10;
}
function difficultyPool(tracks: Track[], difficulty: string) {
  const sorted = [...tracks].sort((a, b) => a.popularityRank - b.popularityRank);
  const size = sorted.length;
  if (difficulty === "Easy") return sorted.slice(0, Math.max(1, Math.ceil(size * 0.3)));
  if (difficulty === "Hard") return sorted.slice(Math.floor(size * 0.7));
  if (difficulty === "Medium") return sorted.slice(Math.floor(size * 0.3), Math.max(Math.floor(size * 0.3) + 1, Math.ceil(size * 0.7)));
  return sorted;
}
function timerFor(mode: string, difficulty: string, config: Record<string, unknown>) {
  if (mode === "GUESS_THE_SONG") {
    if (config.timerEnabled === false) return 0;
    const value = Number(config.timerSeconds ?? 20);
    return Number.isFinite(value) ? Math.max(5, Math.min(60, Math.round(value))) : 20;
  }
  if (difficulty === "Easy") return 0;
  if (difficulty === "Hard" || difficulty === "Medium" || difficulty === "Random") return 20;
  return 0;
}

async function catalogRequest(request: NextRequest, params: Record<string, string>) {
  const url = new URL("/api/catalog/music", request.url);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: { cookie: request.headers.get("cookie") ?? "" },
    cache: "no-store",
  });
  const payload = await response.json() as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : "Catalogo musicale non disponibile.");
  return payload;
}

function entityToTrack(entity: CatalogEntity, rank: number): Track | null {
  const previewUrl = entity.previewUrl;
  if (!previewUrl || !entity.title) return null;
  const payload = entity.payload ?? {};
  const artistName = typeof payload.artistName === "string" ? payload.artistName : (entity.subtitle?.split(" · ")[0] ?? "Artista");
  const artistId = String(payload.artistId ?? entity.id);
  return {
    id: entity.id,
    title: entity.title,
    artistName,
    artistId,
    artworkUrl: entity.imageUrl,
    previewUrl,
    appleMusicUrl: entity.appleMusicUrl,
    spotifyUrl: entity.spotifyUrl,
    popularityRank: rank,
    genre: typeof payload.primaryGenreName === "string" ? payload.primaryGenreName : undefined,
    isFeaturing: /\b(feat(?:uring)?|ft\.?|with)\b/i.test(entity.title),
  };
}
function itemToTrack(item: CatalogItem, artist: { name: string; id: string }, rank: number, genre?: string): Track | null {
  if (!item.previewUrl || !item.title) return null;
  return {
    id: item.id,
    title: item.title,
    artistName: item.artistName || artist.name,
    artistId: artist.id,
    artworkUrl: item.imageUrl,
    previewUrl: item.previewUrl,
    appleMusicUrl: item.appleMusicUrl,
    spotifyUrl: item.spotifyUrl,
    popularityRank: rank,
    genre,
    isFeaturing: /\b(feat(?:uring)?|ft\.?|with)\b/i.test(item.title) || (normalize(item.artistName ?? artist.name) !== normalize(artist.name) && normalize(item.artistName ?? "").includes(normalize(artist.name))),
  };
}

async function searchTracks(request: NextRequest, query: string) {
  const data = await catalogRequest(request, {
    action: "search", provider: "itunes", contentType: "Brani", query,
  });
  const entities = Array.isArray(data.entities) ? data.entities as CatalogEntity[] : [];
  return entities.map((entity, index) => entityToTrack(entity, index + 1)).filter((item): item is Track => item !== null);
}

type LyricsResponse = { plainLyrics?: string | null; syncedLyrics?: string | null };

const LANGUAGE_STOPWORDS: Record<string, string[]> = {
  Italiano: ["che","non","sono","per","con","una","della","del","il","lo","gli","come","ma","anche","questo","questa","mio","mia","tu","io","noi","sei","nel","alla","piu"],
  Inglese: ["the","you","and","that","with","for","are","your","this","was","but","not","all","when","what","from","have","love","know","baby","never","there","they","will","she","his","her"],
  Spagnolo: ["que","los","las","del","por","para","con","una","pero","como","estoy","eres","tengo","quiero","cuando","donde","todo","nunca","esta","este","sus","sin","muy","porque"],
  Francese: ["que","les","des","une","est","pas","dans","pour","avec","vous","nous","sur","mais","mon","ma","mes","elle","je","tu","suis","tout","comme","plus","quand"],
  Tedesco: ["und","der","die","das","nicht","ich","du","ist","mit","ein","eine","den","dem","mein","meine","wir","sie","auf","für","dass","wenn","wie","aber","doch"],
  Portoghese: ["que","não","uma","com","para","por","dos","das","você","voce","estou","meu","minha","mais","como","essa","esse","seu","sua","quando","onde","também","todo","tudo"],
};

function detectLyricsLanguage(lyrics: string): string | null {
  if (/[\\u3040-\\u30ff]/.test(lyrics)) return "Giapponese";
  if (/[\\uac00-\\ud7af]/.test(lyrics)) return "Coreano";
  const normalized = normalize(lyrics);
  const words = normalized.split(/\\s+/).filter(word => word.length > 1);
  if (words.length < 35) return null;
  const text = " " + words.join(" ") + " ";
  const scores = Object.entries(LANGUAGE_STOPWORDS).map(([language, terms]) => ({
    language,
    score: terms.reduce((total, term) => total + (text.match(new RegExp(" " + term + " ", "g")) ?? []).length, 0),
  })).sort((a, b) => b.score - a.score);
  const first = scores[0];
  const second = scores[1];
  if (!first || first.score < 4 || first.score - (second?.score ?? 0) < 2) return null;
  return first.language;
}

async function detectTrackLanguage(track: Track): Promise<string | null> {
  const params = new URLSearchParams({ track_name: track.title, artist_name: track.artistName });
  try {
    const response = await fetch("https://lrclib.net/api/get?" + params, {
      headers: { Accept: "application/json", "User-Agent": "Renqd/1.0 (https://renqd.app)" },
      next: { revalidate: 604800 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const lyrics = await response.json() as LyricsResponse;
    const source = lyrics.plainLyrics || lyrics.syncedLyrics?.replace(/\\[[0-9:.]+\\]/g, " ") || "";
    return source ? detectLyricsLanguage(source) : null;
  } catch {
    return null;
  }
}

async function filterTracksByLanguage(tracks: Track[], selectedLanguages: string[]): Promise<Track[]> {
  if (!selectedLanguages.length) return tracks;
  const candidates = [...tracks].sort((a, b) => a.popularityRank - b.popularityRank).slice(0, 120);
  const accepted = new Set(selectedLanguages);
  const results: Track[] = [];
  let cursor = 0;
  const workers = Array.from({ length: 5 }, async () => {
    while (cursor < candidates.length) {
      const index = cursor++;
      const track = candidates[index];
      const language = await detectTrackLanguage(track);
      if (language && accepted.has(language)) results.push(track);
    }
  });
  await Promise.all(workers);
  return results;
}

async function buildGuessTracks(request: NextRequest, config: Record<string, unknown>) {
  const categories = Array.isArray(config.categories) ? config.categories.filter((x): x is string => typeof x === "string") : [];
  const genres = Array.isArray(config.genres) ? config.genres.filter((x): x is string => typeof x === "string") : [];
  const languages = Array.isArray(config.languages) ? config.languages.filter((x): x is string => typeof x === "string") : [];
  const baseFilters = [
    typeof config.artist === "string" ? config.artist.trim() : "",
    typeof config.playlist === "string" ? config.playlist.trim() : "",
    typeof config.customCategory === "string" ? config.customCategory.trim() : "",
  ].filter(Boolean);
  const categoryOptions = categories.length ? categories : (baseFilters.length ? [""] : ["International Hits"]);
  const genreOptions = genres.length ? genres : [""];
  const languageOptions = languages.length ? languages : [""];
  const queries: string[] = [];
  for (const category of categoryOptions) {
    for (const genre of genreOptions) {
      for (const language of languageOptions) {
        const query = [
          CATEGORY_TERMS[category] ?? category,
          genre,
          LANGUAGE_TERMS[language] ?? language,
          ...baseFilters,
        ].filter(Boolean).join(" ").trim();
        if (query.length >= 2 && !queries.includes(query)) queries.push(query);
        if (queries.length >= 24) break;
      }
      if (queries.length >= 24) break;
    }
    if (queries.length >= 24) break;
  }
  const responses = await Promise.all(queries.map(query => searchTracks(request, query)));
  const unique = new Map<string, Track>();
  for (const response of responses) {
    for (const track of response) {
      const key = normalize(track.title) + "|" + normalize(track.artistName);
      if (!unique.has(key)) unique.set(key, track);
    }
  }
  const collected = [...unique.values()];
  // iTunes search terms are only hints. Enforce the selected language against
  // the actual lyrics before any track can become a question or a distractor.
  return filterTracksByLanguage(collected, languages);
}

async function buildTopFanTracks(request: NextRequest, artistNames: string[], includeFeaturing: boolean) {
  const result: Array<{ artist: { name: string; id: string }; tracks: Track[] }> = [];
  for (const requestedName of artistNames) {
    const search = await catalogRequest(request, {
      action: "search", provider: "itunes", contentType: "Artisti", query: requestedName,
    });
    const entities = Array.isArray(search.entities) ? search.entities as CatalogEntity[] : [];
    const wanted = normalize(requestedName);
    const artistEntity = entities.find(entity => normalize(entity.title) === wanted) ?? entities[0];
    if (!artistEntity?.payload || typeof artistEntity.payload.artistId !== "number") {
      throw new Error("Non ho trovato l'artista «" + requestedName + "» nel catalogo musicale.");
    }
    const artist = { name: artistEntity.title, id: String(artistEntity.payload.artistId) };
    const itemsResponse = await catalogRequest(request, {
      action: "items", provider: "itunes", contentType: "Discografia brani",
      payload: JSON.stringify(artistEntity.payload),
    });
    const items = Array.isArray(itemsResponse.items) ? itemsResponse.items as CatalogItem[] : [];
    const popularity = await searchTracks(request, artist.name);
    const ranked = new Map(popularity.map(track => [normalize(track.title), track]));
    const tracks = items.map((item, index) => { const match = ranked.get(normalize(item.title)); return itemToTrack(item, artist, match?.popularityRank ?? (50 + index), match?.genre); }).filter((item): item is Track => item !== null && (includeFeaturing || !item.isFeaturing));
    const distinct = new Map<string, Track>();
    for (const track of tracks) if (!distinct.has(track.id)) distinct.set(track.id, track);
    if (distinct.size < 5) throw new Error("La discografia disponibile per «" + artist.name + "» contiene meno di 5 anteprime utilizzabili.");
    result.push({ artist, tracks: [...distinct.values()] });
  }
  return result;
}

function makeQuestions(tracks: Track[], count: number, mode: string, config: Record<string, unknown>) {
  if (tracks.length < 4) throw new Error("Non ci sono abbastanza anteprime musicali per creare le quattro opzioni.");
  const difficultySetting = typeof config.difficulty === "string" ? config.difficulty : "Medium";
  const used = new Set<string>();
  const questions = [];
  const ordered = shuffle(tracks);
  for (let index = 0; index < count; index++) {
    let difficulty = difficultySetting;
    if (mode === "TOP_FAN" && difficultySetting === "Random") difficulty = shuffle(["Easy", "Medium", "Hard"])[0];
    let pool = difficultyPool(ordered, difficulty);
    if (pool.length < 4) pool = ordered;
    const candidates = pool.filter(track => !used.has(track.id));
    const fallback = ordered.filter(track => !used.has(track.id));
    const available = candidates.length >= 4 ? candidates : fallback;
    if (!available.length) break;
    const correct = available[index % available.length];
    used.add(correct.id);
    const distractors = shuffle(ordered.filter(track => track.id !== correct.id)).slice(0, 3);
    const choices = shuffle([correct, ...distractors]).map(track => ({
      id: track.id,
      title: track.title,
      artist: track.artistName,
    }));
    questions.push({
      id: randomUUID(),
      title: correct.title,
      artistName: correct.artistName,
      artistId: correct.artistId,
      artworkUrl: correct.artworkUrl,
      previewUrl: correct.previewUrl,
      appleMusicUrl: correct.appleMusicUrl,
      spotifyUrl: correct.spotifyUrl,
      previewStart: "BEGINNING",
      previewLimitSeconds: 30,
      timerSeconds: timerFor(mode, difficulty, config),
      difficulty,
      popularityRank: correct.popularityRank,
      genre: correct.genre,
      correctChoiceId: correct.id,
      choices,
    });
  }
  if (questions.length < count) throw new Error("Il catalogo offre solo " + questions.length + " brani distinti con anteprima per questi filtri. Riduci il numero di domande o amplia la selezione.");
  return questions;
}

async function buildQuestions(request: NextRequest, mode: string, config: Record<string, unknown>) {
  const count = questionCount(config);
  if (mode === "GUESS_THE_SONG") {
    const tracks = await buildGuessTracks(request, config);
    const selectedLanguages = Array.isArray(config.languages) ? config.languages.filter((x): x is string => typeof x === "string") : [];
    if (selectedLanguages.length && tracks.length < count) {
      throw new Error("Non ho trovato abbastanza brani con lingua verificata per creare questa playlist. Alcuni brani non hanno testi disponibili o la lingua non è riconoscibile: prova a ridurre le domande o ad ampliare i contenuti.");
    }
    const difficulty = typeof config.difficulty === "string" ? config.difficulty : "Medium";
    const pool = difficultyPool(tracks, difficulty);
    return makeQuestions(pool.length >= 5 ? pool : tracks, count, mode, config);
  }
  const rawArtists = Array.isArray(config.artists) ? config.artists.filter((x): x is string => typeof x === "string") : [];
  const artists = [...new Set(rawArtists.map(name => name.trim()).filter(Boolean))].slice(0, 8);
  if (!artists.length) throw new Error("Inserisci almeno un artista per la modalità Top Fan.");
  const discographies = await buildTopFanTracks(request, artists, config.includeFeaturing !== false);
  const perArtist = Math.floor(count / discographies.length);
  const remainder = count % discographies.length;
  const tracks: Track[] = [];
  for (let index = 0; index < discographies.length; index++) {
    const entry = discographies[index];
    const wanted = perArtist + (index < remainder ? 1 : 0);
    const difficulty = typeof config.difficulty === "string" ? config.difficulty : "Random";
    const selectedDifficulty = difficulty === "Random" ? "Random" : difficulty;
    const pool = selectedDifficulty === "Random"
      ? entry.tracks
      : difficultyPool(entry.tracks, selectedDifficulty);
    const selected = shuffle(pool.length >= wanted ? pool : entry.tracks).slice(0, wanted);
    if (selected.length < wanted) throw new Error("Non ci sono abbastanza brani distinti per distribuire equamente le domande tra gli artisti selezionati.");
    tracks.push(...selected);
  }
  const questions = makeQuestions(tracks, tracks.length, mode, config);
  return questions;
}

async function getAccess() {
  const supabase = await createClient();
  const { user, status } = await getAccountAccess(supabase);
  if (!user) return { supabase, user: null, response: NextResponse.json({ error: "Devi accedere a Renqd." }, { status: 401 }) };
  if (status !== "APPROVED") return { supabase, user: null, response: NextResponse.json({ error: "Il tuo account non è ancora abilitato." }, { status: 403 }) };
  return { supabase, user, response: null };
}

export async function GET(request: NextRequest) {
  const { supabase, response } = await getAccess();
  if (response) return response;
  const params = request.nextUrl.searchParams;
  const action = params.get("action");
  const id = params.get("id");
  let rpc: string;
  let args: Record<string, unknown> = {};
  if (action === "state" && id) { rpc = "renqd_soundcheck_get_state"; args = { p_session_id: id }; }
  else if (action === "lobbies") rpc = "renqd_soundcheck_list_lobbies";
  else if (action === "challenges") rpc = "renqd_soundcheck_list_challenges";
  else if (action === "badges") rpc = "renqd_soundcheck_get_my_badges";
  else if (action === "stats") rpc = "renqd_soundcheck_get_my_stats";
  else if (action === "profileBadges" && params.get("username")) {
    const { data, error } = await supabase.rpc("renqd_soundcheck_get_profile_badges", { p_username: params.get("username") } as never);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, data });
  }
  else if (action === "searchUsers" && params.get("q")) {
    const query = params.get("q")!.trim().replace(/^@/, "").slice(0, 30);
    if (query.length < 2) return NextResponse.json({ ok: true, data: [] });
    const { data, error } = await supabase.rpc("renqd_soundcheck_search_users", { p_query: query } as never);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, data: data ?? [] });
  }
  else if (action === "invites") {
    const { data, error } = await supabase.rpc("renqd_soundcheck_list_my_invites");
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, data: data ?? [] });
  }
  else if (action === "artistSearch" && params.get("q")) {
    const query = params.get("q")!.trim().slice(0, 80);
    if (query.length < 2) return NextResponse.json({ ok: true, data: [] });
    const data = await catalogRequest(request, { action: "search", provider: "itunes", contentType: "Artisti", query });
    const entities = Array.isArray(data.entities) ? data.entities as CatalogEntity[] : [];
    return NextResponse.json({ ok: true, data: entities.slice(0, 12).map(entity => ({ id: String(entity.payload?.artistId ?? entity.id), name: entity.title, genre: entity.subtitle ?? "Artista" })) });
  }
  else if (action === "popularArtists") {
    const data = await catalogRequest(request, { action: "search", provider: "itunes", contentType: "Artisti", query: "pop music" });
    const entities = Array.isArray(data.entities) ? data.entities as CatalogEntity[] : [];
    return NextResponse.json({ ok: true, data: entities.slice(0, 20).map(entity => ({ id: String(entity.payload?.artistId ?? entity.id), name: entity.title, genre: entity.subtitle ?? "Artista" })) });
  }
  else return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
  const { data, error } = await supabase.rpc(rpc, args as never);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, data });
}

export async function POST(request: NextRequest) {
  const { supabase, user, response } = await getAccess();
  if (response) return response;
  if (!user) return NextResponse.json({ error: "Devi accedere a Renqd." }, { status: 401 });
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: "Corpo della richiesta non valido." }, { status: 400 }); }
  const action = body.action;
  try {
    if (action === "create") {
      const mode = body.mode === "TOP_FAN" ? "TOP_FAN" : "GUESS_THE_SONG";
      const gameType = ["BATTLE_ROYALE", "PARALLEL_PLAY"].includes(String(body.gameType)) ? String(body.gameType) : "SOLO";
      const config = body.config && typeof body.config === "object" ? body.config as Record<string, unknown> : {};
      const questions = await buildQuestions(request, mode, config);
      const serviceRole = createServiceRoleClient();
      const { data, error } = await serviceRole.rpc("renqd_soundcheck_create_session", {
        p_owner_id: user.id, p_mode: mode, p_game_type: gameType, p_config: config, p_questions: questions,
      } as never);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, data });
    }
    if (action === "invite") {
      const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
      const username = typeof body.username === "string" ? body.username.trim().replace(/^@/, "") : "";
      if (!sessionId || !username) return NextResponse.json({ error: "Indica una lobby e uno username valido." }, { status: 400 });
      const { data, error } = await supabase.rpc("renqd_soundcheck_invite_user", { p_session_id: sessionId, p_username: username } as never);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, data });
    }
    if (action === "respondInvite") {
      const inviteId = typeof body.inviteId === "string" ? body.inviteId : "";
      if (!inviteId || typeof body.accept !== "boolean") return NextResponse.json({ error: "Risposta all'invito non valida." }, { status: 400 });
      const { data, error } = await supabase.rpc("renqd_soundcheck_respond_invite", { p_invite_id: inviteId, p_accept: body.accept } as never);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, data });
    }
    const id = typeof body.sessionId === "string" ? body.sessionId : "";
    if (!id) return NextResponse.json({ error: "Sessione non specificata." }, { status: 400 });
    const rpcActions: Record<string, { name: string; args: Record<string, unknown> }> = {
      join: { name: "renqd_soundcheck_join_session", args: { p_session_id: id } },
      start: { name: "renqd_soundcheck_start_session", args: { p_session_id: id } },
      answer: { name: "renqd_soundcheck_answer", args: { p_session_id: id, p_choice_id: String(body.choiceId ?? ""), p_action: "ANSWER" } },
      answerText: { name: "renqd_soundcheck_answer_text", args: { p_session_id: id, p_answer: String(body.answer ?? "").slice(0, 240) } },
      skip: { name: "renqd_soundcheck_answer", args: { p_session_id: id, p_choice_id: "", p_action: "SKIP" } },
      cancel: { name: "renqd_soundcheck_cancel_session", args: { p_session_id: id } },
      leave: { name: "renqd_soundcheck_leave_session", args: { p_session_id: id } },
    };
    if (action === "saveChallenge") {
      const { data, error } = await supabase.rpc("renqd_soundcheck_save_challenge", {
        p_name: String(body.name ?? ""), p_mode: body.mode === "TOP_FAN" ? "TOP_FAN" : "GUESS_THE_SONG",
        p_config: body.config && typeof body.config === "object" ? body.config : {},
      } as never);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, data });
    }
    const selected = rpcActions[String(action)];
    if (!selected) return NextResponse.json({ error: "Azione non valida." }, { status: 400 });
    const { data, error } = await supabase.rpc(selected.name, selected.args as never);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Non è stato possibile completare l'operazione.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
