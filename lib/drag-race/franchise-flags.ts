export const FRANCHISE_FLAGS: Record<string,string> = {
  US:"🇺🇸",AS:"🇺🇸",UK:"🇬🇧",UKVTW:"🌍",DE:"🇩🇪",FR:"🇫🇷",NL:"🇳🇱",BE:"🇧🇪",SE:"🇸🇪",ES:"🇪🇸",ESAS:"🇪🇸",GAS:"🌍",CA:"🇨🇦",CVTW:"🌍",CAS:"🇨🇦",DU:"🇦🇺🇳🇿",TH:"🇹🇭",PH:"🇵🇭",PHSR:"🇵🇭",IT:"🇮🇹",BR:"🇧🇷",MX:"🇲🇽",FRAS:"🇫🇷"
};

function countryCodeToFlag(code: string): string {
  return String.fromCodePoint(...code.toUpperCase().split("").map(char => 127397 + char.charCodeAt(0)));
}

export function resolveFranchiseFlag(flag?: string | null, franchiseCode?: string | null): string {
  const code = franchiseCode?.trim().toUpperCase() ?? "";
  if (code && FRANCHISE_FLAGS[code]) return FRANCHISE_FLAGS[code];

  const value = flag?.trim() ?? "";
  if (!value) return "🌍";
  const emoji = value.match(/[\u{1F1E6}-\u{1F1FF}]{2}|[\u{1F300}-\u{1FAFF}](?:\u{FE0F}|\u{E0100})?/gu);\n  if (emoji?.length) return emoji.join("");

  const normalized = value.toUpperCase();
  if (FRANCHISE_FLAGS[normalized]) return FRANCHISE_FLAGS[normalized];
  if (/^[A-Z]{2}$/.test(normalized)) return countryCodeToFlag(normalized);
  return "🌍";
}
