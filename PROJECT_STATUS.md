# Renqd — Stato del progetto

> Snapshot documentale: 9 dicembre 2026.
> Repository: https://github.com/opidevelop/renqd
> Branch di riferimento: `main`
> Commit applicativo: `99e03cb` — implementazione degli interventi Renqd/Soundcheck; successivo aggiornamento documentale in questo snapshot.

## 1. Sintesi

Renqd è una piattaforma web costruita con Next.js App Router, React, TypeScript, Supabase e Vercel. Il prodotto integra funzionalità di ranking, cataloghi, esperienze tematiche, strumenti musicali e aree social/amministrative.

Questo documento fotografa le informazioni disponibili nel repository e nelle verifiche documentate. Non sostituisce controlli live: quando un dato non è stato verificato durante questo aggiornamento viene indicato come storico o da verificare.

## 2. Stack e infrastruttura

| Area | Tecnologia / servizio |
|---|---|
| Applicazione | Next.js App Router, React, TypeScript |
| Database e backend | Supabase: PostgreSQL, Auth, Storage, RPC, Edge Functions |
| Hosting | Vercel |
| Repository | GitHub: `opidevelop/renqd` |
| Cataloghi esterni | Integrazioni musicali e cataloghi tematici, tra cui Spotify, iTunes/MusicBrainz, IGDB e TMDB dove previsti |
| Email | Supabase Auth e integrazione applicativa prevista tramite Resend |
| CAPTCHA | Cloudflare Turnstile |

Le credenziali e i valori segreti non devono essere riportati nella documentazione.

## 3. Aree funzionali presenti nel progetto

Le seguenti aree risultano documentate nel repository. La presenza del codice non equivale automaticamente a collaudo funzionale completo.

### Piattaforma Renq
- Creazione, completamento e modifica di ranking.
- Modalità e flussi di ranking, inclusi Classic, Battle, Speed e altre esperienze dedicate.
- Profili, collezioni, libreria personale, copertine e cataloghi.
- Reveal, medaglie, cronologia e gestione dei contenuti.
- Funzioni social, attività, commenti, reazioni e messaggistica secondo le implementazioni presenti.

### Amministrazione e moderazione
- Dashboard amministrativa unificata.
- Gestione utenti e ruoli.
- Moderazione dei contenuti, segnalazioni e audit.
- Procedure di gestione e cancellazione account con controlli server-side.

### Pokémon
- Hub e modalità di gioco, tra cui Ultimate Favourite, Name 'Em All, Doku e Connections.
- Componenti solo e multiplayer, catalogo Pokémon e statistiche.
- Doku e Connections dipendono dall'integrazione dei giochi originali e dai relativi limiti esterni.

### RuPaul's Drag Race
- Cataloghi di franchise, stagioni, concorrenti e lipsync.
- Season Simulator, Slayoff, Guess Them All, Track Record, Hall of Fame e Rumix.
- Importazione di cataloghi e dati tramite strumenti dedicati.
- Fonti, matching delle identità e immagini dipendono dalla disponibilità e qualità dei provider esterni.

### Soundcheck
- Guess the Song e Top Fan.
- Anteprime audio, punteggi, achievement, statistiche e collezione.
- Lobby multiplayer con Battle Royale e Parallel Play.
- Inviti tra utenti e persistenza dei risultati tramite Supabase.
- Interfaccia e navigazione integrate nella shell Renqd.

## 4. Modifiche recenti note

Gli ultimi commit rilevati su `main` prima della riscrittura documentale includono:

| Commit | Modifica |
|---|---|
| `b3296f1` | Le righe Rumix senza timestamp iniziale o finale vengono saltate durante l'importazione |
| `1bb8462` | L'importazione Rumix non richiede più la presenza dei testi dei versi |
| `302734a` | Regole di stile globale delle card circoscritte alle superfici card effettive |
| `966a5f6` | Correzione delle bande di sfondo bianche nelle card modalità Soundcheck |
| `171cc08` | Card modalità Soundcheck animate e rimozione della CTA hero |

Questi riferimenti descrivono commit presenti nella cronologia GitHub; non attestano da soli il deployment in produzione né il collaudo visivo/funzionale.

## 5. Stato di CI e produzione

### CI e build
- Il documento precedente riportava esito positivo di TypeScript, ESLint e build Production su commit del 6 dicembre 2026.
- I commit successivi elencati nella sezione 4 non sono stati verificati singolarmente in CI durante questa riscrittura.
- Esito CI aggiornato per `b3296f1`: **da verificare**.

### Vercel Production
- L'ultimo rilascio Production esplicitamente documentato prima degli ultimi commit era `READY` sul commit `d09ebb60781f0f2d650aa9de1ad63ea2fea5d4d7` del 6 dicembre 2026.
- La cronologia GitHub contiene commit applicativi successivi a quel rilascio.
- Stato Production: nessun deployment avviato durante questa implementazione. `vercel.json` mantiene disabilitati i deployment Git automatici da `main`; il rilascio deve essere avviato manualmente dopo l'approvazione.
- Dominio di produzione documentato: https://renqd.app.

Non considerare i commit successivi pubblicati in Production finché il deployment Vercel non è stato verificato.

## 6. Supabase e migrazioni

Le verifiche precedenti riportano che le migrazioni Soundcheck e le relative tabelle/RPC sono state applicate al progetto Supabase live il 6 dicembre 2026, con RLS attiva e forzata sulle tabelle private Soundcheck.

La precedente documentazione segnalava inoltre una riconciliazione storica ancora aperta tra record di migrazione live e file locali per alcune migrazioni Drag Race. Non è stata ripetuta una verifica live di Supabase durante questa riscrittura.

**Stato corrente della verifica database:** da riconciliare nuovamente tra:
- file presenti in `supabase/migrations`;
- versioni registrate in `supabase_migrations.schema_migrations`;
- schema, RPC, policy RLS, grants e trigger effettivamente attivi.

È stata preparata una nuova migrazione Soundcheck per Top Fan e risposta testuale Hard; non è ancora applicata al database live. Non applicare migrazioni o modifiche al database sulla sola base di questo snapshot.

## 7. Verifiche funzionali ancora da eseguire o riconfermare

Le seguenti verifiche erano indicate come mancanti o non concluse nella documentazione precedente. Il loro stato attuale va riconfermato:

- collaudo end-to-end Soundcheck con account approvati distinti: creazione partita, preview audio, risposte, completamento, inviti e sincronizzazione multiplayer;
- verifica responsive e visiva delle schermate Soundcheck dopo le ultime modifiche CSS;
- test dell'importazione Rumix con righe complete, timestamp assenti e righe malformate;
- test dei flussi Drag Race e dei cataloghi con dati reali;
- collaudo autenticato delle aree amministrative, social e dei flussi principali Renq;
- verifica live delle migrazioni Supabase e dello stato Vercel Production.

Questa lista è una base di riconciliazione, non un'affermazione che ogni voce sia ancora aperta.

## 8. Metodo di aggiornamento

Aggiornare questo documento quando cambia in modo significativo lo stato del codice, del database, dei test o del deployment.

Per ogni voce significativa indicare:
- data e commit;
- area interessata;
- modifica effettuata;
- verifica realmente eseguita e relativo esito;
- deployment, se presente;
- test residui e limiti noti.

Usare gli stati **Implementato**, **Verificato**, **In produzione**, **Da verificare** e **Bloccato** con significati distinti. Evitare duplicazioni di cronologia: riportare qui lo stato corrente e mantenere i dettagli tecnici nelle cartelle o nei documenti specifici delle funzionalità.


## 9. Interventi approvati il 9 dicembre 2026

Sono stati validati cinque interventi applicativi da raggruppare in un unico rilascio:

1. **Elenchi dinamici Renq:** contenitori con altezza limitata e scroll interno, mantenimento della posizione durante selezione/deselezione e lista completa nella scheda Renq.
2. **Banner homepage:** Soundcheck usa lo stesso sistema editabile frontend di Pokémon e Drag Race su desktop; tablet e smartphone adottano banner compatti a icone, senza fotografie, con palette verde, fucsia e blu/viola.
3. **Soundcheck Wizard:** quattro passaggi (modalità/difficoltà, contenuti, durata/domande, regole/riepilogo), barra di avanzamento e navigazione avanti/indietro. L'impostazione di inizio anteprima è stata rimossa; le anteprime partono dall'inizio.
4. **Top Fan:** classificazione calcolata solo sulla partita corrente: fasce Top X% intere, Top 1%, Top 0,1% e Fan numero 1 per la partita perfetta.
5. **Hard:** risposta digitata in entrambe le modalità di Soundcheck; normalizzazione di maiuscole, accenti, apostrofi, punteggiatura e spazi; tolleranza agli errori basata sulla lunghezza; tentativi correttivi registrati e penalità del 25% sui punti dopo una risposta inizialmente errata.

### Stato del rilascio
- Implementazione applicativa: pushata su `main` nel commit `99e03cb`; nessun branch aggiuntivo creato.
- Preview Vercel: `READY` — https://renqd-lsehvhky3-opiteam.vercel.app — build Next.js completata.
- Migrazione Supabase: validata eseguendo il DDL in una transazione conclusa con `ROLLBACK`; nessuna modifica persistente al database live. Da applicare al rilascio.
- Verifica runtime: asset SVG della homepage servito con HTTP 200. Le pagine applicative richiedono autenticazione, quindi i flussi di gioco e la UI autenticata non sono stati verificati end-to-end in questa sessione.
- Produzione: invariata; ultimo deployment Production noto sul commit `81e640f`. Rilascio in attesa di conferma esplicita dell'utente.
