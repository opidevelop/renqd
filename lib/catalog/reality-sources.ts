export type WikiSource = "wikipedia" | "fandom";

export type RealityContestant = {
  id: string;
  title: string;
  subtitle: string;
  sourceUrl: string;
  sourceProvider: WikiSource;
  sourcePageTitle: string;
  seasonNumbers: number[];
  imageUrl?: string;
  canonicalPersonId?: string;
};

type WikiSearchResponse = {
  query?: { search?: Array<{ title: string }> };
};
type WikiSection = { index: string; line: string; level?: number };
type WikiParseResponse = {
  parse?: {
    title?: string;
    text?: { "*": string };
    sections?: WikiSection[];
  };
};
type WikiImageResponse = {
  query?: {
    pages?: Record<string, { title?: string; thumbnail?: { source?: string } }>;
  };
};

const WIKIS: Record<WikiSource, string> = {
  wikipedia: "https://it.wikipedia.org/w/api.php",
  fandom: "https://bigbrother.fandom.com/api.php",
};

const SEASON_ORDINALS: Record<string, number> = {
  prima: 1, primo: 1, first: 1,
  seconda: 2, secondo: 2, second: 2,
  terza: 3, terzo: 3, third: 3,
  quarta: 4, quarto: 4, fourth: 4,
  quinta: 5, quinto: 5, fifth: 5,
  sesta: 6, sesto: 6, sixth: 6,
  settima: 7, settimo: 7, seventh: 7,
  ottava: 8, ottavo: 8, eighth: 8,
  nona: 9, nono: 9, ninth: 9,
  decima: 10, decimo: 10, tenth: 10,
  undicesima: 11, undicesimo: 11, eleventh: 11,
  dodicesima: 12, dodicesimo: 12, twelfth: 12,
};

const NAME_HEADER = /^(nome(?: e cognome)?|nome del concorrente|nome del partecipante|concorrente|concorrenti|partecipante|partecipanti|naufrago|naufraga|naufraghi|naufraghe|castaway|castaways|contestant|contestants|housemate|housemates|player|players|queen|queens|survivor|name)$/i;
const NON_PERSON_PAGE = /^(file|immagine|category|categoria|template|special|help|wikipedia|portale|list of|elenco di|lista di|contestants appearing|list of contestants appearing)/i;
const NON_CONTESTANT_LINK = /(?:other reality series|reality series\/|list of contestants appearing|elenco concorrenti di altri)/i;

export function normalizeRealityText(value: string) {
  return value.normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function decodeHtml(value: string) {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_match, number: string) => String.fromCodePoint(Number(number)))
    .replace(/&#x([0-9a-f]+);/gi, (_match, number: string) => String.fromCodePoint(parseInt(number, 16)));
}

function htmlText(value: string) {
  return decodeHtml(value
    .replace(/<(?:sup|style|script)\b[^>]*>[\s\S]*?<\/(?:sup|style|script)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " "))
    .trim();
}

function wikiTitleFromHref(href: string) {
  const decodedHref = decodeHtml(href);
  const wikiPath = decodedHref.match(/\/wiki\/([^?#]+)/i);
  const queryTitle = decodedHref.match(/[?&]title=([^&#]+)/i);
  const raw = wikiPath?.[1] ?? queryTitle?.[1];
  if (!raw) return "";
  try {
    return decodeURIComponent(raw).replace(/_/g, " ").trim();
  } catch {
    return raw.replace(/_/g, " ").trim();
  }
}

function extractCellLinks(html: string) {
  const links: Array<{ title: string; label: string }> = [];
  for (const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const attributes = match[1] ?? "";
    const href = attributes.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const title = wikiTitleFromHref(href?.[1] ?? href?.[2] ?? href?.[3] ?? "");
    const label = htmlText(match[2] ?? "");
    if (!title || !label || NON_PERSON_PAGE.test(title) || NON_CONTESTANT_LINK.test(title.toLowerCase())) continue;
    if (/^(file|category|categoria|template|special|help|wikipedia|portale):/i.test(title)) continue;
    if (/^(bandiera|flag|italia|italy|francia|france|spagna|spain|stati uniti|united states)$/i.test(label)) continue;
    links.push({ title, label });
  }
  return links;
}

function isPlausibleContestantName(value: string) {
  const text = value.replace(/\[[^\]]*\]/g, "").replace(/\([^)]*\)/g, " ").trim();
  const normalized = normalizeRealityText(text);
  if (!normalized || normalized.length < 2 || normalized.length > 90 || /^\d+(?:[.,]\d+)?$/.test(normalized) || /[0-9%]/.test(text)) return false;
  if (/[,;&|]/.test(text) || /\b(?:and|e)\b/i.test(normalized)) return false;
  if (NON_PERSON_PAGE.test(text) || NON_CONTESTANT_LINK.test(normalized)) return false;
  if (/^(concorrenti?|partecipanti?|cast|nome|ruolo|posizione|classifica|eliminat[oi]|vincitor[ei]|finalist[ei]|ospit[ei]|giuria|giudici|traditor[ei]|leal[ei]|faithfuls?|traitors?|stato|profession[ei]|conduttor[ei]|presentator[ei]|opinionist[ei]|notizia|news|percentuale|percent|percentage|outcome|esito|status|player status|player|players|rank|ranking|team|teams|gruppo|squadra)$/i.test(normalized)) return false;
  if (/^(conduttor|presentator|opinionist|inviat|giudic|speaker|voice|voce narrante|host)\b/i.test(normalized)) return false;
  return true;
}

type ParsedCell = { tag: string; html: string; text: string };
type ParsedRow = { cells: ParsedCell[] };

function parseRows(tableHtml: string): ParsedRow[] {
  return [...tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((rowMatch) => ({
    cells: [...(rowMatch[1] ?? "").matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((cellMatch) => ({
      tag: (cellMatch[1] ?? "").toLowerCase(),
      html: cellMatch[2] ?? "",
      text: htmlText(cellMatch[2] ?? ""),
    })),
  }));
}

function contestantFromLink(
  link: { title: string; label: string },
  showTitle: string,
  source: WikiSource,
  sourceUrl: string,
  seasonNumber?: number,
): RealityContestant | null {
  const title = link.title.replace(/_/g, " ").trim();
  const label = link.label.replace(/\[[^\]]*\]/g, "").trim();
  if (/[,;&|]/.test(label) || /\b(?:and|e)\b/i.test(normalizeRealityText(label))) return null;
  const name = isPlausibleContestantName(label) && normalizeRealityText(label) === normalizeRealityText(title) ? label : title;
  if (!isPlausibleContestantName(name) || !isPlausibleContestantName(title)) return null;
  const key = normalizeRealityText(title);
  if (!key) return null;
  return {
    id: "wiki-" + source + "-" + normalizeRealityText(showTitle).replace(/\s+/g, "-") + "-" + key.replace(/\s+/g, "-"),
    title: name,
    subtitle: seasonNumber ? showTitle + " · Stagione " + seasonNumber : showTitle,
    sourceUrl,
    sourceProvider: source,
    sourcePageTitle: title,
    seasonNumbers: seasonNumber ? [seasonNumber] : [],
  };
}

function rowPerson(
  row: ParsedRow,
  showTitle: string,
  source: WikiSource,
  sourceUrl: string,
  seasonNumber: number | undefined,
  nameColumnIndex: number,
) {
  for (const index of [nameColumnIndex, nameColumnIndex + 1]) {
    const cell = row.cells[index];
    if (!cell || !cell.text) continue;
    const links = extractCellLinks(cell.html);
    const uniqueLinks = [...new Map(links.map((link) => [normalizeRealityText(link.title), link])).values()];
    if (uniqueLinks.length !== 1) continue;
    const person = contestantFromLink(uniqueLinks[0], showTitle, source, sourceUrl, seasonNumber);
    if (person) return person;
  }
  return null;
}

export function parseRealityContestantsFromHtml(
  html: string,
  showTitle: string,
  source: WikiSource,
  sourceUrl: string,
  seasonNumber?: number,
): RealityContestant[] {
  const found: RealityContestant[] = [];
  const tables = [...html.matchAll(/<table\b([^>]*)>([\s\S]*?)<\/table>/gi)];
  for (const table of tables) {
    const rows = parseRows(table[2] ?? "");
    const headerIndex = rows.findIndex((row) => row.cells.some((cell) =>
      cell.tag === "th" || NAME_HEADER.test(cell.text.trim()),
    ));
    if (headerIndex < 0) continue;
    const nameColumnIndex = rows[headerIndex].cells.findIndex((cell) =>
      NAME_HEADER.test(cell.text.trim()),
    );
    if (nameColumnIndex < 0) continue;
    const candidates = rows.slice(headerIndex + 1)
      .filter((row) => !row.cells.every((cell) => cell.tag === "th"))
      .map((row) => rowPerson(row, showTitle, source, sourceUrl, seasonNumber, nameColumnIndex))
      .filter((person): person is RealityContestant => person !== null);
    if (candidates.length > 0) found.push(...candidates);
  }

  for (const listMatch of html.matchAll(/<(?:ul|ol)\b[^>]*>([\s\S]*?)<\/(?:ul|ol)>/gi)) {
    const entries = [...(listMatch[1] ?? "").matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)];
    const candidates: RealityContestant[] = [];
    for (const entry of entries) {
      const links = extractCellLinks(entry[1] ?? "");
      if (links.length !== 1) continue;
      const person = contestantFromLink(links[0], showTitle, source, sourceUrl, seasonNumber);
      if (person) candidates.push(person);
    }
    if (candidates.length >= 2) found.push(...candidates);
  }

  const unique = new Map<string, RealityContestant>();
  for (const person of found) {
    const key = person.canonicalPersonId ?? normalizeRealityText(person.sourcePageTitle);
    if (!unique.has(key)) unique.set(key, person);
  }
  return [...unique.values()];
}

export function extractRealitySeasonNumber(heading: string, showTitle: string): number | null {
  const normalized = normalizeRealityText(heading);
  const show = normalizeRealityText(showTitle);
  const explicit = normalized.match(/(?:stagione|edizione|season)\s*(?:numero\s*)?(\d{1,2})\b/)
    ?? normalized.match(/\b(\d{1,2})\s*(?:edizione|stagione|season)\b/);
  if (explicit) { const number = Number(explicit[1]); return number >= 1 && number <= 100 ? number : null; }

  for (const [ordinal, number] of Object.entries(SEASON_ORDINALS)) {
    if (new RegExp("\\b" + ordinal + "\\b").test(normalized)) return number;
  }

  if (show && normalized.startsWith(show + " ")) {
    const suffix = normalized.slice(show.length + 1);
    const number = suffix.match(/^(\d{1,2})(?:\s|$)/);
    if (number) { const value = Number(number[1]); return value >= 1 && value <= 100 ? value : null; }
  }
  return null;
}

function sourcePageUrl(source: WikiSource, title: string) {
  const base = source === "wikipedia"
    ? "https://it.wikipedia.org/wiki/"
    : "https://bigbrother.fandom.com/wiki/";
  return base + encodeURIComponent(title.replace(/ /g, "_"));
}

async function wikiRequest<T>(endpoint: string, params: Record<string, string>): Promise<T> {
  const url = new URL(endpoint);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "Renqd/1.0 (reality catalog; attribution: https://renqd.app/attributions)",
    },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Wiki provider returned " + response.status);
  return response.json() as Promise<T>;
}

async function parsePage(source: WikiSource, title: string, section?: string) {
  const params: Record<string, string> = {
    action: "parse",
    page: title,
    prop: section ? "text" : "text|sections",
    format: "json",
  };
  if (section) params.section = section;
  return wikiRequest<WikiParseResponse>(WIKIS[source], params);
}

export function sectionIsContestants(line: string) {
  return /concorrent|partecipant|naufrag|housemate|contestant|cast|queens?/i.test(line);
}

export function getSeasonContentSections(
  sections: Array<{ index: string; line: string; level?: number }>,
  sectionIndex: string,
) {
  const sectionPosition = sections.findIndex((section) => section.index === sectionIndex);
  if (sectionPosition < 0) return [];
  const section = sections[sectionPosition];
  const childSections: Array<{ index: string; line: string; level?: number }> = [];
  for (const child of sections.slice(sectionPosition + 1)) {
    if (typeof section.level === "number" && typeof child.level === "number" && child.level <= section.level) break;
    childSections.push(child);
  }
  return childSections.length ? childSections : [section];
}

export function isRelevantPageTitle(title: string, showTitle: string, seasonNumber?: number) {
  const normalizedTitle = normalizeRealityText(title);
  const normalizedShow = normalizeRealityText(showTitle);
  if (!normalizedTitle || !normalizedShow) return false;
  if (NON_PERSON_PAGE.test(title) || NON_CONTESTANT_LINK.test(normalizedTitle)) return false;
  const showWords = normalizedShow.split(" ").filter((word) => word.length > 1);
  if (!showWords.every((word) => normalizedTitle.includes(word))) return false;
  if (seasonNumber !== undefined) {
    return extractRealitySeasonNumber(title, showTitle) === seasonNumber
      || normalizedTitle === normalizedShow;
  }
  // In all-seasons mode, dedicated edition pages are valid results too.
  return true;
}

function deduplicateContestants(items: RealityContestant[]) {
  const unique = new Map<string, RealityContestant>();
  for (const item of items) {
    const key = item.canonicalPersonId ?? normalizeRealityText(item.sourcePageTitle);
    const existing = unique.get(key);
    if (!existing) {
      unique.set(key, { ...item, seasonNumbers: [...new Set(item.seasonNumbers)] });
    } else {
      existing.seasonNumbers = [...new Set([...existing.seasonNumbers, ...item.seasonNumbers])].sort((a, b) => a - b);
    }
  }
  return [...unique.values()].map((item) => ({
    ...item,
    subtitle: item.seasonNumbers.length
      ? item.title + " · " + item.seasonNumbers.map((number) => "S" + number).join(", ")
      : item.title,
  }));
}

async function loadSectionHtml(source: WikiSource, pageTitle: string, sectionIndex: string) {
  const result = await parsePage(source, pageTitle, sectionIndex);
  return result.parse?.text?.["*"] ?? "";
}

async function loadPageContestants(
  source: WikiSource,
  pageTitle: string,
  showTitle: string,
  seasonNumber?: number,
): Promise<RealityContestant[]> {
  const parsed = await parsePage(source, pageTitle);
  const page = parsed.parse;
  if (!page) return [];
  const pageUrl = sourcePageUrl(source, page.title ?? pageTitle);
  const sections = page.sections ?? [];
  const results: RealityContestant[] = [];

  if (seasonNumber !== undefined) {
    const seasonSections = sections.filter((section) =>
      extractRealitySeasonNumber(section.line, showTitle) === seasonNumber,
    );
    if (seasonSections.length) {
      for (const section of seasonSections) {
        for (const target of getSeasonContentSections(sections, section.index)) {
          const html = await loadSectionHtml(source, page.title ?? pageTitle, target.index);
          results.push(...parseRealityContestantsFromHtml(html, showTitle, source, pageUrl, seasonNumber));
        }
      }
    } else if (extractRealitySeasonNumber(page.title ?? pageTitle, showTitle) === seasonNumber) {
      // Inspect every subsection: the roster heading and column labels vary by show.
      for (const section of sections) {
        const html = await loadSectionHtml(source, page.title ?? pageTitle, section.index);
        results.push(...parseRealityContestantsFromHtml(html, showTitle, source, pageUrl, seasonNumber));
      }
      if (!results.length) {
        results.push(...parseRealityContestantsFromHtml(page.text?.["*"] ?? "", showTitle, source, pageUrl, seasonNumber));
      }
    }
    return deduplicateContestants(results);
  }

  const seasonSections = sections.filter((section) =>
    extractRealitySeasonNumber(section.line, showTitle) !== null,
  );
  if (seasonSections.length) {
    for (const section of seasonSections) {
      const number = extractRealitySeasonNumber(section.line, showTitle);
      for (const target of getSeasonContentSections(sections, section.index)) {
        const html = await loadSectionHtml(source, page.title ?? pageTitle, target.index);
        results.push(...parseRealityContestantsFromHtml(html, showTitle, source, pageUrl, number ?? undefined));
      }
    }
  }

  if (!results.length) {
    for (const section of sections) {
      const html = await loadSectionHtml(source, page.title ?? pageTitle, section.index);
      results.push(...parseRealityContestantsFromHtml(html, showTitle, source, pageUrl));
    }
  }

  if (!results.length) {
    results.push(...parseRealityContestantsFromHtml(page.text?.["*"] ?? "", showTitle, source, pageUrl));
  }
  return deduplicateContestants(results);
}

async function findPages(source: WikiSource, query: string) {
  const result = await wikiRequest<WikiSearchResponse>(WIKIS[source], {
    action: "query",
    list: "search",
    srsearch: query,
    srnamespace: "0",
    srlimit: "50",
    format: "json",
  });
  return result.query?.search?.map((item) => item.title) ?? [];
}

async function attachWikipediaImages(items: RealityContestant[]) {
  const output = items.map((item) => ({ ...item }));
  const wikipediaItems = output.filter((item) => item.sourceProvider === "wikipedia");
  for (let index = 0; index < wikipediaItems.length; index += 50) {
    const batch = wikipediaItems.slice(index, index + 50);
    try {
      const response = await wikiRequest<WikiImageResponse>(WIKIS.wikipedia, {
        action: "query",
        titles: batch.map((item) => item.sourcePageTitle).join("|"),
        prop: "pageimages",
        piprop: "thumbnail",
        pithumbsize: "500",
        format: "json",
      });
      const byTitle = new Map<string, string>();
      for (const page of Object.values(response.query?.pages ?? {})) {
        if (page.title && page.thumbnail?.source) {
          byTitle.set(normalizeRealityText(page.title), page.thumbnail.source);
        }
      }
      for (const item of batch) {
        item.imageUrl = byTitle.get(normalizeRealityText(item.sourcePageTitle));
      }
    } catch {
      // Images are optional; the route also attempts a verified TMDB person match.
    }
  }
  return output;
}

function seasonOrdinal(seasonNumber: number) {
  return Object.entries(SEASON_ORDINALS).find(([, number]) => number === seasonNumber)?.[0] ?? String(seasonNumber);
}

export function seasonPageTitleCandidates(showTitle: string, seasonNumber: number) {
  const ordinal = seasonOrdinal(seasonNumber);
  return [
    showTitle + " (" + ordinal + " edizione)",
    showTitle + " (" + seasonNumber + "ª edizione)",
    showTitle + " " + ordinal + " edizione",
    showTitle + " " + seasonNumber + " edizione",
  ];
}

function seasonQueries(showTitle: string, seasonNumber: number) {
  const ordinal = seasonOrdinal(seasonNumber);
  return [
    showTitle + " " + ordinal + " edizione concorrenti",
    showTitle + " " + seasonNumber + " edizione concorrenti",
    showTitle + " stagione " + seasonNumber + " concorrenti",
    showTitle + " " + seasonNumber + " concorrenti cast",
  ];
}

function allSeasonQueries(showTitle: string) {
  return [
    showTitle,
    showTitle + " concorrenti",
    showTitle + " edizione concorrenti",
    showTitle + " edizioni",
    showTitle + " (prima edizione)",
    showTitle + " (seconda edizione)",
    showTitle + " (terza edizione)",
    showTitle + " (quarta edizione)",
    showTitle + " (quinta edizione)",
    showTitle + " (sesta edizione)",
    showTitle + " (settima edizione)",
    showTitle + " (ottava edizione)",
    showTitle + " (nona edizione)",
    showTitle + " (decima edizione)",
    showTitle + " (undicesima edizione)",
    showTitle + " (dodicesima edizione)",
  ];
}

function formatContestantSubtitles(items: RealityContestant[], showTitle: string, seasonNumber?: number) {
  return items.map((item) => ({
    ...item,
    subtitle: seasonNumber !== undefined
      ? showTitle + " · Stagione " + seasonNumber
      : item.seasonNumbers.length
        ? showTitle + " · " + item.seasonNumbers.map((number) => "S" + number).join(", ")
        : showTitle,
  }));
}

export async function loadRealityContestants(showTitle: string, seasonNumber?: number) {
  // Wikipedia is the resilient fallback when the Fandom catalog cannot provide a usable cast.
  for (const source of ["wikipedia"] as const) {
    const candidates = new Map<string, number>();

    if (seasonNumber !== undefined) {
      // Probe the canonical per-edition Wikipedia titles first. The overview page
      // is deliberately not allowed to satisfy a request for a different season.
      for (const title of seasonPageTitleCandidates(showTitle, seasonNumber)) {
        candidates.set(title, 120);
      }
      for (const query of seasonQueries(showTitle, seasonNumber)) {
        try {
          for (const title of await findPages(source, query)) {
            // The exact overview page may contain a dedicated section for
            // this season even when its own title has no season number.
            if (isRelevantPageTitle(title, showTitle, seasonNumber)) {
              candidates.set(title, Math.max(candidates.get(title) ?? 0, 100));
            }
          }
        } catch {
          console.warn("[reality-catalog] Wikipedia season search failed", {showTitle,query,seasonNumber});
          // Continue with the next query/provider.
        }
      }
    } else {
      for (const query of allSeasonQueries(showTitle)) {
        try {
          for (const title of await findPages(source, query)) {
            if (!isRelevantPageTitle(title, showTitle)) continue;
            const season = extractRealitySeasonNumber(title, showTitle);
            // Prefer dedicated edition pages. The overview is only a fallback
            // for shows whose source does not publish per-season pages.
            candidates.set(title, Math.max(candidates.get(title) ?? 0, season === null ? 10 : 100 + season));
          }
        } catch {
          console.warn("[reality-catalog] Wikipedia show search failed", {showTitle,query});
          // Continue with the next query/provider.
        }
      }
    }

    const hasDedicatedEditionPages = seasonNumber === undefined
      && [...candidates.keys()].some((title) => extractRealitySeasonNumber(title, showTitle) !== null);
    const rankedPages = [...candidates.entries()].sort((a, b) => b[1] - a[1]);
    const collected: RealityContestant[] = [];
    for (const [title] of rankedPages) {
      if (hasDedicatedEditionPages && extractRealitySeasonNumber(title, showTitle) === null) continue;
      try {
        const items = await loadPageContestants(source, title, showTitle, seasonNumber);
        if (items.length > 0) collected.push(...items);
      } catch {
        console.warn("[reality-catalog] Wikipedia cast page failed", {showTitle,seasonNumber,pageTitle:title});
        // One unavailable or malformed edition must not prevent other editions loading.
      }
    }

    const unique = deduplicateContestants(collected);
    if (unique.length > 0) {
      const enriched = source === "wikipedia" ? await attachWikipediaImages(unique) : unique;
      return formatContestantSubtitles(enriched, showTitle, seasonNumber);
    }
  }
  return [];
}
