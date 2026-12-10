export type RenqParticipation = "solo" | "collaborative" | "competitive";
export type RenqResultVisibility = "LIVE" | "REVEAL";
export type RenqAccess = "public" | "private";

export type NormalizedRenqPublication = {
  participation: RenqParticipation;
  isMultiplayer: boolean;
  visibility: RenqResultVisibility;
  access: RenqAccess;
};

/**
 * Keep result presentation and public access as separate axes.
 * Multiplayer sessions are always reveal-based and private to participants.
 */
export function normalizeRenqPublication(input: {
  participation: unknown;
  visibility: unknown;
  access: unknown;
}): NormalizedRenqPublication | null {
  const participation = input.participation;
  const visibility = input.visibility;
  const access = input.access;

  if (participation !== "solo" && participation !== "collaborative" && participation !== "competitive") return null;
  if (visibility !== "live" && visibility !== "reveal") return null;
  if (access !== "public" && access !== "private") return null;

  const isMultiplayer = participation !== "solo";
  return {
    participation,
    isMultiplayer,
    visibility: isMultiplayer || visibility === "reveal" ? "REVEAL" : "LIVE",
    access: isMultiplayer ? "private" : access,
  };
}

export function isPubliclyAccessibleRenq(input: {
  status: unknown;
  visibility: unknown;
  access: unknown;
  hiddenAt?: unknown;
  deletedAt?: unknown;
  ownerProfilePrivate?: unknown;
}): boolean {
  return input.status === "COMPLETED"
    && (input.visibility === "LIVE" || input.visibility === "REVEAL")
    && input.access !== "private"
    && !input.hiddenAt
    && !input.deletedAt
    && input.ownerProfilePrivate === false;
}
