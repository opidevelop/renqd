# Renqd — Decisioni di progetto

> Registro sintetico delle regole architetturali e operative attualmente approvate.
> Aggiornato: 9 dicembre 2026.
> Repository: https://github.com/opidevelop/renqd

## 1. Scopo e autorità del documento

Questo documento contiene decisioni stabili e vincolanti a livello di progetto. Non è un changelog, un piano di lavoro o una descrizione dello stato del codice.

- Le decisioni devono essere esplicite, verificabili e non ambigue.
- Le proposte non approvate non diventano requisiti.
- Le decisioni specifiche di una funzionalità vanno registrate qui solo se hanno impatto trasversale; altrimenti restano nella documentazione dedicata alla funzionalità.
- Lo stato effettivo del software è descritto esclusivamente in `PROJECT_STATUS.md`.
- Le decisioni sostituite vengono trasferite in `PROJECT_DECISIONS_ARCHIVE.md`, con data, motivazione e riferimento alla sostituzione.

## 2. Principi di prodotto

1. Renqd è una piattaforma applicativa unica, composta da funzionalità e aree tematiche integrate.
2. Le funzionalità devono condividere autenticazione, profili, navigazione, componenti e linguaggio visivo della piattaforma, salvo eccezioni esplicitamente approvate.
3. Le esperienze devono essere responsive e progettate per funzionare in modo coerente su dispositivi mobili e desktop.
4. Le modifiche a una singola area non devono introdurre regressioni nelle altre aree o alterare involontariamente la shell globale.
5. Le integrazioni esterne devono rispettare disponibilità, licenze, attribuzioni e limiti dei rispettivi provider.

## 3. Sicurezza e accesso

1. L'autenticazione e l'autorizzazione devono essere applicate lato server e database, non soltanto tramite controlli visivi nel frontend.
2. Le funzionalità riservate richiedono un account autenticato e, dove previsto dal ciclo di vita dell'account, approvato.
3. I ruoli e i privilegi devono essere verificati sul server. L'interfaccia può riflettere i permessi, ma non costituisce il controllo ...[truncated]