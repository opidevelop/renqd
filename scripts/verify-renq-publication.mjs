import assert from "node:assert/strict";
import { normalizeRenqPublication, isPubliclyAccessibleRenq } from "../lib/renq-publication.ts";

for (const visibility of ["live", "reveal"]) {
  for (const access of ["public", "private"]) {
    const solo = normalizeRenqPublication({ participation: "solo", visibility, access });
    assert.ok(solo);
    assert.equal(solo.isMultiplayer, false);
    assert.equal(solo.visibility, visibility === "live" ? "LIVE" : "REVEAL");
    assert.equal(solo.access, access);

    for (const participation of ["collaborative", "competitive"]) {
      const multiplayer = normalizeRenqPublication({ participation, visibility, access });
      assert.ok(multiplayer);
      assert.equal(multiplayer.isMultiplayer, true);
      assert.equal(multiplayer.visibility, "REVEAL");
      assert.equal(multiplayer.access, "private");
    }
  }
}

assert.equal(normalizeRenqPublication({ participation: "invalid", visibility: "live", access: "public" }), null);
assert.equal(normalizeRenqPublication({ participation: "solo", visibility: "invalid", access: "public" }), null);
assert.equal(normalizeRenqPublication({ participation: "solo", visibility: "live", access: "invalid" }), null);

const publicReveal = { status: "COMPLETED", visibility: "REVEAL", access: "public", ownerProfilePrivate: false };
assert.equal(isPubliclyAccessibleRenq(publicReveal), true, "completed public Reveal rankings remain shareable");
assert.equal(isPubliclyAccessibleRenq({ ...publicReveal, access: "private" }), false);
assert.equal(isPubliclyAccessibleRenq({ ...publicReveal, status: "DRAFT" }), false);
assert.equal(isPubliclyAccessibleRenq({ ...publicReveal, hiddenAt: "2026-01-01" }), false);
assert.equal(isPubliclyAccessibleRenq({ ...publicReveal, deletedAt: "2026-01-01" }), false);
assert.equal(isPubliclyAccessibleRenq({ ...publicReveal, ownerProfilePrivate: true }), false);

console.log("Renq publication/access mode checks passed.");
