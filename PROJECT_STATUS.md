# Renqd — Stato del progetto

> Snapshot documentale: 10 dicembre 2026.
> Repository: https://github.com/opidevelop/renqd
> Branch di riferimento: `main`
> Commit base di questo aggiornamento: `a0175b3` (`main`).
> Ultimo deployment Production verificato prima di questo aggiornamento: `0b9a305` (`renqd.app`).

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
- Stato Production: **In produzione** — deployment Vercel `dpl_7GUiaPiUa511EKokJJh4dPy3Esaw`, `READY`, commit `0b9a305ea41447e10b8873cec460bbd0cd00dced` (`main`).
- Dominio `renqd.app` e alias `www.renqd.app` associati al deployment verificati; `https://renqd.app/` risponde HTTP 200.
- Dominio di produzione documentato: https://renqd.app.

Non considerare i commit successivi pubblicati in Production finché il deployment Vercel non è stato verificato.

## 6. Supabase e migrazioni

Le verifiche precedenti riportano che le migrazioni Soundcheck e le relative tabelle/RPC sono state applicate al progetto Supabase live il 6 dicembre 2026, con RLS attiva e forzata sulle tabelle private Soundcheck.

La precedente documentazione segnalava inoltre una riconciliazione storica ancora aperta tra record di migrazione live e file locali per alcune migrazioni Drag Race. Non è stata ripetuta una verifica live di Supabase durante questa riscrittura.

**Stato corrente della verifica database:** da riconciliare nuovamente tra:
- file presenti in `supabase/migrations`;
- versioni registrate in `supabase_migrations.schema_migrations`;
- schema, RPC, policy RLS, grants e trigger effettivamente attivi.

La migrazione `20261209110000_soundcheck_topfan_hard_mode.sql` è stata applicata al progetto Supabase live il 9 dicembre 2026 e registrata come `20261209112954` (`soundcheck_topfan_hard_mode`). Verificata la presenza della colonna `private.soundcheck_participants.answer_attempts` e delle RPC `renqd_soundcheck_answer(uuid,text,text,numeric)`, `renqd_soundcheck_answer_text(uuid,text)` e `renqd_soundcheck_get_state(uuid)`, tutte `SECURITY DEFINER`.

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
- Regola operativa sui deployment: aggiornata in `PROJECT_DECISIONS.md` nel commit `0b9a305`. Per impostazione predefinita "deploy" significa produzione; Preview/staging solo su richiesta esplicita.
- Migrazione Supabase: applicata al database live e verificata; versione registrata `20261209112954`.
- Build Production Vercel: `READY`, deployment `dpl_7GUiaPiUa511EKokJJh4dPy3Esaw`, commit `0b9a305ea41447e10b8873cec460bbd0cd00dced`.
- Verifica runtime: `https://renqd.app/` risponde HTTP 200; asset grafico Soundcheck `/images/banners/soundcheck/soundcheck-art.svg` risponde HTTP 200; `/soundcheck` risponde HTTP 200. Le interazioni autenticate e i flussi di gioco non sono stati collaudati end-to-end in questa sessione.
- Produzione: aggiornata e associata a `renqd.app` e `www.renqd.app`.


## 10. Reset e ricostruzione navigazione mobile — 9 dicembre 2026

- **Stato:** Implementato nel repository, da verificare con build e collaudo responsive.
- **Ambito:** `components/platform-shell.tsx` e `app/(platform)/platform.css`.
- **Modifica:** sostituita la navigazione mobile con dock icon-only a cinque posizioni e selettore integrato per Crea un Renq, Pokémon, Drag Race e Soundcheck. La navigazione desktop e i menu profilo/notifiche restano separati.
- **Interazioni:** attivazione corrente evidenziata; pressione con feedback; pulsante + animato; pannello con apertura/chiusura; chiusura con Escape, click esterno o selezione.
- **Stili:** aggiunta una nuova base CSS per dock, safe area, responsive e movimento ridotto; le regole CSS precedenti della barra mobile sono state rimosse e gli stili non pertinenti sono stati mantenuti.
- **Documentazione:** decisione approvata aggiunta a `PROJECT_DECISIONS.md`; decisione precedente registrata nell'archivio.
- **Test:** non ancora eseguiti in questa annotazione.


## 11. Correzioni navigazione mobile e banner — 9 dicembre 2026

- **Implementato su main:** il controllo "Modifica banner" dei banner homepage è nascosto su viewport mobile.
- **Implementato su main:** le cinque icone della dock sono distribuite in una griglia a cinque colonne e centrate nelle rispettive posizioni.
- **Implementato su main:** il selettore aperto dal pulsante + ha un livello di sovrapposizione superiore alla dock, così tutte e quattro le destinazioni restano visibili e selezionabili.
- **Implementato su main:** pannello del selettore ridotto a icona e nome; rimossi titoli di sezione, intestazioni e testi descrittivi.
- **Commit:** `ae12644`, `52023f9`, `fb95aef`.
- **Build/CI e collaudo visivo mobile:** da verificare.

## 12. Allineamento dock mobile e superficie unificata — 10 dicembre 2026

- **Branch:** `fix/mobile-dock-centering-mainline`.
- **Modifica:** centratura della dock ancorata alla viewport con larghezza mobile calcolata rispetto alla viewport, senza dipendere dai margini del contenitore applicativo.
- **Pannello hub:** allineato ai bordi della dock; pannello e barra usano bianco pieno e bordo coerente.
- **Stato attivo:** eliminati contenitore colorato e ombre duplicati; resta un solo fondo arancione tenue sull'icona attiva.
- **Verifiche:** in attesa di CI e controllo visivo su viewport mobile. Nessun merge o deploy eseguito.

## Pokémon native daily games — consolidato in main (10 dicembre 2026)

- **Integrazione:** PR #26, giochi Pokémon nativi integrati nel ramo principale.
- **Modalità:** Pokédoku 3×3, PokéConnections e Daily Red con simulazione Pokémon Showdown Gen 9.
- **Progressione:** EXP, livelli, streak, titoli, badge, cosmetici, ricompense e classifiche giornaliere/settimanali.
- **Persistenza e sicurezza:** salvataggio/ripresa autenticati e risultati verificati lato server tramite RPC e token firmati per Daily Red.
- **Verifiche automatiche:** motori dei giochi, TypeScript, ESLint e build superati nella CI della PR.
- **Database:** le otto migration sono state riallineate ai version number già presenti nella cronologia del progetto collegato; durante il consolidamento non è stata applicata alcuna nuova migration.
- **Verifiche finali:** test E2E autenticati e controllo visivo desktop/mobile da eseguire dall'utente su `main` dopo il deploy su `renqd.app`.


## 11. Interventi raggruppati — 10 dicembre 2026

### Interfaccia e prestazioni
- **Profilo:** le query specifiche di Pokémon, Drag Race e Soundcheck vengono eseguite soltanto per la scheda attiva. Il cambio scheda aggiorna il parametro `section` tramite navigazione Next e pre-carica la destinazione al passaggio del puntatore o al focus da tastiera.
- **Amministrazione e moderazione:** rinnovata la gerarchia visiva, le superfici, i filtri, le schede utente, gli stati, i controlli e i layout responsive mantenendo invariati i flussi di autorizzazione e moderazione.
- **Centro comunicazioni:** nuova intestazione, indicatori dei messaggi e delle attività non lette e trattamento coerente delle schede, dei tab e degli stati vuoti.
- **Reveal multiplayer:** rimosso il `router.refresh()` ricorrente sullo stato `REVEALED`. La sessione aggiorna gli elementi e lo stato conclusivo localmente una sola volta, senza smontare e rimontare l'esperienza di reveal.
- **Payoff:** normalizzato in tutto il progetto come `Io Amo le Liste!`.

### Pokémon
- **Pokédoku e PokéConnections:** applicato un trattamento visivo nativo coerente, chiaro e responsive, senza dipendere da pagine esterne incorporate.
- **Daily Red:** aggiunta la selezione dell'avversario tra i campioni disponibili, con sprite allenatore, difficoltà e squadra dedicata; la battaglia mostra sprite, PS, squadra, mosse e cambi in un'interfaccia ispirata alle console Pokémon.
- Corretto il criterio di scelta del Pokémon sostitutivo dell'IA, che non deve escludere arbitrariamente il primo slot della squadra.
- Rimossi gli iframe persistenti e i relativi wrapper dalle shell applicative.

### Pubblicazione Renq
- Formalizzata la distinzione tra presentazione dei risultati (`LIVE` / `REVEAL`) e accesso (`settings.access`: `public` / `private`).
- L'API di creazione valida esplicitamente partecipazione, presentazione e accesso; le sessioni multiplayer restano sempre `REVEAL` e private.
- I Renq standard completati e pubblici in modalità `REVEAL` sono condivisibili anche tramite pagina pubblica, raccolte, commenti, discovery e feed. Pokémon Name 'Em All conserva il proprio contratto distinto: `REVEAL` non diventa pubblico.
- Aggiornate e applicate al progetto Supabase live le migrazioni `20261210090343_renqd_public_reveal_access` e `20261210090501_renqd_public_reveal_feed`; verificate le policy RLS dei commenti e le funzioni di discovery/feed/registrazione attività.
- Aggiunti test automatici per la matrice delle modalità di pubblicazione e per la scelta dell'avversario Daily Red.

### Verifiche
- `npx tsc --noEmit`: superato.
- `npm run lint`: superato; restano warning preesistenti in file non modificati.
- `npm run pokemon:native:verify`: superato.
- `npm run pokemon:connections:verify`: superato.
- `npm run pokemon:daily-red:verify`: superato.
- `npm run renq:publication:verify`: superato.
- `npm run build`: superato. Next.js segnala un asset Smogon superiore a 2 MB che non può entrare nella Data Cache; la generazione Production completa comunque con esito positivo.
- **Push e deployment Production:** da completare dopo il controllo finale del diff.
