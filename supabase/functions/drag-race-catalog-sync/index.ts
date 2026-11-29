import "jsr:@supabase/functions-js/edge-runtime.d.ts";

Deno.serve(() => new Response(
  JSON.stringify({
    error: "LEGACY_CATALOG_SYNC_DISABLED",
    message: "La sincronizzazione da fonti esterne è stata dismessa. Il catalogo ufficiale si importa dal workbook Excel tramite /api/drag-race/catalog/sync.",
  }),
  {
    status: 410,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  },
));

