# Renqd — Stato dell'arte

> **Documento operativo:** aggiornare questo file dopo ogni gruppo significativo di modifiche.
>
> Per le decisioni vincolanti consultare prima `PROJECT_DECISIONS.md`. Se questo documento descrive uno stato tecnico che contraddice una decisione, prevale `PROJECT_DECISIONS.md`.
>
> **Aggiornato:** 6 dicembre 2026
> **Repository:** https://github.com/opidevelop/renqd
> **Branch operativo:** `main`
> **Ultimo commit applicativo analizzato su main:** `d09ebb60781f0f2d650aa9de1ad63ea2fea5d4d7`

## 1. Sintesi esecutiva

- Il progetto è sviluppato con Next.js App Router, React, TypeScript strict, Supabase e Vercel.
- Il lavoro viene svolto esclusivamente su `main`.
- Renqd è una piattaforma chiusa: le pagine e i contenuti interni richiedono autenticazione e approvazione quando prevista.
- Le fasi di amministrazione, lifecycle dei dati, motore Renq e profilo/cataloghi/collezioni hanno ricevuto implementazioni sostanziali. La verifica funzionale end-to-end complessiva è ancora da eseguire.
- Verifiche locali aggiornate al 23 novembre: TypeScript, ESLint e Production Build superati sul commit pubblicato e ripetuti dopo l'hardening della cancellazione account. ESLint mantiene warning preesistenti non bloccanti; la Edge Function è stata verificata anche con `deno check`.
- **Produzione Vercel:** `renqd.app` è associato al deployment Production `READY` più recente; il deployment corrente è documentato nella sezione di rilascio del 3 dicembre 2026. Il collaudo funzionale end-to-end autenticato resta da completare.
- Supabase live e `supabase/migrations` sono riallineati fino alla migrazione `20261123105438_renqd_admin_account_deletion_guard`. Le nuove RPC di protezione cancellazione sono riservate a `service_role`. Restano warning preesistenti dei Security Advisors da verificare per singola funzione; il nuovo guard RLS senza policy è intenzionale perché non è esposto agli utenti autenticati.

## 2. Stack e servizi

- **Frontend/app:** Next.js App Router, React, TypeScript con `strict: true`.
- **Backend e database:** Supabase (PostgreSQL, Auth, Storage, RPC).
- **Hosting/deployment:** Vercel.
- **Cataloghi/servizi esterni:** integrazioni per contenuti musicali e altri cataloghi (tra cui Spotify, IGDB e TMDB, dove previste).
- **Email:** template Supabase Auth e invio applicativo previsto tramite Resend.
- **Protezione CAPTCHA:** Cloudflare Turnstile, con Site Key pubblica e Secret Key server-side/Supabase.

Il repository contiene le route e i componenti dell'applicazione, le migrazioni Supabase e il workflow CI. Le credenziali non vanno riportate in questo documento.

## 3. Avanzamento per fase

### Fase 1 — Fondamenta e audit

**Stato:** audit iniziale eseguito.

Sono stati analizzati repository, struttura Next.js, autenticazione, Supabase, sicurezza, servizi esterni e stabilità. Le verifiche iniziali avevano evidenziato la necessità di consolidare schema, policy RLS e autorizzazioni prima di ampliare le funzionalità.

### Fase 2 — Amministrazione

**Stato:** dashboard unificata, flusso di segnalazione e migrazioni Supabase applicati al database live; test funzionali da eseguire.

Decisioni approvate:
- gerarchia OWNER > ADMIN > MODERATOR > USER; ADMIN non può gestire account ADMIN;
- MODERATOR può moderare esclusivamente Renq pubblicati, nascondendoli o spostandoli nel cestino; nessuna gestione account/profili;
- cancellazione account esclusiva OWNER, completa di tutti i Renq e dei dati collegati; audit conservabile solo anonimizzato; protezione dell'ultimo OWNER attivo.

Prima correzione implementata nel repository:
- aggiunta la migrazione `20261118120000_renqd_admin_role_hierarchy_status_guard.sql`, che blocca a livello della funzione privilegiata ogni modifica di stato di un account ADMIN da parte di un ADMIN; il controllo copre sia approvazione/rifiuto sia sospensione/riattivazione tramite helper condiviso;
- aggiornata `components/admin-users-panel.tsx` per disabilitare le azioni su account ADMIN quando l'attore è ADMIN e mostrare il motivo;
- La migrazione è stata applicata a Supabase il 18 novembre 2026; CI #50 sul commit di riallineamento è terminata con successo. Test funzionali end-to-end ancora da eseguire.

Rilievi di codice da correggere:
- admin_manage_user consente attualmente ad ADMIN di sospendere/riattivare altri ADMIN: controllo da restringere anche nella RPC/database, non solo nel frontend;
- il flusso di moderazione Renq è implementato su `main`; la migrazione Supabase è stata applicata e le policy RLS sono state verificate strutturalmente;
- La cancellazione definitiva account è implementata in `supabase/functions/admin-delete-user/index.ts`, attiva su Supabase (versione 3) e richiamata dalla dashboard OWNER. L'audit del 23 novembre ha aggiunto un lock server-side con lease per impedire richieste concorrenti che potrebbero eliminare simultaneamente due OWNER. La migrazione è applicata al database live; la nuova versione della Edge Function è nel working tree e va distribuita nel rilascio cumulativo finale. Non sono stati eliminati account reali durante i test.

Le correzioni amministrative e la console di moderazione sono presenti nel repository; le migrazioni di gerarchia ruoli, moderazione, reporting e hardening sono applicate al database live. I flussi non sono ancora stati collaudati end-to-end. La cancellazione completa degli account resta da implementare: richiede prima una verifica di tutte le FK, dei file Storage e delle dipendenze Auth; non eseguire cancellazioni reali durante i test.

Risultano già presenti nel codice/database:
- dashboard amministrativa;
- elenco utenti con ricerca e filtri;
- gestione degli utenti in attesa;
- approvazione e rifiuto;
- sospensione e riattivazione;
- ruoli OWNER/ADMIN e controlli per le azioni privilegiate;
- funzioni RPC amministrative;
- audit log;
- integrazione del flusso email tramite Resend nel codice.

Da verificare:
- invio e consegna reale delle email;
- configurazione effettiva di RESEND_API_KEY e RENQD_EMAIL_FROM negli ambienti Vercel;
- template Supabase effettivamente attivati e testati;
- permessi reali per OWNER, ADMIN, utenti approvati, non approvati e sospesi;
- comportamento dell'audit log e dei controlli server-side in test autenticati.



Audit, moderazione e segnalazioni Renq — 18 novembre 2026:

- La migrazione `20261118150000_renqd_moderation_console.sql` aggiunge `hidden_at`/`hidden_by`, audit log dedicato, RPC di elenco e moderazione e chiusura atomica delle segnalazioni aperte quando un Renq viene nascosto o cestinato.
- La console di moderazione è implementata nel repository. La lista generale comprende tutti i Renq completati, inclusi quelli nascosti; i segnalati e il cestino sono viste distinte.
- OWNER, ADMIN e MODERATOR sono autorizzati dalle RPC di moderazione. OWNER e ADMIN utilizzano quindi le funzioni di moderazione senza un ruolo MODERATOR aggiuntivo.
- La dashboard unica `/admin` è implementata: OWNER e ADMIN vedono le sezioni Moderazione e Utenti e accessi; MODERATOR vede soltanto Moderazione. La vecchia route `/moderation` reindirizza alla sezione corrispondente. Il menu globale espone un solo accesso «Amministrazione» ai tre ruoli.
- La migrazione `20261118170000_renqd_ranking_reports.sql` aggiunge la creazione server-side delle segnalazioni, la verifica della segnalazione già inviata e un indice univoco che impone una sola segnalazione per reporter e Renq, anche dopo la risoluzione. La verifica read-only del database live non ha rilevato coppie duplicate esistenti.
- Il flusso utente «Segnala questo Renq» è integrato nel menu secondario `⋯` della pagina Renq; è disponibile a utenti approvati diversi dall'autore e soltanto per contenuti Live, non nascosti e non cestinati. Include motivo, dettagli facoltativi, conferma e feedback.
- Le funzioni di moderazione e reporting sono protette lato server/RPC. La creazione del report blocca il Renq con lock condiviso per evitare race con HIDE/TRASH: una segnalazione inserita prima della moderazione viene chiusa nella stessa transazione; una segnalazione avviata dopo il cambio di stato viene rifiutata.
- Le migrazioni di gerarchia ruoli, console di moderazione, reporting e hardening RLS sono state applicate con successo a Supabase il 18 novembre 2026. La migrazione di hardening è stata corretta nel repository per includere i terminatori SQL delle 14 funzioni SECURITY DEFINER; la versione corretta è quella applicata.
- Il controllo read-only ha verificato che `content_reports` non contiene duplicati esistenti per coppia reporter/Renq.
- GitHub Actions Code quality run #48 sul commit 64f3388: conclusione success; TypeScript, ESLint e build di produzione superati. Il run #47 sul commit 457a30ce è anch'esso success. Il run #49 per la sola correzione SQL aa6a67e è stato avviato; verificarne l'esito finale prima di chiudere la sessione.
- Vercel ha un deployment Production READY sul commit 64f3388; dopo l'applicazione delle migrazioni, il portale e il database sono allineati per il collaudo. Verificare il deployment automatico relativo al commit aa6a67e e ai successivi aggiornamenti documentali.
- Resta da verificare la copertura RLS effettiva sulle tabelle collegate ai ranking: la migrazione di moderazione crea policy restrittive su alcune tabelle per cui l'audit precedente non aveva confermato RLS abilitato. Non considerare conclusa la protezione dei dati collegati prima di aver verificato `relrowsecurity` e le policy per ogni tabella.

### Fase 3 — Database e conservazione dei dati

**Stato al 5 dicembre 2026:** lifecycle dei dati implementato e sottoposto a verifiche SQL transazionali con rollback; restano da riconciliare i file/versioni delle migrazioni e da eseguire il collaudo UI autenticato e la verifica effettiva dei file Storage.

Funzionalità già implementate:
- soft delete dei Renq, con distinzione tra cestino dell'autore e moderazione tramite `deleted_by`;
- cestino, ripristino singolo e ripristino collettivo;
- cancellazione definitiva singola e svuotamento collettivo;
- revisioni append-only con snapshot JSONB;
- RPC transazionali per creazione, completamento, modifica pubblicata e riavvio;
- conservazione di elementi, ordinamento e storico durante il soft delete;
- pulizia dei custom item non riutilizzabili rimasti orfani dopo la cancellazione definitiva.

Interventi del 5 dicembre 2026:
- aggiunte le RPC `renqd_restore_all_rankings`, `renqd_permanently_delete_all_rankings` e `renqd_soft_delete_all_drafts`;
- `Ripristina tutto`, `Svuota cestino` e `Elimina tutte le bozze` usano ora operazioni DB atomiche invece di una sequenza di richieste per singolo Renq;
- lo svuotamento restituisce i percorsi delle copertine non più referenziate; l'API rimuove i file dal bucket privato e segnala eventuali errori di pulizia senza annullare la cancellazione DB;
- la prima prova SQL ha individuato un vincolo PostgreSQL: `FOR UPDATE` non è consentito con funzioni aggregate. La funzione di svuotamento è stata corretta usando un `DELETE ... RETURNING` aggregato, poi verificata in transazione con rollback.

Migrazioni aggiunte e applicate al progetto Supabase live:
- `20261205123400_renqd_atomic_bulk_data_lifecycle`;
- `20261205123447_fix_renqd_atomic_bulk_permanent_delete`.
I corrispondenti file SQL sono presenti in `supabase/migrations` su `main`.

Audit live del database:
- 99 tabelle nello schema `public`; RLS abilitato su tutte e 99, nessuna tabella pubblica senza RLS;
- bucket `renq-covers` privato, limite 8 MiB e MIME consentiti JPEG/PNG/WebP;
- le FK dei dati collegati ai ranking usano `ON DELETE CASCADE`; l'audit di moderazione usa `ON DELETE SET NULL`, preservando la traccia senza trattenere il contenuto eliminato;
- 30 ranking nel cestino al momento della verifica; nessuna incoerenza tra `deleted_at` e `deleted_by`, nessun record contemporaneamente nascosto e cestinato;
- 275 revisioni, nessuna coppia duplicata ranking/versione, nessun ranking con `current_version` superiore all'ultima revisione, nessun elemento o revisione orfani;
- 29 ranking completati senza righe in `ranking_items` appartengono alle modalità Pokémon con risultato conservato nelle rispettive tabelle specializzate; non sono stati trattati come anomalie.

Test SQL eseguiti su account approvati, con `SET ROLE authenticated` e transazione finale `ROLLBACK`:
- creazione di una revisione: incremento versione e snapshot JSONB con ranking ed elementi;
- soft delete e ripristino singolo: metadati ripristinati e ordine/contenuto degli elementi invariati;
- protezione ownership: un utente non può cestinare il ranking di un altro;
- protezione cancellazione definitiva: un ranking fuori dal cestino non è eliminabile;
- cancellazione definitiva singola: ranking, elementi e revisioni collegati vengono eliminati tramite cascade;
- ripristino collettivo: tutti i 14 Renq cestinati dall'account di prova sono stati ripristinati nella transazione di test;
- svuotamento collettivo: 14 record e relativi percorsi copertina sono stati elaborati nella transazione di test, senza toccare il cestino di altri utenti;
- le tre nuove RPC sono eseguibili da `authenticated` e non da `anon`.
Le prove sono state annullate con rollback: nessun Renq reale è stato eliminato o ripristinato durante i test. La prova della RPC di cestinamento collettivo delle bozze non ha trovato bozze attive per l'account di test; il caso con una bozza effettiva resta da collaudare.

Disallineamento migrazioni da risolvere prima di dichiarare la fase chiusa:
- database live: 220 record in `supabase_migrations.schema_migrations`;
- repository: 217 file SQL in `supabase/migrations`;
- 6 file con timestamp/versione locale differente sono stati rinominati per corrispondere ai record già applicati: tre migrazioni Pokémon e tre migrazioni Drag Race. Il repository non contiene più file migration che risultino non applicati secondo il confronto esatto versione/nome;
- restano 3 record live senza filename esatto: `renqd_drag_race_archive_admin_import`, il cui sorgente non è recuperabile nel repository, e due record duplicati per `drag_race_resolve_legacy_crosswalk` / `drag_race_legacy_crosswalk_audit_type`, già rappresentati da migrazioni con versione successiva e contenuto sorgente presente;
- non è stato creato un placeholder vuoto né inventato il contenuto della migrazione mancante. La riconciliazione storica resta aperta finché non viene recuperato il sorgente originale o verificata formalmente la sua sostituzione.

Da completare:
- riconciliazione verificata delle versioni e del sorgente migrazione mancante;
- test UI autenticato di ripristino singolo/collettivo e svuotamento;
- verifica effettiva della rimozione dei file Storage e del messaggio di errore quando il cleanup fallisce;
- test di `renqd_soft_delete_all_drafts` con almeno una bozza reale in una sessione controllata;
- collaudo end-to-end delle revisioni sulle modifiche del Renq pubblicato e del riavvio Battle/Speed.

### Fase 4 — Esperienza Renq e motore dei ranking

**Stato:** fase considerata chiusa a livello di implementazione nelle conversazioni precedenti; test complessivi rinviati. Ulteriori correzioni sono in corso.

Funzionalità e componenti già presenti nel progetto:
- flussi Classic, Battle e Speed;
- completamento/autopubblicazione e pagina del Renq salvato;
- Reveal e medaglie;
- sessioni Battle, registrazione delle scelte e annullamento dell'ultima scelta;
- sessioni Speed e durata configurabile;
- editor del ranking salvato;
- copertine e cataloghi;
- gestione dei pari merito e ordinamento.

Requisiti approvati da verificare end-to-end:
- niente pagina intermedia di conferma;
- pagina pubblicata come unico editor;
- cronologia delle modifiche;
- Battle modificabile senza ripetere i confronti, con funzione separata per ripetere la Battle;
- ritorno alla scelta precedente fino alla conferma finale;
- Speed con 30/60/90 secondi, predefinito 60 e durata personalizzata in minuti;
- Timed Rank con drag-and-drop: COMPLETATO (RenqSortableList, pointer events e handle dedicato; codice/build verificati).
- selezione multipla Ctrl/Cmd e supporto touch: COMPLETATA (target 22px mobile, 20px desktop; touch-action: manipulation).
- audio preview mutuamente esclusivo;
- Reveal aggiornato senza rendere visibile ai lettori uno storico Reveal;
- medaglie coerenti in tutte le viste.

### Fase 5 — Profilo, cataloghi e collezioni

**Stato:** implementazione sostanziale pubblicata su `main` in precedenza (commit di riferimento `0263870`); test funzionali da completare. Modifiche successive sono state aggiunte.

Funzionalità già riportate come implementate:
- profilo con nome visualizzato, biografia, sito/località dove previsti;
- avatar e banner tramite upload o URL;
- titoli automatici dei cataloghi modificabili;
- collezioni con titolo, descrizione, visibilità e banner;
- aggiunta, rimozione e riordino dei Renq nelle collezioni;
- ordinamento della libreria per recenti, meno recenti e titolo A–Z/Z–A;
- filtri di ricerca, categoria e modalità.

Modifiche recenti:
- aggiunta della colonna `public_profiles.media_settings` JSONB con default `{}`;
- controlli di posizionamento/zoom/reset per avatar e banner;
- sincronizzazione del crop avatar nell'header e nel profilo;
- fallback dell'avatar globale con la lettera `R`;
- refresh del profilo dopo il salvataggio;
- validazione del caricamento immagini tramite URL.

Verifica importante:
- la protezione di autenticazione è stata ripristinata sulle route di profilo, collezione e dettaglio Renq. Non rimuoverla: l'accesso anonimo è contrario alla decisione architetturale.

### Fase 6 — Rifinitura, qualità e test

**Stato:** in corso.

Aree da completare/verificare:
- header fisso e logo perfettamente centrato su desktop e mobile;
- feedback AJAX uniformi e aggiornamenti senza refresh;
- audio preview globale;
- coerenza di medaglie e Reveal;
- drag-and-drop Timed: COMPLETATO (implementazione verificata nel codice e build).
- selezione multipla Ctrl/Cmd e interazione touch: COMPLETATA (target mobile aumentati e CSS touch).
- «Torna a →»: RISOLTO e confermato dall’utente il 23/11/2026.
- modifica delle cartelle/collezioni e membership;
- cestino completo e ripristino nella posizione originaria;
- flusso completo di creazione, completamento, pubblicazione e modifica;
- test permessi e accesso chiuso;
- test di profilo, URL immagini, crop e sincronizzazione avatar;
- test email reali;
- test dei cataloghi e discografie con duplicati;
- test end-to-end autenticati su mobile e desktop.

## 4. Modifiche recenti nella sessione del 18 novembre

Tutte le modifiche elencate sono state effettuate direttamente su `main`.

1. **Accesso chiuso:** dopo aver inizialmente interpretato erroneamente il requisito, sono state ripristinate le guardie di autenticazione in:
   - `app/u/[username]/page.tsx`;
   - `app/collections/[slug]/page.tsx`;
   - `app/collections/layout.tsx`;
   - `app/r/layout.tsx`.
   L'accesso anonimo a queste aree non è consentito.
2. **Editor del Renq pubblicato:** l'azione API `update-published-renq` ora valida titolo e lista, registra una revisione prima di modificare ordine e pari merito e aggiorna lo snapshot salvato. In caso di errore durante gli aggiornamenti degli elementi tenta il ripristino dei valori precedenti.
3. **Ripeti Battle:** l'azione registra una revisione prima di azzerare le posizioni per avviare una nuova Battle.
4. **Discografie:** in modalità Tracks le occorrenze duplicate per titolo normalizzato vengono mantenute, ma solo la prima parte selezionata; le copie successive partono deselezionate.
5. **Catalogo musicale:** la ricerca della discografia privilegia MusicBrainz per evitare il limite di 200 brani di iTunes; quando un provider raggiunge un limite che impedisce di garantire completezza, il codice deve segnalare il limite anziché dichiarare una discografia completa.
6. **CI:** aggiunto `.github/workflows/code-quality.yml`, che esegue `npm ci`, `npx tsc --noEmit`, `npm run lint` e `npm run build`.
7. **Correzione build rankings API:** in `app/api/rankings/route.ts` è stata rimossa una dichiarazione duplicata di `revisionError`, che impediva la compilazione TypeScript (`the name revisionError is defined multiple times`). La correzione è stata committata su `main` con `ae93d384154f70db05b8105b2524334ecbc60961`.

Il commit `ae93d38` è stato compilato e distribuito da Vercel in Production con stato `READY`. Le funzionalità applicative non sono state ancora sottoposte a un collaudo end-to-end in questa sessione.

## 5. Stato GitHub e deployment

- Branch operativo: `main`.
- Ultimo commit applicativo su `main`: `54ba0ccbcde929ad7d2ceea32219dc28c1ec4d8e`. I commit successivi sono aggiornamenti documentali e non modificano il codice applicativo.
- Workflow CI: `Code quality`. I run #56, #57, #58, #59 e #60 sono terminati con `success`: `npm ci`, TypeScript, ESLint e build di produzione superati. I run #52–#55 sono stati tentativi intermedi falliti durante la correzione degli errori introdotti dal nuovo codice; gli errori sono stati risolti prima dei run #56–#60.
- File applicativi del gruppo dashboard/cancellazione: `app/(platform)/admin/page.tsx`, `app/(platform)/admin/actions.ts`, `app/(platform)/admin/users/[id]/page.tsx`, `components/admin-users-panel.tsx`, `components/delete-account-button.tsx`, `components/platform-shell.tsx`, `app/(platform)/admin-management.css`, `supabase/functions/admin-delete-user/index.ts`, `supabase/config.toml` e `tsconfig.json`.
- **Vercel Production:** deployment `dpl_4P4yHo6CKtewF9ppYyxtCiouFxxM`, target `production`, stato `READY`, commit `54ba0ccbcde929ad7d2ceea32219dc28c1ec4d8e`. Include l'interfaccia Dashboard e i controlli di eliminazione account; il codice applicativo era già incluso nel precedente deployment READY e questo deployment allinea anche il commit più recente.
- Alias di produzione verificati in precedenza e invariati: `https://renqd.app`, `https://renqd.vercel.app`, `https://www.renqd.app`.
- La precedente condizione di blocco per quota giornaliera non è più attuale per questo rilascio. Lo stato `READY` conferma il deploy, non il collaudo funzionale.

## 6. Stato Supabase e rilievi di sicurezza — 18 novembre 2026

Progetto Supabase: `Renqd` (`dgbogctuqtxzckigccbf`), stato rilevato `ACTIVE_HEALTHY`.

### Migrazioni
- Database: 34 migrazioni applicate.
- Repository: 34 file SQL sotto supabase/migrations (inclusi i due file storici ricostruiti).
- Il disallineamento storico è stato riconciliato: i due file Battle undo e Speed duration up to 180 minutes sono stati ricostruiti e aggiunti al repository senza riapplicarli.

### Security Advisors
L'ultima lettura degli advisor ha riportato:

1. **12 tabelle con RLS abilitato e nessuna policy** (livello INFO), incluse tabelle di cache/cataloghi, `content_reports` e audit/outbox. Per le tabelle sensibili l'accesso è intenzionalmente mediato da RPC SECURITY DEFINER o service role; proseguire la verifica delle tabelle cache.
2. **26 funzioni SECURITY DEFINER eseguibili dal ruolo authenticated** (livello WARN). Il warning è generico: le RPC applicative devono continuare a validare identità, ruolo, ownership e stato account. Non revocare EXECUTE indiscriminatamente.
3. **Protezione password compromesse disabilitata** (livello WARN). Da valutare separatamente nella configurazione Auth.

Il log di `npm ci` ha inoltre segnalato **40 vulnerabilità nelle dipendenze** (12 moderate, 26 high, 2 critical). Va eseguito un audit mirato del lockfile e delle dipendenze dirette/transitive; non lanciare `npm audit fix --force` senza analisi di compatibilità.

Questi sono rilievi da analizzare, non modifiche da applicare automaticamente. Le RPC amministrative devono continuare a rispettare il modello OWNER/ADMIN; le RPC utente devono verificare la proprietà delle risorse.

## 7. Prossime attività — ordine consigliato

1. Eseguire smoke test autenticato su `https://renqd.app`: login, dashboard, libreria e pagine principali.
2. Testare moderazione/reporting con account USER, autore, MODERATOR, ADMIN e OWNER, inclusi hide, unhide, cestino autore e cestino moderatore.
3. Completare i test del lifecycle: cestino, restore, ripristino nella posizione originale, cancellazione definitiva e revisioni.
4. Completare i flussi Classic/Battle/Speed/Timed, editor, Reveal e medaglie.
5. Verificare profilo, avatar/banner, collezioni e cataloghi, inclusa la discografia con duplicati.
6. Verificare header, audio, feedback AJAX, selezione multipla e navigazione.
7. Testare autenticazione e permessi con account in stati diversi, assicurandosi che ogni pagina interna rimandi al login quando manca la sessione.
8. Verificare invio email e configurazioni Resend/Supabase.
9. Eseguire il collaudo end-to-end completo su mobile e desktop.
10. Proseguire separatamente l'audit dei 26 warning SECURITY DEFINER, delle 12 tabelle RLS senza policy, della protezione password compromesse e dei warning di performance/dipendenze.

## 8. Come aggiornare questo documento

Dopo ogni sessione significativa:
- aggiornare il commit HEAD;
- indicare i file e le migrazioni toccati;
- separare implementazione, verifica locale/CI, test funzionale e produzione;
- spostare un'attività da «da verificare» a «verificata» soltanto dopo aver eseguito il test;
- registrare warning e blocchi esterni;
- non modificare le decisioni stabili in `PROJECT_DECISIONS.md` senza una scelta esplicita dell'utente.


## Aggiornamento dashboard e segnalazioni — 18 novembre 2026

Decisioni approvate:
- una sola segnalazione per utente e per Renq, anche se la precedente è già stata risolta o archiviata;
- dashboard unica `/admin`: OWNER e ADMIN accedono a moderazione e gestione account; MODERATOR accede esclusivamente alla moderazione; USER non visualizza né può aprire le funzioni riservate;
- OWNER e ADMIN utilizzano direttamente le funzioni MODERATOR senza assegnazione di un secondo ruolo.

Implementazione repository:
- la console di moderazione viene integrata in `/admin`, con tab Moderazione e Utenti; il route legacy `/moderation` reindirizza alla sezione corrispondente;
- menu laterale e menu profilo espongono un unico accesso «Amministrazione» a OWNER, ADMIN e MODERATOR;
- il Renq presenta un menu secondario `⋯` per la segnalazione, con motivo, dettagli facoltativi e conferma;
- una nuova migrazione aggiunge RPC di creazione/verifica segnalazione e indice univoco per reporter/Renq. La verifica read-only del database live non ha rilevato coppie duplicate esistenti;
- migrazione applicata a Supabase; nessuna modifica ai dati applicativi esistenti;
- CI #48, #49 e #50: success; deployment Production READY sul codice applicativo incluso nel commit 64f3388; test funzionali da eseguire.


## 9. Decisione sul cestino e hardening RLS — 18 novembre 2026

Decisione utente confermata:
- il soft delete dell'autore resta nel cestino personale ed è ripristinabile dall'autore;
- il soft delete effettuato da MODERATOR è invisibile anche all'autore e resta accessibile/gestibile soltanto da OWNER, ADMIN e MODERATOR;
- i Renq nascosti restano invisibili agli utenti ordinari, autore incluso;
- la distinzione è basata su `deleted_by`, senza introdurre un nuovo stato.

Migrazione aggiunta al repository:
- `20261118180000_renqd_moderation_rls_hardening.sql`;
- aggiorna `private.can_access_ranking_content` per distinguere contenuti visibili, cestino personale e cestino di moderazione;
- protegge anche `custom_items`, collegati indirettamente ai Renq tramite `ranking_items`;
- restringe le policy di lettura/inserimento/aggiornamento dei ranking e rimuove il percorso di hard delete diretto tramite policy/grant;
- limita restore e cancellazione definitiva RPC dell'autore ai Renq cestinati dall'autore;
- aggiunge controlli `hidden_at IS NULL` alle RPC SECURITY DEFINER del lifecycle e verifica esplicita del ranking padre nell'annullamento Battle;
- revoca i privilegi non necessari `TRUNCATE`, `TRIGGER` e `REFERENCES` dalle cinque tabelle individuate nell'audit.

Stato di verifica:
- le definizioni delle RPC sono state recuperate in sola lettura dal database live e usate come base per le sostituzioni, così da preservare le versioni effettivamente installate;
- la migrazione corretta è stata applicata con successo a Supabase; nessuna modifica ai dati applicativi esistenti;
- GitHub Actions `Code quality` run #47 sul commit `457a30ce`, #48 sul commit `64f3388`, #49 sul commit `aa6a67e` e #50 sul commit `42fe256`: tutti `success`; TypeScript, ESLint e build di produzione superati. Il workflow non valida semanticamente le policy SQL;
- restano da eseguire i test funzionali dei permessi per autore, altro utente e staff.


Revisione della migrazione di hardening:
- la cancellazione definitiva del cestino personale blocca la riga con `FOR UPDATE` e ripete il controllo di `deleted_at`, `deleted_by` e `hidden_at` nell'istruzione DELETE, evitando race con un ripristino o un'azione di moderazione concorrente;
- la versione corretta è inclusa nella migrazione applicata al database live.

## 10. Allineamento live moderazione/reporting — 18 novembre 2026

### Database Supabase
- Progetto dgbogctuqtxzckigccbf in stato ACTIVE_HEALTHY.
- Applicate con successo, nell'ordine, le migrazioni:
  1. 20261118120000_renqd_admin_role_hierarchy_status_guard.sql;
  2. 20261118150000_renqd_moderation_console.sql;
  3. 20261118170000_renqd_ranking_reports.sql;
  4. 20261118180000_renqd_moderation_rls_hardening.sql.
- Verifica post-migrazione: 13 policy restrittive sulle 13 tabelle collegate ai ranking; 3 guardie restrittive su custom_items; policy di hard delete diretto assente; il ruolo authenticated non ha più privilegi DELETE, TRUNCATE, TRIGGER o REFERENCES su rankings.
- Il database non contiene al momento ranking nascosti o cestinati; nessun report duplicato è stato rilevato. Le regole di visibilità sono quindi state verificate strutturalmente, ma non ancora con scenari dati reali di hidden/trash.
- Il primo tentativo di applicazione della migrazione di hardening è fallito per la mancanza dei terminatori SQL dopo le definizioni pg_get_functiondef; la migrazione è stata corretta nel repository (14 terminatori aggiunti) e applicata con successo in una seconda esecuzione. La transazione fallita non ha lasciato oggetti parziali.
- Security Advisors: 12 tabelle con RLS ma senza policy e 26 funzioni SECURITY DEFINER eseguibili da authenticated. Sono warning generici da verificare: le tabelle sensibili sono intenzionalmente chiuse e le RPC devono validare ruolo/ownership internamente. Non revocare indiscriminatamente le RPC necessarie.
- Performance Advisors: 27 foreign key senza indice dedicato, 2 warning di initplan RLS su profiles, 8 indici non ancora usati e 5 tabelle con più policy permissive. Da valutare separatamente, senza modifiche automatiche.

### Verifica funzionale
- Le verifiche SQL read-only confermano la presenza delle colonne hidden_at/hidden_by, della tabella audit, dell'indice univoco dei report e delle funzioni helper.
- Verificati i controlli di visibilità hidden_at IS NULL nelle 14 RPC del lifecycle, il controllo del ranking padre in renqd_undo_battle_choice, e il vincolo deleted_by = auth.uid() per restore/cancellazione definitiva dell'autore.
- Non sono stati creati dati di prova né modificati ranking esistenti. Il collaudo con account reali resta da eseguire dal portale.

### Migrazioni storiche recuperate
- 20261117181748_renqd_battle_choice_undo.sql ricostruita dalla definizione live di renqd_undo_battle_choice.
- 20261117182046_renqd_speed_duration_up_to_180_minutes.sql ricostruita dalla definizione live di renqd_start_speed_session e dal vincolo duration_seconds <= 10800.
- I file sono stati aggiunti al repository per riallineare la cronologia; non sono stati riapplicati al database.

## 11. Dashboard e cancellazione definitiva degli account — 18 novembre 2026

### Decisioni
- La voce di navigazione amministrativa è stata rinominata **Dashboard** nei menu laterale e profilo; la route resta `/admin`.
- L'eliminazione definitiva è disponibile in entrambi i punti richiesti: elenco utenti e scheda account.
- L'azione è riservata a OWNER, non è disponibile sul proprio account e richiede di digitare lo username esatto per confermare.
- L'ultimo OWNER approvato/attivo è protetto.

### Implementazione repository
- `components/platform-shell.tsx`: etichetta Dashboard nei menu laterale e profilo.
- `components/admin-users-panel.tsx`: controllo di cancellazione nella scheda di ciascun account, visibile soltanto a OWNER e non sul proprio account.
- `app/(platform)/admin/users/[id]/page.tsx`: stesso controllo nella scheda dettagliata.
- `components/delete-account-button.tsx`: componente riutilizzabile con doppio passaggio di conferma, digitazione dello username e feedback.
- `app/(platform)/admin/actions.ts`: server action che ricontrolla sessione, ruolo OWNER e protezione self-delete, quindi invoca la funzione Edge.
- `supabase/functions/admin-delete-user/index.ts`: funzione Edge autenticata con `@supabase/server`; verifica nuovamente OWNER approvato, account target, conferma username e protezione dell'ultimo OWNER. Elimina i file personali tramite Storage API in tutti i bucket, rimuove le segnalazioni collegate ai Renq eliminati e gli inviti pendenti legati all'email, anonimizza i dati descrittivi negli audit log e nelle attività conservate, quindi elimina l'utente tramite Supabase Auth Admin API. Registra infine un evento `ACCOUNT_DELETED` senza identificativi del target.
- `supabase/config.toml`: configurazione della funzione `admin-delete-user`; la verifica dell'identità è gestita da `withSupabase({ auth: "user" })`, mentre i controlli di ruolo sono ripetuti lato funzione.
- `tsconfig.json`: il codice Deno delle Edge Functions è escluso dal progetto TypeScript Next.js; la funzione viene compilata/deployata separatamente da Supabase.

### Database e sicurezza
- Non è stata applicata alcuna migrazione SQL: la cancellazione usa le relazioni FK già presenti, con cascade o SET NULL, e l'API Auth/Storage.
- I riferimenti audit conservati vengono anonimizzati; i record di audit amministrativo restano consultabili senza username/email dell'account eliminato.
- L'audit dei vincoli FK ha individuato `ranking_items.custom_item_id` con `ON DELETE RESTRICT`: prima della cancellazione la funzione scollega i riferimenti ai `custom_items` dell'utente impostando `custom_item_id = NULL` e conserva `title_snapshot`, così i Renq di altri utenti non bloccano l'eliminazione e mantengono il titolo. I `custom_items` del target vengono poi eliminati dal cascade Auth.
- La verifica read-only del database live rileva attualmente **un solo OWNER approvato**. L'account OWNER corrente non può eliminare se stesso; gli altri account restano gestibili secondo i controlli di ruolo.

### Verifica e produzione
- Supabase Edge Function `admin-delete-user`: stato `ACTIVE`, versione 2, autenticazione utente gestita internamente da `withSupabase`.
- GitHub Actions `Code quality`: run #56, #57, #58, #59 e #60 conclusi con `success`; TypeScript, ESLint e build di produzione superati.
- Vercel Production: deployment `dpl_2afd4Kj3QbitL5UEz2JW2V9kdv49`, commit `0f47e48d689e1a3dfdfbd7e02faacf64f5c9eeca`, stato `READY`.
- Nessun account è stato cancellato durante l'implementazione. Il flusso irreversibile non è stato provato su account reali: il collaudo funzionale va eseguito soltanto su un account di test sacrificabile, mai su un account o contenuto reale da conservare.


## 12. Rifinitura esperienza Renqd — 18 novembre 2026

### Assessment del repository
- Confermato che la cronologia delle revisioni era presente ma resa come lista statica, senza controllo di espansione/compressione.
- Confermata la presenza di chiamate native `window.confirm()` in cinque componenti: esperienza ranking, dettaglio Renq pubblicato, cestino, elenco Renq e dashboard profilo/collezioni.
- Verificato che Speed Renq è la modalità temporizzata prevista: non esiste una quarta modalità separata «Timed Rank». Il drag-and-drop, la selezione multipla tramite checkbox, i controlli 30/60/90 secondi e la durata personalizzata in minuti sono già presenti nel repository.
- Il ripristino singolo/collettivo del cestino è già implementato; l'elenco personale ordina i Renq usando `created_at`, perciò il ripristino non deve assegnare una nuova data di creazione.
- Undo/Redo dell'editor pubblicato non viene introdotto: la decisione più recente conferma modifiche definitive con cronologia e non approva il ripristino delle versioni. L'annullamento dell'ultima scelta resta limitato alla Battle prima della finalizzazione.
- Il pulsante «Torna a →» resta fuori da questo intervento perché la destinazione è stata esplicitamente messa in pausa in attesa di una decisione.

### Modifiche repository
- Aggiunto `components/confirm-dialog.tsx`: conferma riutilizzabile con dialogo accessibile, gestione Escape, focus iniziale e focus trap, chiusura tramite Annulla o conferma, overlay e layout mobile.
- Sostituite le conferme native nei cinque componenti interessati, mantenendo distinte le azioni distruttive e le relative descrizioni.
- Resa espandibile/comprimibile la sezione Cronologia del Renq pubblicato; le revisioni continuano a essere consultive e non introducono rollback.
- Aggiunti gli stili condivisi della modale e del controllo Cronologia in `app/(platform)/platform.css`.

### Verifiche e limiti
- Implementazione repository: inclusa nel commit dedicato.
- Build/ESLint/TypeScript: da verificare tramite CI sul commit.
- Deployment Production: da verificare dopo il completamento della CI.
- Test funzionali reali (modali, focus/keyboard, flusso Battle, cronologia, cestino e Speed Renq): da eseguire.
- Nessuna migrazione SQL, modifica al database, dato applicativo o servizio esterno prevista da questo intervento.


## 13. Rifinitura UX e ordinamento globale — 18 novembre 2026

### Decisioni approvate
- Spinner interno al pulsante Accedi.
- Priorità catalogo Album: titolo esatto, artista esatto, risultati parziali.
- Reset completo della ricerca passando tra Album e Brani.
- Rimozione del campo Copertina personalizzata dal builder; copertina modificabile dopo la pubblicazione.
- Barra di avanzamento durante la creazione del Renq.
- Transizioni su tutte le pagine interne.
- Scroll automatico all'inizio di ogni nuovo passaggio del builder su mobile e desktop.
- Nascondere Elimina Renq nella schermata iniziale della Battle non avviata.
- Pari merito con numerazione progressiva globale (1, 2, 2, 3).
- Scroll interno delle liste lunghe, senza far scorrere la pagina circostante.

### Implementazione repository
- `components/auth-submit-button.tsx` e `app/(auth)/login/page.tsx`: stato pending con spinner dentro il pulsante Accedi.
- `app/api/catalog/music/route.ts` e `lib/catalog/registry.ts`: priorità globale tra provider ai match esatti del titolo album, poi agli album dell'artista esatto, infine ai risultati parziali; ordinamento stabile anche quando iTunes e MusicBrainz restituiscono risultati concorrenti.
- `components/create-renq-form.tsx`: cambio Album/Brani con reset di query, risultati, selezione e paginazione; rimossa la copertina personalizzata dal builder; scroll automatico ai nuovi passaggi; barra di avanzamento durante la creazione.
- `app/layout.tsx`, `components/page-transition.tsx` e `app/globals.css`: transizione breve al cambio di pathname a livello root, così copre anche le pagine interne fuori da PlatformShell (profili pubblici, collezioni e reveal), mantenendo stabili gli header locali e globale.
- `components/renq-experience.tsx`: nascosta l'azione Elimina Renq esclusivamente nella schermata iniziale della Battle non avviata.
- `components/renq-ranking-ui.tsx` e `app/api/rankings/route.ts`: calcolo progressivo delle posizioni e normalizzazione dei gruppi ex aequo contigui nell'editor pubblicato.
- `supabase/migrations/20261118161155_renqd_progressive_tie_positions.sql`: sostituisce le tre RPC Classic/riordino/Speed mantenendo le verifiche di ownership, approvazione, stato e hidden; i gruppi ex aequo condividono la posizione soltanto se consecutivi. Migrazione applicata al database live.
- `app/(platform)/platform.css`: contenitori delle liste lunghe con scroll interno nel builder, nell'esperienza ranking, nell'editor e nel risultato pubblicato; `app/(auth)/auth.css`: animazione dello spinner con rispetto di `prefers-reduced-motion`.

### Verifiche e limiti
- Commit applicativi: `eceec07122b21df7781a2e719f593eeb21be27d1` (UX principale), `a9874167fe822860be837cfecfbc7ef6573e5135` (transizioni globali), `112dc78fde6f871c4ec3ac8d9ecc8c7d48d2a4b4` (scroll del risultato pubblicato), `d0c96e2126e6fb0302befbfff8075395811dd1d6` (priorità globale catalogo, prima verifica ha rilevato un escape errato), `0e004ba920de64885f87e17490de8d6b3f2dc236` (correzione regex). GitHub Actions `Code quality`: run #65, #66, #67, #68 e #70 conclusi con `success`; il run #69 è fallito sul controllo TypeScript per l'escape della regex, corretto nel commit successivo e verificato dal run #70.
- Vercel Production: deployment `dpl_BqdmLawHWu5U66BFkixd9jV4XjRS`, commit `0e004ba920de64885f87e17490de8d6b3f2dc236`, stato `READY`; alias `renqd.app`, `renqd.vercel.app` e `www.renqd.app`.
- Migrazione Supabase `20261118161155_renqd_progressive_tie_positions` applicata con successo. Verifica SQL read-only della regola progressiva: posizioni attese `1, 2, 2, 2, 3, 4, 4, 5` per due gruppi ex aequo consecutivi e un elemento isolato. Le definizioni live delle tre RPC contengono il nuovo criterio.
- Audit dati preesistenti: 51 Renq con risultati e 687 elementi classificati; **zero** posizioni non coerenti con la numerazione progressiva. Nessun dato applicativo è stato modificato dalla migrazione.
- Advisor post-migrazione: nessun nuovo rilievo introdotto; restano i rilievi già noti (12 tabelle RLS senza policy, 26 funzioni SECURITY DEFINER eseguibili da authenticated, 27 FK senza indice, oltre agli altri warning già descritti nella sezione 6).
- Test funzionali ancora da eseguire: login pending state, priorità album/artista sui cataloghi reali, cambio Album/Brani, creazione con barra di avanzamento, transizioni, scroll step, Battle iniziale, pari merito con gruppi numerosi e liste lunghe su mobile/desktop. CI e deployment non sostituiscono questi test.


## 14. Nuova modalità Grade — 18 novembre 2026

### Decisioni e comportamento
- Grade è la quarta modalità del builder; supporta voti da 0 a 10 con un decimale.
- La classifica usa il voto decrescente e assegna la stessa posizione ai voti uguali; l'ordine manuale è limitato al gruppo ex aequo.
- Le etichette possono dipendere dalla posizione o dall'intervallo di voto, sono modificabili e non devono coprire necessariamente tutti i valori.
- Il punteggio è visibile accanto alla posizione; la media è accanto al titolo e considera soltanto i voti presenti.
- Gli elementi non valutati sono separati e non ricevono posizione/etichetta. La pubblicazione parziale è consentita se almeno un elemento è valutato; gli elementi senza voto restano nella sezione «Da valutare» anche dopo la pubblicazione.
- La pagina pubblicata consente di modificare voti, ordine interno ai pari merito e configurazione etichette; ogni modifica crea una revisione.
- Reveal include punteggi, etichette e una sezione separata per gli elementi non valutati.

### Database Supabase
- Progetto live: `dgbogctuqtxzckigccbf`.
- Migrazioni Grade applicate:
  - `20261118171627_renqd_grade_mode`: aggiunge `ranking_items.score numeric(3,1)`, `tie_order`, estende il vincolo modalità e aggiorna la RPC di creazione per accettare GRADE;
  - `20261118171904_renqd_grade_score_validation`, `20261118171915_renqd_grade_decimal_regex_fix`, `20261118171924_renqd_grade_decimal_regex_corrected`: correzione progressiva del validatore decimale; la versione finale usa un pattern che accetta un decimale e rifiuta più di una cifra decimale;
  - `20261118172157_renqd_grade_rpc_permissions`: limita le nuove RPC di Grade al ruolo authenticated, mantenendo i controlli di identità, approvazione e ownership;
  - `20261118172359_renqd_grade_partial_publication`: consente di completare e modificare un Grade con un sottoinsieme di voti; gli elementi non valutati restano senza posizione e non entrano nella media.
- Le RPC `renqd_complete_grade` e `renqd_update_grade_published` calcolano posizioni, pari merito, media e snapshot in modo transazionale.
- La migrazione è additiva: non modifica i dati dei ranking preesistenti.

### Repository
- `components/create-renq-form.tsx`: quarta card Grade e configurazione etichette per posizione/voto.
- `app/api/rankings/route.ts`: creazione GRADE, completamento, salvataggio snapshot e aggiornamento pubblicato.
- `components/grade-experience.tsx`: inserimento voti, progressione, ordinamento live, gestione manuale dei pari merito e sezione elementi da valutare.
- `app/(platform)/renq/[id]/page.tsx`: caricamento score e tie order e routing alla nuova esperienza.
- `components/saved-renq-detail.tsx`: media accanto al titolo, punteggi/etichette, sezione separata non valutati e modifica del Grade pubblicato.
- `components/renq-reveal.tsx`: punteggi/etichette e sezione non valutati nel Reveal.
- `app/(platform)/platform.css`: stili Grade responsive.
- Migrazioni versionate in `supabase/migrations`; il repository contiene 40 file SQL di migrazione al momento di questo aggiornamento.

### Verifiche
- Verificato sul database live: il vincolo `rankings_mode_check` accetta GRADE; `score` è `numeric(3,1)`; `tie_order` è integer; entrambe le RPC Grade esistono.
- Verificato il validatore: `7.3` è accettato e `7.34` è rifiutato.
- Test SQL transazionale con rollback: creazione di un Grade di prova con 4 elementi, 3 valutati e 1 non valutato; verificati pari merito, posizioni progressive, media 8,8 calcolata sui 3 voti, salvataggio snapshot e modifica pubblicata a 2 valutati/2 non valutati con media 9,0. Tutte le scritture del test sono state annullate; verifica successiva: zero ranking/elementi di test persistenti.
- GitHub Actions: i run di qualità sui commit fino a `42a37b4100c41c9fc1507df50ecdb99acf31533c` risultano success; il run sul successivo file di migrazione `e29b0bf7fccdc2738eaa86a1830e98f2664810dc` era ancora in corso al momento della verifica.
- Vercel Production: l'ultimo deployment READY osservato è sul commit `54f5d9109477eddf8650fdec092abb9dbbdf3cc5`; non comprende ancora tutte le modifiche Grade successive. Non considerare il rilascio finale completato finché un deployment del commit finale non risulta READY.
- Test funzionali dal browser autenticato su mobile/desktop ancora da eseguire. Non sono stati creati dati reali di Grade.



### Esito finale CI e deployment Grade
- GitHub Actions `Code quality` run **#44359022061** sul commit `d11378869280d25c27357d41a0d4005bddcdc9fe`: **success**. TypeScript, ESLint e build di produzione completati con esito positivo.
- Database Supabase: 40 migrazioni registrate e 40 file nel repository. Le colonne Grade e le due RPC sono presenti; EXECUTE è consentito ad authenticated e negato ad anon. I dati live preesistenti restano 56 ranking e 809 elementi; nessun ranking Grade di test è rimasto persistito.
- Il test SQL di rollback ha verificato la pubblicazione parziale, la media senza elementi non valutati, i pari merito, lo snapshot e la modifica pubblicata.
- **Deployment Production non completato:** Vercel ha rifiutato la creazione del deployment sul commit finale con HTTP 402, codice `api-deployments-free-per-day`: limite giornaliero del piano Hobby superato (risposta Vercel: riprovare dopo 24 ore oppure risolvere il requisito di piano/billing). Il runtime locale non dispone del Vercel CLI, quindi non è disponibile un fallback CLI autenticato. Nessuna impostazione di piano o billing è stata modificata.
- L'ultimo deployment Production READY osservato resta quello sul commit `54f5d9109477eddf8650fdec092abb9dbbdf3cc5`, precedente alle ultime modifiche Grade. **Non dichiarare Grade disponibile su `renqd.app` finché un deployment del commit finale non risulta READY.**
- Per completare il rilascio: dopo il ripristino della quota Vercel, creare un deployment Production dal branch `main` al commit `d11378869280d25c27357d41a0d4005bddcdc9fe`, attendere READY e poi svolgere il test funzionale autenticato su mobile e desktop.

### Deployment Production Grade completato — 18 novembre 2026
- Creato deployment Vercel Production `dpl_6Tjg6BvYJMQRcmuK6YhQsSNNg2ha` dal branch `main`, commit applicativo `d11378869280d25c27357d41a0d4005bddcdc9fe`.
- Stato Vercel verificato: **READY**. Build Next.js completata; compilazione, controllo TypeScript, generazione pagine statiche e finalizzazione build completati senza errori.
- Alias Production associati al deployment, incluso `https://renqd.app` (oltre a `renqd.vercel.app`, `renqd-opiteam.vercel.app` e `www.renqd.app`).
- Smoke test HTTP autenticazione: `/login` risponde correttamente; richieste anonime a `/home` e `/create` vengono instradate a `/login`, coerentemente con il modello chiuso.
- Il deployment conferma il rilascio del codice Grade in Production. Restano da eseguire i test funzionali autenticati end-to-end della modalità Grade su mobile e desktop; lo smoke test HTTP non li sostituisce.

## 15. Rifinitura Grade e contenimento liste lunghe — 18 novembre 2026

### Implementazione repository
- Commit applicativo su `main`: `50c6ed119541066011a1e4be863e6e30cbbe4347`.
- `components/create-renq-form.tsx`: impostazioni Grade con aggiunta/rimozione etichette, nomi iniziali Win/High/Safe/Low e cambio criterio che conserva il numero e i nomi delle etichette.
- `components/saved-renq-detail.tsx`: stessi controlli nell'editor del Grade pubblicato; le etichette vuote non vengono mostrate.
- `components/grade-experience.tsx`: nomi iniziali aggiornati e gestione sicura di etichette senza nome.
- `components/saved-renq-detail.tsx`, `components/renq-reveal.tsx` e `app/(platform)/platform.css`: etichette rese come badge colorati, con maggiore risalto nella pagina pubblicata e nel Reveal.
- `app/(platform)/platform.css`: contenimento delle liste dinamiche (builder, cataloghi, ranking, Grade e non valutati) con scroll interno e vincoli di altezza; nota di pubblicazione parziale distanziata dal pulsante.
- `components/profile-dashboard.tsx` e `components/my-renqs-browser.tsx`: etichetta esplicita Grade per i Renq creati con questa modalità.
- Nessuna modifica al database o alle migrazioni. Il limite dei 100 elementi resta invariato.

### Verifiche e produzione
- GitHub Actions Code quality run **#44387730519** sul commit `50c6ed119541066011a1e4be863e6e30cbbe4347`: **success**; TypeScript, ESLint e build di produzione superati.
- Vercel Production deployment `dpl_BB1dnVnJ73uY3km7HpXbGRU2b7E8`: **READY**, commit `50c6ed119541066011a1e4be863e6e30cbbe4347`; alias `renqd.app`, `renqd.vercel.app` e `www.renqd.app` associati.
- Smoke test anonimo: `/login` risponde 200; `/create` e `/home` vengono reindirizzate a `/login`, coerentemente con la piattaforma chiusa.
- Il collaudo funzionale autenticato delle nuove impostazioni Grade, delle liste lunghe e delle card profilo resta da eseguire su mobile e desktop.


## 16. Rimozione del limite di 100 elementi per Renq — 18 novembre 2026

### Decisione
- Rimosso il limite artificiale di 100 elementi per tutte le modalità: Renq, Battle Renq, Speed Renq e Grade.
- La classifica può contenere più di 100 elementi; restano soltanto i limiti tecnici intrinseci del database, delle richieste e degli eventuali cataloghi esterni, che non costituiscono un tetto applicativo di 100.

### Implementazione repository
- Commit applicativo su `main`: `6cba817dc3721c91da66655002b4ceaa82e30c97`.
- `components/create-renq-form.tsx`: rimossi i blocchi a 100 elementi per selezione multipla dal catalogo e inserimento manuale; le etichette Grade per posizione arrivano oltre il centesimo posto.
- `app/api/rankings/route.ts`: rimossi i controlli `>100` dalla creazione e dal riordino del Renq pubblicato; aggiornato il range massimo delle etichette Grade per posizione.
- `components/saved-renq-detail.tsx`: aggiornati gli intervalli Grade per posizione anche nell'editor pubblicato.
- `app/api/catalog/music/route.ts`: il fallback MusicBrainz per le discografie paginate usa blocchi da 100 risultati con `offset` e continua fino al totale dichiarato dal catalogo; 100 è solo la dimensione della pagina, non un tetto alla discografia.
- Migrazione `supabase/migrations/20261118201740_renqd_remove_100_item_ranking_limit.sql`: rimosso il tetto `sort_order <= 100` mantenendo `sort_order >= 1`; sostituita `renqd_create_ranking_with_items` rimuovendo il controllo sul numero massimo di elementi e preservando autenticazione, approvazione, validazione dei titoli e registrazione revisioni.

### Database e verifiche
- Migrazione applicata a Supabase; versione registrata `20261118201740`.
- Vincolo live verificato: `CHECK (sort_order >= 1)`; la funzione RPC live non contiene più il controllo `jsonb_array_length(items) > 100`.
- Test SQL transazionale end-to-end con 101 elementi: `renqd_create_ranking_with_items` e `renqd_complete_ranking` hanno completato correttamente il Renq; il risultato include la posizione 101. Transazione annullata con `ROLLBACK` e verifica successiva: zero ranking di test persistenti.
- GitHub Actions Code quality run **#116 / 44389478763** sul commit `6cba817dc3721c91da66655002b4ceaa82e30c97`: **success**; TypeScript, ESLint e build di produzione superati.
- GitHub Actions Code quality run **#120 / 44390542253** sul commit applicativo finale `6223a57e1f828809b42d377a09585831fa551989`: **success**; TypeScript, ESLint e build di produzione superati.
- Il commit di riallineamento del nome file migrazione è `02de964156d9f62eeaa6e96f30b551d6aa90c6fe`; GitHub Actions Code quality run **#117 / 44389589575**: **success**. Il successivo aggiornamento documentale è `6f09f272dd577f807ee4574df830d93d791fbca0`; run **#118 / 44389889808**: **success**.
- Vercel Production deployment applicativo finale `dpl_2RNXMoswPTfsfUbmS66Aw7ryEeM5`: **READY**, commit `6223a57e1f828809b42d377a09585831fa551989`; alias `renqd.app`, `renqd.vercel.app` e `www.renqd.app` associati.
- Test funzionale dal browser autenticato per la creazione e la pubblicazione di Renq con oltre 100 elementi resta da eseguire. Il test SQL verifica la RPC e il database, ma non sostituisce il collaudo UI end-to-end.


## 17. Correzione inserimento decimali in Grade — 18 novembre 2026

### Problema
- Durante la valutazione iniziale, il primo carattere numerico valido (ad esempio `1`) veniva immediatamente scritto nello stato del punteggio. L elemento passava subito dalla lista «Da valutare» alla classifica valutata, smontando il campo e interrompendo la digitazione di valori come `10` o `7,5`.

### Correzione repository
- `components/grade-experience.tsx`: introdotto `GradeScoreInput`, che mantiene la digitazione in uno stato locale e comunica il voto al ranking soltanto al blur o alla pressione di Invio.
- Accettati sia virgola sia punto come separatore decimale; i voti validi vengono normalizzati a una cifra decimale dopo il completamento dell inserimento. Il valore `10` viene riconosciuto come `10,0` e non viene salvato come `1` durante la digitazione.
- La modifica riguarda l inserimento dei voti nella fase di creazione Grade; ordinamento, pari merito, media e validazione server restano invariati.

### Verifiche
- Primo run CI #122 / `44391151404`: TypeScript superato, ESLint ha segnalato la sincronizzazione dello stato locale tramite effect; rimossa la sincronizzazione ridondante, perché il componente mantiene e normalizza autonomamente la bozza al commit.
- Commit applicativo correttivo su `main`: `9c46cff9a9026ed2a233125ed43cb61cc175854b`.
- GitHub Actions Code quality run **#123 / 44391390452** sul commit correttivo: **success**; `npm ci`, TypeScript, ESLint e build di produzione superati.
- Vercel ha segnalato `build-rate-limit` (upgrade/build limit) e non ha creato un deployment per il commit correttivo. L'ultimo Production READY verificato resta `dpl_2RNXMoswPTfsfUbmS66Aw7ryEeM5` sul commit `6223a57e1f828809b42d377a09585831fa551989`; la correzione Grade è quindi su `main` ma non ancora disponibile su `renqd.app`.
- Test manuale autenticato per `10`, `7,5`, `7.5`, `0` e cancellazione del voto: da eseguire dopo il rilascio.
- Nessuna modifica a database, migrazioni o dati applicativi.


## 18. Nuove funzionalità approvate — Appunti, anteprima discografia e ruota (19 novembre 2026)

### Decisioni e perimetro
- Approvate le specifiche di Appunti con cartelle/documenti, editor ricco, autosave, sincronizzazione realtime, esportazione PDF/Word e condivisione con invito/accettazione tramite Attività. Le autorizzazioni devono distinguere proprietario, collaboratore e OWNER di piattaforma; le cartelle condivise trasmettono l'accesso a contenuti futuri.
- Approvata l'anteprima dei brani della discografia con comportamento identico a quello già usato nelle classifiche album, sfruttando i metadati musicali esistenti e l'esclusività globale della riproduzione.
- Approvata una ruota temporanea nel builder, con pannello flottante spostabile/ridimensionabile, colori, animazione, vincitore, coriandoli e suoni opzionali. Nessun dato della ruota deve essere persistito.
- Multiplayer ranking rinviato fino al test delle tre funzionalità.

### Primo gruppo implementativo — anteprima e ruota
- Repository aggiornato su `main` dal commit di partenza `89381a5248f624f4012ff4ecdc079959fe1b1400`.
- La ruota e l'anteprima vengono implementate nel repository in questo gruppo. Nessuna migrazione Supabase prevista per queste due funzionalità.
- Appunti resta il successivo gruppo implementativo: richiede schema, RLS, API transazionali, inviti, notifiche in Attività e test realtime; non dichiarare la funzionalità disponibile finché non sono completate e verificate queste parti.


## 18. Appunti collaborativi — 19 novembre 2026

### Database e sicurezza
- Applicate a Supabase le migrazioni `20261119075809_renqd_notes_workspace`, `20261119075835_renqd_notes_folder_owner_inheritance` e `20261119075936_renqd_notes_permissions_hardening`.
- Create le tabelle `notes_folders`, `notes_documents` e `notes_collaborators`, con cartelle annidate, contenuti HTML limitati, inviti a livello cartella/documento e stati PENDING/ACCEPTED/DECLINED/REVOKED.
- RLS attiva su tutte le tabelle. Accesso ereditato per le cartelle condivise e per i relativi contenuti futuri; l'OWNER di piattaforma può leggere senza diventare collaboratore. La modifica richiede proprietà o collaborazione accettata; la gestione/eliminazione delle cartelle resta al proprietario.
- RPC transazionali per inviare inviti, accettare/rifiutare e revocare; l'invito genera una notifica `NOTES_INVITATION` in `user_notifications`. Le tabelle cartelle e documenti sono abilitate per Supabase Realtime.

### Implementazione applicativa
- Nuova area `/notes` collegata alla navigazione globale.
- Editor con formattazione di base, autosalvataggio, sincronizzazione realtime, esportazione PDF tramite stampa del browser e documento Word compatibile `.doc`.
- Inviti tramite username Renqd e gestione delle richieste nell'area `/inbox` / «Attività».
- I controlli server-side e RLS restano la fonte effettiva dei permessi; la UI non sostituisce le policy.
- Da completare: collaudo autenticato con account proprietario/collaboratore/OWNER, test su cartelle annidate e condivisione futura, verifica export in Word/PDF e test simultaneo realtime. Non considerare la funzionalità collaudata prima di questi test.


## 19. Hardening finale Appunti — 19 novembre 2026

- Aggiunta la migrazione `20261119080647_renqd_notes_owner_document_management`: il proprietario di una cartella può gestire anche i documenti creati sotto la propria gerarchia; le collaborazioni non attribuiscono ai collaboratori il potere di eliminare la cartella originale o revocare gli accessi altrui.
- L'area Attività mostra inviti Appunti con accettazione/rifiuto; la revoca aggiorna anche la notifica del destinatario.
- Il salvataggio del documento usa la versione `updated_at` attesa per impedire che due collaboratori si sovrascrivano silenziosamente. In caso di conflitto, la richiesta viene respinta e le modifiche locali restano nell'editor.
- Conteggio Supabase verificato dopo l'applicazione: 45 migrazioni. La sincronizzazione dei file SQL nel repository è completata con questo aggiornamento.


## 20. Schede interne e integrità cartelle — 19 novembre 2026

- Aggiunta la colonna `tabs` ai documenti Appunti: ogni documento può contenere fino a 30 schede interne, ciascuna con titolo e contenuto formattato; tutte le schede vengono salvate insieme con il controllo di versione.
- L'editor consente di aggiungere, rinominare con doppio clic e rimuovere schede, mantenendo sempre almeno una scheda. Le esportazioni includono tutte le schede.
- Aggiunto un trigger database per impedire cicli nella gerarchia delle cartelle.
- Migrazione applicata e sincronizzata: `20261119081029_renqd_notes_document_tabs_and_folder_cycle_guard`.


## 21. Sanitizzazione contenuti Appunti — 19 novembre 2026

- Aggiunto un trigger PostgreSQL che sanitizza sia il contenuto HTML principale sia quello di tutte le schede, anche in caso di scrittura diretta tramite API Supabase. Vengono rimossi script, elementi incorporati, attributi e tag non ammessi; restano i tag di formattazione supportati dall'editor.
- Verificata la funzione di sanitizzazione con un test SQL contenente script, attributi evento, immagini e link JavaScript: il risultato conserva soltanto markup consentito e testo.
- Migrazione applicata e sincronizzata: `20261119081512_renqd_notes_html_sanitization_guard`. Totale migrazioni Supabase: 47.


## 22. Hardening aggiuntivo sanitizzazione — 19 novembre 2026

- Rafforzata la funzione SQL di sanitizzazione per neutralizzare anche i caratteri di controllo usati come marcatori temporanei: test specifico verificato, il tentativo di ricostruire un tag HTML tramite tali caratteri resta testo inerte.
- Migrazione applicata e sincronizzata: `20261119081550_renqd_notes_sanitizer_control_character_guard`. Totale migrazioni Supabase: 48.


## 23. Collaborazione esplicita per OWNER — 19 novembre 2026

- Chiarito il modello dei permessi: l'OWNER di piattaforma può consultare tutti gli Appunti in sola lettura senza diventare collaboratore; se riceve e accetta esplicitamente un invito, opera come collaboratore sui contenuti condivisi. Non acquisisce per questo la gestione della cartella originale o degli inviti altrui.
- Migrazione applicata e sincronizzata: `20261119081709_renqd_notes_explicit_owner_collaboration`. Totale migrazioni Supabase: 49.


## 24. Stato inviti in Attività — 19 novembre 2026

- La risposta ad un invito (accettazione o rifiuto) viene ora registrata anche nel payload della notifica, così l'esito resta visibile dopo un nuovo accesso all'area Attività; anche la revoca è mostrata come tale.
- Migrazione applicata e sincronizzata: `20261119081742_renqd_notes_invitation_response_status`. Totale migrazioni Supabase: 50.


## 25. Identificazione collaboratori — 19 novembre 2026

- La lista delle condivisioni mostra ora lo username Renqd del collaboratore, invece di un identificativo tecnico. Lo username è salvato insieme all'invito ed è visibile solo ai partecipanti autorizzati e all'OWNER.
- Migrazione applicata e sincronizzata: `20261119082059_renqd_notes_collaborator_usernames`. Totale migrazioni Supabase: 51.


## 26. Realtime collaboratori Appunti — 19 novembre 2026

- Abilitata la tabella `notes_collaborators` su Supabase Realtime. L'elenco dei collaboratori e lo stato degli inviti si aggiornano anche quando un altro utente accetta, rifiuta o riceve una revoca mentre la cartella/documento è aperto.
- Migrazione applicata e sincronizzata: `20261119082218_renqd_notes_collaborators_realtime`. Totale migrazioni Supabase: 52.


## 27. Gate RLS per account approvati — 19 novembre 2026

- Rafforzate tutte le policy RLS e le funzioni di accesso/modifica Appunti: ogni operazione di lettura, creazione, modifica, eliminazione o consultazione delle collaborazioni richiede ora un account APPROVED. Il controllo è applicato anche alle richieste dirette a Supabase, non soltanto alle pagine Next.js e alle API applicative.
- Migrazione applicata e sincronizzata: `20261119082439_renqd_notes_approved_account_rls_gate`. Totale migrazioni Supabase: 53.


## 27. Chiusura controlli tecnici e deploy — 19 novembre 2026

- Branch di lavoro: `main`; commit applicativo verificato: `62da44d8bbe3f935d9910871a906e9dd1f754d57` (`Track active folder in notes realtime subscription`).
- GitHub Actions Code quality: TypeScript check, ESLint e Production build completati con esito `success` sul commit applicativo.
- Vercel Production: deployment `dpl_2ZtBNLvwZqifzrd5C6hwHsMu8Ejo` in stato `READY`; alias `renqd.app` verificato e associato allo stesso deployment.
- Supabase: 53 migrazioni registrate; repository: 53 file SQL. Conteggio allineato.
- La build include la route `/notes`; non sono stati eseguiti test end-to-end autenticati con due account reali. Condivisione, revoca e sincronizzazione richiedono ancora collaudo funzionale in ambiente utente.
- Esito: controlli statici e build superati; deploy Production completato. Nessuna dichiarazione di test end-to-end.


## 28. Rifinitura Appunti: UX, editor avanzato e tag — 19 novembre 2026

### Implementazione
- Le righe di cartelle e documenti mostrano il cursore pointer, hover, feedback di attivazione e transizioni d'ingresso delle viste; le animazioni rispettano `prefers-reduced-motion`.
- Ridisegnato il controllo di creazione cartelle con campo e pulsante dedicato, spaziature e allineamenti coerenti.
- Estesa la toolbar dell'editor: formattazione già presente, evidenziazione del testo, selettore colore del testo e inserimento di tabelle con dimensioni configurabili.
- L'HTML supportato include tabelle, celle, mark ed elementi font con colore esadecimale sicuro. Sanitizzazione applicata sia nell'API sia nel trigger PostgreSQL; gli attributi arbitrari e gli elementi attivi restano rimossi.
- Aggiunta la sezione «I tuoi tag» sotto «Le tue cartelle». I tag possono essere assegnati alle cartelle e ai documenti; un tag di cartella viene ereditato dalle sottocartelle e dai documenti discendenti. Ogni documento può avere tag aggiuntivi propri.
- I tag sono normalizzati in minuscolo, senza duplicati, massimo 20 per risorsa e 24 caratteri per tag. Il filtro mostra le risorse accessibili all'utente.
- L'assegnazione dei tag usa le policy RLS già presenti sulle righe di cartelle e documenti: non sono state introdotte tabelle esposte né allargati i permessi di lettura/modifica.
- File aggiornati: `components/notes-workspace.tsx`, `app/api/notes/route.ts`, `app/(platform)/notes/page.tsx`, `app/(platform)/platform.css`, `PROJECT_DECISIONS.md`.

### Database e migrazioni
- Aggiunte le colonne `tags text[] not null default '{}'` a `notes_folders` e `notes_documents`, con indici GIN e trigger di normalizzazione.
- Aggiornata la sanitizzazione HTML del documento per conservare tabelle, evidenziazioni e colori del testo in forma sicura.
- Migrazioni applicate a Supabase e allineate ai nomi nel repository:
  - `20261119083928_renqd_notes_tags_and_rich_editor.sql`;
  - `20261119084054_renqd_notes_tag_normalizer_hardening.sql`.
- Totale: **55 migrazioni nel database e 55 file SQL nel repository**.
- Verifiche SQL: colonne presenti e non nullable; RLS ancora abilitato su `notes_folders` e `notes_documents`; policy di lettura, inserimento, aggiornamento ed eliminazione invariate. Il test della normalizzazione conferma minuscole, rimozione duplicati e limite di lunghezza. Il test della sanitizzazione conserva tabella, mark e colore esadecimale e rimuove script e colori non sicuri.

### Verifiche e produzione
- GitHub Actions Code quality run **#170 / 44490200099** sul commit applicativo `778fb52d1e902ea32e944d7724ccfe0fc929f471`: **success**. `npm ci`, TypeScript, ESLint e Production build completati.
- Vercel Production deployment `dpl_3CQnLgbaPvB28WEcijbpKXuNUFZv`, commit `778fb52d1e902ea32e944d7724ccfe0fc929f471`: **READY**. Alias verificati: `renqd.app`, `renqd.vercel.app`, `www.renqd.app`.
- Smoke test HTTP: `/login` risponde 200; la richiesta anonima a `/notes` viene instradata alla pagina di login (`x-matched-path: /login`), coerentemente con l'accesso chiuso.
- Non è stato eseguito un test end-to-end autenticato su account reali. Da collaudare dall'interfaccia: assegnazione tag a cartelle/documenti, ereditarietà su sottocartelle e documenti, filtro tag, colori, evidenziazioni, tabelle, autosalvataggio e collaborazione in tempo reale.


## Specifiche confermate — multiplayer competitivo (19 novembre 2026)

- Confermato: allo scadere del timer competitivo il creatore decide tra Reveal e proroga.
- Confermato: le modifiche proposte alla classifica finale richiedono l'approvazione di tutti i partecipanti proprietari, incluso il proponente; un solo rifiuto respinge la proposta.
- Le altre scelte operative del questionario multiplayer/social restano da consolidare e non sono registrate come decisioni approvate.
- Le correzioni alle collezioni, al ritorno al profilo e all'allineamento dei metadati ranking sono in corso; non risultano ancora verificate da CI, deployment o test funzionali.

## Decisioni social e multiplayer consolidate — 19 novembre 2026
- Collaborativa: classifica condivisa, tutti modificano tutto in realtime. Competitiva: classifiche individuali nascoste; gli altri vedono solo Non iniziato/In corso/Finito.
- Massimo 8 partecipanti totali incluso il creatore; stessa tipologia obbligatoria; inviti singoli, multipli e link revocabili; abbandono resta incompleto; chiusura automatica a completamento di tutti o anticipata dal creatore; incompleti esclusi dalla fusione.
- Timer impostato dal creatore; alla scadenza sceglie Reveal o proroga; Reveal simultaneo e identico per tutti.
- Fusione: Classic Borda + primi posti; Battle vittorie; Speed posizione media; Grade ex aequo.
- Modifiche post-pubblicazione: approvazione di tutti, incluso il proponente; un rifiuto respinge.
- Messaggistica tramite richieste, cooldown unilaterale di 30 giorni dopo rifiuto, chat completa con reazioni/risposte/modifica/cancellazione e conferme di lettura.
- Social solo Follow, feed pubblico personalizzabile e Scopri personalizzato su follow/interessi/attività.

## Verifica commit UI — 19 novembre 2026
- Commit corrente: 843ed1302bf21a3e6a65d822fb1a5a8c865b8783 su main.
- GitHub Actions Code quality run #174: TypeScript, ESLint e Production build completati con esito success.
- Deployment Production automatico del commit annullato intenzionalmente; il commit non è pubblicato. Ultimo deployment Production READY precedente: commit 7ffa974dc88d3af65a96e000843157751af142da.
- Le modifiche collezioni, ritorno al profilo e allineamento metadati sono presenti nel repository; test funzionali autenticati non ancora eseguiti.
- Multiplayer, DM, social/feed e Scopri non sono ancora implementati. Non dichiarare completato né distribuire il rilascio cumulativo finché codice, migrazioni, RLS, realtime, build e test non siano verificati.

## 30. Audit Appunti, Follow privati e realtime — 19 novembre 2026

### Stato verificato su main
- Commit applicativo verificato: `7d91c25801a5a35126e1a7f55e9f9698c86cf833`.
- GitHub Actions Code quality run #179: TypeScript, ESLint e Production Build tutti `success`.
- Le modifiche restano non pubblicate in Production. Ultimo deployment Production READY: commit `7ffa974dc88d3af65a96e000843157751af142da`.
- Repository e database contengono 57 migrazioni SQL corrispondenti.

### Appunti — hardening e UX
- Migrazione `20261119102148_renqd_notes_identity_guard.sql` applicata.
- Trigger BEFORE UPDATE impediscono di alterare owner, cartella e data di creazione di cartelle/documenti; `updated_by` viene imposto all'utente autenticato.
- Test SQL transazionali superati: tentativi di modifica dei riferimenti identitari bloccati; `updated_by` corretto; record temporanei rimossi.
- Normalizzazione tag e sanitizzazione HTML verificate con input di prova.
- Nell'editor sono stati sostituiti i prompt/conferme native con dialoghi interni per eliminazione, rinomina schede e inserimento tabelle.
- Le tabelle Appunti e collaboratori sono nella pubblicazione Realtime; il collaudo UI autenticato non è ancora stato eseguito.

### Follow privati — hardening DB e Activity
- Migrazione `20261119102637_renqd_follow_privacy_requests_realtime.sql` applicata.
- Il database impone `PENDING` per i profili privati e `ACCEPTED` per quelli pubblici, indipendentemente dal valore inviato dal client; sono ammessi solo profili target approvati.
- Le relazioni Follow non possono cambiare follower/destinatario; soltanto il destinatario può accettare una richiesta pendente. Il rifiuto elimina la richiesta tramite RPC protetta.
- Le richieste private generano una notifica `FOLLOW_REQUEST`; l'accettazione genera `FOLLOW_ACCEPTED`.
- `user_follows` e `user_notifications` sono nella pubblicazione Realtime. Activity gestisce le richieste Follow e si aggiorna in tempo reale; il pulsante Follow sincronizza lo stato via Realtime.
- Test SQL transazionali superati: follow pubblico forzato ad ACCEPTED, follow privato forzato a PENDING, notifica generata, auto-approvazione del mittente bloccata, accettazione/rifiuto del destinatario funzionanti. Relazioni e notifiche di prova rimosse; privacy del profilo ripristinata.

### Collaudi e blocchi ancora aperti
- La ruota è integrata in `/create`; l'anteprima musicale è disponibile nell'elenco di selezione/riepilogo dei brani; Appunti è implementato. Queste tre funzionalità non hanno ancora un collaudo end-to-end autenticato su browser.
- Il percorso `/u/[username]` continua a nascondere completamente i profili privati ai non proprietari. La richiesta Follow privata è protetta e gestibile lato database/Activity, ma manca ancora un punto d'ingresso UI per inviarla a un profilo privato.
- Prima di completare Scopri serve definire cosa vede un non-follower di un profilo privato: solo un risultato minimo (username/nome/avatar e pulsante Follow) oppure nessuna scheda profilo e richiesta avviabile soltanto da un altro punto.
- Feed personalizzato, DM 1:1 e interfaccia completa Messaggi/Attività non sono ancora implementati. Il multiplayer ranking resta subordinato al collaudo delle tre funzionalità prioritarie, come da decisioni di progetto.
- Nessun deploy cumulativo Production eseguito.


## 31. Accesso profili privati, liste Follow e fondazione DM — 19 novembre 2026

### Follow e profili privati
- Migrazione `20261119103354_renqd_private_profile_accepted_followers` applicata a Supabase.
- La policy RLS `public_profiles_read_approved` consente la lettura del profilo privato al proprietario e ai follower con relazione `ACCEPTED`; gli utenti non follower continuano a non ottenere righe.
- La pagina `/u/[username]` verifica anche la relazione Follow accettata e mostra un'indicazione di profilo privato.
- Test SQL con ruolo `authenticated`: follower accettato legge 1 profilo; utente non follower legge 0 profili. Test transazionale annullato senza modificare dati persistenti.
- Nel profilo personale sono stati aggiunti elenchi distinti Follower e Seguiti, con apertura dei profili consultabili e fallback neutro per profili privati non accessibili all'utente corrente.

### Messaggistica diretta — fondazione database
- Migrazione `20261119103642_renqd_direct_messaging_foundation` applicata a Supabase.
- Tabelle create: `direct_message_requests`, `direct_conversations`, `direct_messages`, `direct_message_reactions`, `direct_conversation_reads`.
- RLS attiva e forzata su tutte le tabelle; lettura limitata ai partecipanti, invio/modifica/eliminazione messaggi al mittente, reazioni all'utente che le crea, letture al partecipante.
- RPC protette per inviare una richiesta e per accettarla/rifiutarla. Il rifiuto registra `responded_at`; la richiesta successiva nella stessa direzione è bloccata per 30 giorni, mentre la direzione inversa resta indipendente.
- L'accettazione crea una conversazione unica per la coppia; notifiche DM_REQUEST, DM_REQUEST_ACCEPTED e DM_REQUEST_DECLINED vengono registrate in Attività.
- Trigger per impedire modifiche ai riferimenti del messaggio, verificare le risposte nella stessa conversazione, marcare modifiche/eliminazioni e aggiornare `last_message_at`.
- Realtime abilitato per richieste, conversazioni, messaggi, reazioni e letture.
- Test SQL transazionale: richiesta, accettazione, creazione conversazione, invio messaggio, reazione, lettura e isolamento da utente estraneo superati. Nessun dato di test persistente.

### Stato ancora aperto
- La UI di messaggistica (tab Messaggi, elenco conversazioni, chat, richieste DM in Attività, emoji/reazioni/risposte/modifica/eliminazione e conferme di lettura) non è ancora implementata. Il backend DM non va considerato funzionalità completa.
- Restano da completare la UI di ricerca/Scopri e il feed personalizzato.
- La pagina di profilo privato è accessibile solo dopo accettazione Follow; non è ancora disponibile una scheda minima del profilo privato per i non follower. Questa scelta resta da confermare prima di esporre informazioni o una preview in Scopri.
- CI sul commit `3d07a97adbd4f3038aa89fdc2c2d89f90ab58a90`: TypeScript ed ESLint superati; build di produzione in esecuzione al momento dell'aggiornamento.
- Nessun deployment Production eseguito.


## 32. Inbox Messaggi/Attività e chat dirette — 19 novembre 2026

### Implementazione repository
- L'area `/inbox` è stata organizzata in due sezioni: **Messaggi** e **Attività**, con contatori non letti sincronizzati nello stato della UI.
- La sezione Messaggi carica le conversazioni private, l'ultimo messaggio, il conteggio dei messaggi non letti e lo stato di lettura del destinatario.
- Chat realtime: invio testo, emoji nel testo, risposte, reazioni rapide, modifica e cancellazione del proprio messaggio, ricevute di lettura.
- La cancellazione è soft: il testo viene svuotato e resta il record per la coerenza della conversazione; un messaggio eliminato non può essere ripristinato.
- In Attività sono gestite le richieste DM con Accetta/Rifiuta e apertura della chat dopo l'accettazione; sono mostrati gli esiti di accettazione/rifiuto.
- Nei profili consultabili è presente l'azione per inviare una richiesta di messaggio oppure aprire una conversazione esistente.
- La UI si adatta al mobile con elenco conversazioni e pannello chat separati.

### Database e sicurezza
- Migrazione `20261119103813_renqd_dm_participant_profile_access`; la policy consente ai partecipanti a una conversazione DM di leggere il profilo dell'altro partecipante, anche se privato.
- Migrazione `20261119104436_renqd_direct_message_delete_guard` applicata: impedisce il ripristino di messaggi eliminati e rende non alterabili i metadati di eliminazione/modifica.
- Il database e il repository contengono **62 migrazioni SQL**, con versioni e nomi allineati.
- Test SQL transazionali superati: invio richiesta, rifiuto e cooldown unilaterale 30 giorni; richiesta inversa consentita; accettazione e creazione conversazione; invio, modifica e soft-delete; reazioni e letture; lettura negata a utenti estranei; profilo privato visibile al partecipante DM ma non a estranei.
- Nessun record di test persistente: tutte le prove sono state eseguite in transazioni annullate.

### Verifiche ancora necessarie
- La UI DM è implementata nel repository, ma non è ancora collaudata end-to-end con due account autenticati. Da testare: richieste e notifiche in Attività, chat simultanea su due browser, aggiornamenti Realtime, reply, reazioni, modifica/eliminazione e ricevute di lettura.
- Il conteggio dei messaggi non letti è stato spostato nella RPC `renqd_direct_unread_counts`, così non dipende da un campione limitato di messaggi. I badge delle tab vengono inizializzati dai conteggi server; l'aggiornamento del badge dopo ogni azione nella vista corrente resta da rifinire.
- Il punto d'ingresso per inviare richieste a profili privati non follower resta limitato dalla decisione ancora da confermare sulla preview minima del profilo privato in Scopri.
- CI #183 sul commit `7b01e84`: success per TypeScript, ESLint e build. I run #184/#185/#186 hanno rilevato un errore di sintassi JSX in `components/direct-messages.tsx`; i run #187/#188 hanno rilevato setState sincroni in effect. La componente è stata riscritta e gli aggiornamenti derivati da effect sono stati rimossi nei commit successivi. Il run #192 sul commit `8995d5c` è in corso.
- Nessun deployment Production eseguito.


## 33. Integrità delle richieste DM e conteggio unread lato database — 19 novembre 2026

- Migrazione `20261119104722_renqd_direct_messaging_integrity_and_unread` applicata e sincronizzata.
- Se esistono richieste DM pendenti in entrambe le direzioni, l'accettazione di una risolve entrambe e crea una sola conversazione; le notifiche relative vengono aggiornate con lo stato ACCEPTED e l'ID conversazione.
- Il rifiuto aggiorna anche la notifica del destinatario; al mittente arriva la notifica di rifiuto. Il cooldown unilaterale di 30 giorni resta applicato alla sola direzione rifiutata.
- Aggiunta la RPC `renqd_direct_unread_counts`, che calcola lato database i messaggi non letti per ciascuna conversazione, considerando l'ultimo timestamp di lettura e ignorando i messaggi eliminati.
- Test SQL transazionale superato: due richieste reciproche diventano ACCEPTED, viene creata una sola conversazione, unread passa da 1 a 0 dopo la lettura. Tutti i dati di test sono stati annullati con rollback.
- Conteggio verificato: 62 file SQL nel repository e 62 migrazioni registrate su Supabase.
- Ultimo commit verificato: `8995d5c03a5e341877fe674dfc4e50b5c711fda6`. CI #192 ancora in esecuzione; nessun deploy Production.


## 34. Rifinitura tecnica inbox e chat realtime — 19 novembre 2026

### Modifiche repository
- La pagina server `/inbox` usa la RPC `renqd_direct_unread_counts` per i conteggi non letti; il risultato RPC è tipizzato esplicitamente per TypeScript strict.
- L'apertura di una conversazione carica i messaggi senza aggiornamenti sincroni di stato dentro l'effect React. Il caricamento viene avviato dopo il mount e la selezione utente mostra lo stato di caricamento.
- Gli aggiornamenti Realtime di `direct_conversations` ricaricano anteprima dell'ultimo messaggio, ordine delle conversazioni e conteggi unread dal database.
- I controlli statici hanno richiesto diverse iterazioni; il run GitHub Actions **#199** sul commit `30f04b7f6a6ef003cac6837feab81293a011c48e` ha completato con successo **TypeScript, ESLint e Production Build**.

### Verifiche Supabase
- Confermate 62 migrazioni sia nel repository sia nel database live.
- Le cinque tabelle DM (`direct_message_requests`, `direct_conversations`, `direct_messages`, `direct_message_reactions`, `direct_conversation_reads`) hanno RLS abilitata e forzata e sono nella pubblicazione `supabase_realtime`.
- Le RPC `renqd_respond_direct_message_request` e `renqd_direct_unread_counts` sono eseguibili da `authenticated` e non da `anon`.

### Stato non ancora concluso
- Il collaudo end-to-end con due account autenticati non è stato eseguito: richieste DM, chat simultanea, realtime, reazioni, reply, modifica/eliminazione e conferme di lettura restano da verificare nel browser.
- Il badge complessivo della tab Messaggi/Attività non è ancora sincronizzato con tutte le modifiche locali della rispettiva vista; i conteggi iniziali sono server-side e la lista chat aggiorna i propri conteggi realtime.
- La preview dei profili privati per i non-follower resta non esposta, in attesa della decisione UX già indicata nella sezione 31.
- L'anteprima dell'ultimo messaggio nell'elenco realtime usa una query batch limitata a 2.000 messaggi; da sostituire con una lettura per-conversazione lato database se il volume cresce.
- Le tre verifiche prioritarie prima del multiplayer restano Appunti, anteprima discografia e ruota, tutte da collaudare end-to-end autenticato.
- Nessun deployment Production eseguito. L'ultimo Production READY resta il commit `7ffa974dc88d3af65a96e000843157751af142da`.


## 35. Piano di collaudo aggiornato — 19 novembre 2026

- Su richiesta esplicita dell'utente, il collaudo manuale dell'interfaccia sarà concentrato in **un'unica sessione finale**, dopo il completamento di tutte le modifiche, multiplayer incluso.
- È superato il precedente gate che subordinava l'avvio del multiplayer al collaudo manuale preliminare di Appunti, anteprima discografia e ruota. Le tre funzionalità restano incluse nel collaudo finale.
- Non vengono sospesi i controlli tecnici durante lo sviluppo: CI completa (TypeScript, ESLint, build), audit DB, migrazioni allineate, test SQL transazionali, RLS/RPC/Realtime/Storage e verifiche di sicurezza restano obbligatori per ogni gruppo di modifiche.
- Il test finale dell'utente dovrà coprire i flussi completi, compresi multiplayer collaborativo/competitivo, inviti, timer, Reveal, fusione risultati e proposte di modifica post-pubblicazione.
- Nessun deployment Production intermedio. Un unico deploy cumulativo dopo completamento tecnico e collaudo finale.


## 36. Fondazione multiplayer — schema sessioni, inviti e accessi (19 novembre 2026)

### Database live
- Applicata la migrazione `20261119110245_renqd_multiplayer_session_foundation`.
- Aggiunte le tabelle `ranking_multiplayer_sessions`, `ranking_session_results`, `ranking_session_proposals`, `ranking_session_proposal_votes` e `ranking_invite_links`.
- Estesa `ranking_participants` con avanzamento individuale (`NOT_STARTED`, `IN_PROGRESS`, `FINISHED`, `INCOMPLETE`), completamento, abbandono e ultima attività.
- RLS abilitata e forzata sulle cinque nuove tabelle; accesso Data API concesso soltanto ad `authenticated` e letture governate da policy. Risultati competitivi leggibili dal proprietario prima del Reveal e da tutti i partecipanti soltanto dopo il Reveal.
- Le nuove tabelle e quelle necessarie alla sincronizzazione sono state aggiunte a `supabase_realtime`; le verifiche SQL confermano RLS, FORCE RLS sulle nuove tabelle e presenza nella pubblicazione.
- Aggiunti RPC protetti per creare una classifica multiplayer, invitare utenti approvati tramite username, rispondere agli inviti, creare/revocare link d'invito, unirsi tramite link, avviare la sessione, aggiornare lo stato e gestire Reveal/proroga.
- Applicata la migrazione correttiva `20261119110324_renqd_multiplayer_invitation_hardening` per normalizzazione username, reinvito dopo rifiuto/revoca e validazione scadenza link.
- Totale migrazioni live: **64**. Le due migrazioni devono essere aggiunte al repository con gli stessi nomi/versioni.

### Architettura e limiti attuali
- Le sessioni supportano modalità `COLLABORATIVE` e `COMPETITIVE`, durata configurabile 1–1440 minuti e limite massimo 8 partecipanti incluso il creatore.
- La creazione della classifica e della sessione avviene in un'unica RPC transazionale; il creatore viene registrato come partecipante accettato.
- Gli inviti nominativi sono per username di account approvati; i link condivisibili conservano soltanto SHA-256 del token e possono essere revocati.
- La fusione dei risultati, il completamento automatico, la UI di sessione e la gestione delle proposte post-pubblicazione non sono ancora implementati. Le RPC di Reveal attuali portano allo stato `AWAITING_DECISION`; la finalizzazione effettiva sarà aggiunta nella fase successiva.
- Nessun deploy Production. I test SQL di flusso completo saranno eseguiti dopo aver completato le RPC di finalizzazione e le relative integrazioni; il collaudo UI resta nella sessione unica finale richiesta dall'utente.


## 37. Multiplayer: flussi completi, fusione, Reveal e proposte — 19 novembre 2026

> Questa sezione aggiorna e supera le limitazioni riportate nella sezione 36: il multiplayer non è più soltanto una fondazione schema/inviti, ma è integrato nei flussi di creazione, ranking, sessione e pubblicazione.

### Implementazione nel repository
- La creazione da `/create` consente di scegliere sessione collaborativa o competitiva, durata della sessione e numero massimo di partecipanti. Ranking e sessione vengono creati con una singola RPC transazionale.
- `/multiplayer/[rankingId]` gestisce lobby, inviti per username, link condivisibili, revoca di inviti/link, avvio, partecipanti e stati individuali.
- `/multiplayer/join` gestisce l'accesso tramite link. Gli inviti ricevuti sono visibili in Attività, con Accetta/Rifiuta e apertura della sessione.
- Le esperienze Classic, Battle, Speed e Grade ricevono il contesto multiplayer:
  - **Collaborativa:** un'unica classifica condivisa, con aggiornamenti Realtime.
  - **Competitiva:** risultati individuali separati; prima del Reveal ogni partecipante vede soltanto il proprio risultato e gli stati degli altri.
- Speed usa il timer configurato nella classifica; in collaborativa il timer è condiviso, in competitiva è individuale.
- Il creatore può concludere anticipatamente. Alla scadenza può svelare o prorogare; se nessuno ha completato, la sessione viene annullata senza pubblicare un risultato.
- Il completamento di tutti i partecipanti attivi provoca il Reveal automatico. Gli incompleti sono esclusi dalla fusione.
- Dopo il Reveal i partecipanti inclusi possono proporre modifiche. La proposta viene applicata soltanto con approvazione unanime, compreso il proponente; un solo rifiuto la respinge.
- Le notifiche degli inviti pendenti vengono aggiornate a REVOCATO quando il creatore revoca l'invito o la sessione termina.

### Fusione e regole applicate
- Classic: Borda con spareggio sul numero di primi posti.
- Battle: somma delle vittorie.
- Speed: posizione media, con ex aequo.
- Grade: media dei voti e conservazione degli ex aequo.
- La fusione viene salvata una sola volta e il risultato pubblicato è identico per tutti i partecipanti.

### Database, sicurezza e migrazioni
- Applicate le migrazioni multiplayer dalla `20261119110245` alla `20261119121709`, comprese fusioni, collaborazione, progressi, timer Speed, proposte unanimi, protezioni sugli ordinamenti, stati terminali, chiusura anticipata, revoca notifiche e annullamento delle sessioni senza completamenti.
- Totale: **83 migrazioni SQL** nel repository e **83** su Supabase; versioni e nomi allineati.
- Le cinque tabelle multiplayer (`ranking_multiplayer_sessions`, `ranking_session_results`, `ranking_session_proposals`, `ranking_session_proposal_votes`, `ranking_invite_links`) hanno RLS abilitata e forzata e sono nella pubblicazione Realtime.
- Tutte le RPC multiplayer verificate sono eseguibili da `authenticated` e non da `anon`.
- Le funzioni impediscono di riaprire o modificare una partecipazione già FINISHED; le decisioni Reveal/proroga sono bloccate prima della scadenza; la chiusura anticipata richiede il creatore.
- Le sessioni senza alcun partecipante FINISHED vengono annullate e non producono una classifica pubblicata.

### Test tecnici eseguiti
- Test SQL transazionali competitivi per tutti e quattro i tipi, con asserzioni sui risultati della fusione: Classic (Borda e primi posti), Battle (vittorie), Speed (posizione media) e Grade (media ed ex aequo).
- Test SQL collaborativi per Classic, Battle, Speed e Grade, compresi aggiornamenti condivisi, completamento dei partecipanti e Reveal.
- Test delle proposte post-pubblicazione: approvazione unanime con applicazione della modifica/revisione e rifiuto con classifica invariata.
- Test di inviti per username, accettazione, link di invito, revoca del link, revoca automatica degli inviti pendenti e aggiornamento della relativa notifica.
- Test dei terminal state: blocco modifiche dopo FINISHED, idempotenza del completamento, rifiuto del Reveal anticipato, chiusura anticipata e annullamento quando nessuno completa.
- Test completati in transazioni annullate: nessun ranking, proposta o dato di prova è rimasto nel database.
- RLS/FORCE RLS, Realtime e privilegi RPC verificati sulle tabelle e funzioni multiplayer.

### CI e rilascio
- GitHub Actions **#253, #254, #255, #256, #257, #258 e #259**: tutte concluse con successo su TypeScript, ESLint e Production Build.
- Ultimo commit applicativo verificato: `586dc8e503e7d4210c2500febdc29587e1b3de90`.
- Nessun deploy Production eseguito.

### Verifiche ancora da fare e lavoro successivo
- Il collaudo browser end-to-end con due account non è stato eseguito volutamente: sarà parte dell'unica sessione finale richiesta dall'utente.
- Restano da implementare Feed e Scopri social: feed delle attività pubbliche dei seguiti, filtri per tipologia, ricerca globale e suggerimenti.
- Resta da definire l'entry point UX minimo per inviare una richiesta Follow a un profilo privato non ancora seguito; la pagina del profilo privato continua correttamente a non essere visibile ai non-follower.
- Il badge complessivo Messaggi/Attività e l'aggiornamento locale di tutti i contatori inbox richiedono ancora una rifinitura.
- Appunti, anteprima discografia e Ruota restano incluse nel collaudo finale.
- Nessun deployment Production intermedio: un unico rilascio cumulativo dopo completamento di tutte le modifiche e collaudo finale.


## 38. Multiplayer: integrità dei risultati e stati terminali — 19 novembre 2026

> Aggiornamento successivo alla sezione 37. Questo blocco sostituisce il conteggio migrazioni e il riferimento all'ultimo commit riportati nella sezione precedente.

### Ulteriori protezioni server-side
- `renqd_submit_multiplayer_result` valida che lo snapshot contenga tutti gli elementi una sola volta.
- Grade competitivo: almeno un voto obbligatorio; valori limitati a 0–10 con precisione massima a un decimale.
- Battle competitivo: ogni elemento deve avere un numero intero non negativo di vittorie.
- Classic/Speed competitivi: posizioni intere nel range valido, progressive e senza salti; ex aequo consentiti solo se abilitati e con gruppi coerenti.
- `renqd_save_multiplayer_progress` verifica la corrispondenza univoca degli elementi dello snapshot.
- `renqd_mark_multiplayer_finished` controlla il completamento specifico della modalità: ordinamento Classic completo, confronti Battle conclusi, almeno un voto Grade. Speed può essere concluso soltanto tramite la RPC del timer condiviso.
- La RPC Battle rifiuta sessioni che non sono di tipo Battle.
- La RPC dell'ordine condiviso rifiuta mappe ex aequo non valide, gruppi singoli, elementi estranei e pari merito quando non consentiti.
- Corretto un errore runtime nella verifica della mappa JSONB dei pari merito; la migrazione successiva sostituisce la funzione con il conteggio compatibile.

### Stati terminali
- Ripristinata dopo l'hardening la logica di Reveal, proroga, chiusura anticipata e annullamento delle sessioni senza completamenti.
- Se tutti i partecipanti diventano incompleti senza che nessuno abbia completato, la sessione viene annullata e non viene pubblicato un risultato.
- La chiusura anticipata del creatore svela il risultato se almeno un partecipante ha completato; altrimenti annulla la sessione.
- Il Reveal alla scadenza con zero partecipanti completati annulla la sessione invece di tentare una fusione vuota.

### Test tecnici aggiuntivi
- Verificati nuovamente i quattro algoritmi competitivi con asserzioni sui piazzamenti finali.
- Verificati i blocchi su Grade vuoto, posizioni fuori range, completamento collaborativo prematuro, Battle avviata su un ranking non Battle e Speed concluso senza timer.
- Verificati pari merito consentiti e vietati in base alla configurazione.
- Verificati completamento collaborativo Grade e Battle dopo i controlli server-side aggiornati.
- Verificati chiusura anticipata, annullamento per zero completamenti e annullamento automatico quando tutti sono incompleti.
- Tutti i test sono stati eseguiti in transazioni rollback.

### Stato aggiornato
- Totale: **86 migrazioni SQL** nel repository e **86** su Supabase, tutte allineate.
- GitHub Actions **#260, #261 e #262**: success su TypeScript, ESLint e Production Build.
- Ultimo commit applicativo: `af5796204ca82244da9ac5f325e6961a7ec3dd5a`.
- Nessun deploy Production.
- Il collaudo browser end-to-end resta rinviato all'unica sessione finale richiesta dall'utente. Feed/Scopri e i gap social elencati nella sezione 37 restano il prossimo lavoro.

## 39. Feed social e Scopri — 19 novembre 2026

### Feed
- Aggiunta la pagina autenticata `/feed`, collegata alla navigazione desktop e mobile.
- Il Feed mostra le attività pubbliche dei profili seguiti con relazione Follow in stato `ACCEPTED`.
- Tipologie supportate e filtrabili: pubblicazione Renq, Mi piace e commento.
- Filtri e caricamento progressivo lato server; limite di 50 eventi per pagina e cursore temporale.
- Ogni scheda collega al profilo pubblico dell'autore e al Renq pubblicato.
- Gli avatar vengono risolti tramite il servizio server-side `getProfileMediaUrl`, senza esporre percorsi privati grezzi.

### Raccolta delle attività
- Il trigger sulla prima pubblicazione registrata tramite `savedAt` crea `RANKING_PUBLISHED` soltanto per ranking completati, LIVE, pubblici, non nascosti/non eliminati e con profilo autore pubblico.
- Trigger su `ranking_likes` e `ranking_comments` registrano rispettivamente `RANKING_LIKED` e `RANKING_COMMENTED`, solo quando il Renq è pubblicamente visibile.
- I commenti già eliminati non generano eventi.
- Backfill iniziale delle attività già esistenti: 14 pubblicazioni, 1 Mi piace e 2 commenti. Gli identificatori sorgente dei Mi piace/commenti evitano duplicazioni nelle successive registrazioni.
- La tabella `ranking_activity` mantiene RLS; la lettura del Feed avviene esclusivamente tramite RPC server-side con controllo utente approvato, Follow accettato e visibilità pubblica del ranking e del profilo.

### Scopri e ricerca
- La pagina `/explore` ora integra ricerca globale di profili e Renq pubblicati.
- In assenza di query propone profili e classifiche; i profili vengono ordinati considerando follower in comune, numero di follower e categorie di ranking condivise.
- La ricerca mostra soltanto ranking completati, salvati, LIVE, pubblici e appartenenti a profili pubblici.
- I profili privati non vengono esposti come profili pubblici: quando cercati per username, la preview restituisce soltanto username e indicazione di profilo privato, senza avatar, nome visualizzato, bio o altre informazioni. Dalla preview è possibile inviare la richiesta Follow; il database la registra come `PENDING` e genera la notifica in Attività.
- I propri ranking non vengono proposti nella sezione Renq da scoprire.

### Database e sicurezza
- RPC aggiunte: `renqd_get_social_feed` e `renqd_discover_social`.
- Entrambe richiedono account approvato; esecuzione concessa ad `authenticated` e negata ad `anon`.
- Il Feed non restituisce attività di utenti non seguiti, profili privati o ranking non pubblici.
- La ricerca dei profili privati applica la preview minima username-only. I dati completi restano protetti dalle policy RLS già presenti.
- Migrazioni social registrate e allineate tra repository e Supabase: `20261119131125`, `20261119131159`, `20261119131442`, `20261119131659`, `20261119132118`.
- Totale aggiornato: **91 migrazioni SQL** nel repository e **91** su Supabase, versioni e nomi allineati.

### Test tecnici eseguiti
- RPC Feed: accesso autenticato, filtro attività, Follow accettato e visibilità pubblica.
- Verificata l'esclusione dal Feed quando il profilo autore diventa privato.
- Test transazionale dei trigger di pubblicazione, Mi piace e commento; rollback verificato.
- Test della ricerca privata: username-only e avatar nullo.
- Test della richiesta Follow verso profilo privato: stato `PENDING` e notifica `FOLLOW_REQUEST`.
- Test di esclusione dei propri ranking dai risultati di Scopri.
- Test di privilegio: entrambe le RPC eseguibili da `authenticated`, non da `anon`.
- Nessun dato di test è stato lasciato nel database.

### CI, rilascio e verifiche residue
- GitHub Actions **#265, #266 e #268**: success. La #267 aveva segnalato un aggiornamento di stato sincrono in un React effect durante la prima implementazione della paginazione; corretto nel commit successivo, verificato con CI #268.
- CI **#269** sul commit `af4d193ade700304d9a9739a4cea981930deea68`: in corso al momento dell'aggiornamento.
- Commit applicativo social: `39d796ac2ff81941d85ba09610f4aaab40216b73`.
- Ultimo commit complessivo: `af4d193ade700304d9a9739a4cea981930deea68`.
- Nessun deploy Production.
- Nessun collaudo browser end-to-end eseguito: resta riservato all'unica sessione finale richiesta dall'utente.
- Da rifinire ancora: badge complessivo Messaggi/Attività e sincronizzazione dei contatori inbox. Le funzionalità Appunti, anteprima discografia, Ruota, DM e multiplayer restano nel perimetro del collaudo finale.

## 40. Contatori Inbox in tempo reale — 19 novembre 2026

- Aggiunto l'hook condiviso `useInboxUnreadCounts` per mantenere aggiornati i contatori delle schede Messaggi e Attività.
- Il conteggio Attività viene riletto da `user_notifications` filtrando il destinatario corrente e le notifiche non lette.
- Il conteggio Messaggi deriva dalla somma dei risultati della RPC protetta `renqd_direct_unread_counts`.
- Il client aggiorna i conteggi in seguito a eventi Realtime su `user_notifications`, `direct_messages`, `direct_conversation_reads` e `direct_conversations`.
- Il conteggio iniziale server-side resta il valore di avvio; il primo refresh autenticato riallinea lo stato al database.
- Nessuna migrazione DB aggiuntiva e nessun deploy.
- Verificata la presenza nella pubblicazione `supabase_realtime` di `user_notifications`, `direct_messages`, `direct_conversation_reads` e `direct_conversations`.
- Commit applicativo: `adfda7b683b09d295d6e1cee7ea1f6fdf5797f31`.
- GitHub Actions **#271** sul commit applicativo: success su TypeScript, ESLint e Production Build.
- Il collaudo browser resta rinviato alla sessione finale unica richiesta dall'utente.
- GitHub Actions **#270** (aggiornamento documentale precedente): success.

## 41. Suggerimenti Scopri basati anche sull'attività recente — 19 novembre 2026

- Esteso il punteggio di raccomandazione utenti di Scopri: oltre a follower in comune, follower totali e categorie di ranking condivise, considera ora le attività pubbliche degli ultimi 30 giorni.
- Il contributo dell'attività recente è limitato a 5 punti, per evitare che un volume elevato di eventi domini gli altri segnali.
- Le attività considerate sono quelle registrate in `ranking_activity`; il Feed e le raccomandazioni continuano a rispettare visibilità pubblica e privacy.
- Migrazione applicata e presente su `main`: `20261119132748_renqd_social_discovery_activity_weight`.
- Totale migrazioni: **92 nel repository e 92 su Supabase**, versioni e nomi allineati.
- Verifica SQL della RPC di Scopri completata con account approvato.
- GitHub Actions **#271** (contatori Inbox), **#272** e **#273** (documentazione): success.
- GitHub Actions **#274** sul commit `7c879db791594c874d1e59ec0ba316431dde430f`: in attesa di completamento.
- Nessun deploy Production; il collaudo end-to-end resta nella sessione finale unica.


## 42. Rifinitura navigazione, Scopri e annullamento Renq — 19 novembre 2026

### Navigazione e scroll
- Separata la navigazione desktop da quella mobile: la sidebar desktop mantiene Home, Scopri, Crea, Renq, Appunti, Attività e Profilo (più Dashboard per lo staff).
- La navigazione inferiore mobile è limitata a cinque voci fisse: Home, Scopri, Crea, Attività e Profilo.
- Appunti è disponibile nel menu avatar dell'header soltanto su mobile; resta nella sidebar desktop.
- Il layout applicativo usa un contenitore a viewport fissa: sidebar e header restano fermi e lo scroll verticale è confinato all'area del contenuto.

### Scopri e Feed
- Integrato il Feed direttamente in /explore, mantenendo ricerca, suggerimenti, filtri delle attività e caricamento progressivo.
- /feed reindirizza a /explore per mantenere validi i collegamenti esistenti senza offrire una seconda pagina.
- La lettura iniziale del Feed continua a usare la RPC protetta renqd_get_social_feed; nessuna modifica al database o alle policy.

### Wheel
- Il pannello flottante è disponibile nel builder e la denominazione visibile è stata aggiornata a **Wheel**.
- Su mobile il launcher è circolare e mostra esclusivamente l'emoji 🎲, evitando sovrapposizioni con il contenuto.

### Annullamento del ranking
- Rimossa l'azione «Elimina Renq» dalla parte superiore dell'esperienza.
- Aggiunta «Annulla Renq» sotto l'azione principale in Classic, Battle, Speed e Grade per le creazioni individuali.
- L'azione usa l'endpoint esistente cancel-renq, che porta la bozza allo stato CANCELLED; non esegue soft-delete né cancellazione definitiva.
- Nessuna migrazione SQL aggiuntiva prevista per queste modifiche.
- CI e build: da verificare sul commit risultante.
- Nessun deployment Production eseguito; il collaudo browser finale resta necessario.


## 43. Rifinitura scroll, Scopri, discografia e lobby multiplayer — 19 novembre 2026

### Modifiche repository
- `components/renqd-wheel.tsx`: mantenuto il launcher desktop nella presentazione già approvata; il launcher mobile resta circolare con sola emoji.
- `app/(platform)/platform.css`: ripristinato lo scroll naturale del documento; header e sidebar restano fissi su desktop, header e navigazione inferiore restano fissi su mobile. Rimossa la dipendenza dallo scroll interno permanente del contenitore centrale.
- `app/(platform)/explore/page.tsx` e `app/(platform)/social.css`: Scopri ridisegnata a mosaico con ricerca/suggerimenti e Feed affiancati; rimossi i vecchi blocchi introduttivi e le categorie.
- `components/create-renq-form.tsx`: esclusi checkbox e radio dallo scroll automatico al focus, evitando il riposizionamento della pagina durante la selezione dei brani.
- `components/multiplayer-session-panel.tsx`: aggiornamento automatico periodico e al ritorno sulla scheda; il partecipante che termina resta in lobby; quando la sessione è svelata il risultato viene aperto automaticamente, mantenendo un CTA grande come fallback.
- `app/(platform)/multiplayer.css`: lobby ridisegnata con gerarchia visiva, card e stato del risultato più evidenti.
- `app/api/rankings/route.ts` e `components/create-renq-form.tsx`: per qualsiasi sessione multiplayer la visibilità viene imposta lato server a `REVEAL` e l’accesso viene forzato a privato; i relativi selettori non vengono mostrati nel builder multiplayer.
- Aggiornato `PROJECT_DECISIONS.md` con le nuove decisioni approvate.

### Verifiche
- Implementazione repository: modifiche preparate su main.
- Build/TypeScript/ESLint: da verificare tramite GitHub Actions sul commit risultante.
- Verifica browser autenticata desktop/mobile e test multiplayer con due account: da eseguire nel collaudo finale unico.
- Database: nessuna migrazione SQL prevista da queste modifiche; il flusso di creazione usa RPC multiplayer già esistenti.
- Deployment Production: da avviare direttamente sul commit risultante dopo CI, senza deployment Preview intermedi.


## 44. Wheel persistente, menu mobile fisso e copertina lobby — 19 novembre 2026

### Modifiche repository
- `components/platform-shell.tsx`: Wheel montata una sola volta nel guscio autenticato, così resta disponibile tra impostazioni, ranking e modifica del Renq senza duplicazioni al cambio pagina.
- `app/(platform)/create/page.tsx`: rimossa l’istanza locale della Wheel per evitare doppio launcher.
- `components/renqd-wheel.tsx`: corretta la collisione CSS tra il testo del launcher e le etichette della ruota; il pulsante desktop torna a essere un controllo compatto, leggibile e allineato. Il launcher mobile conserva esclusivamente 🎲.
- `app/(platform)/platform.css`: launcher fissato al viewport in basso a destra con livello visivo superiore al contenuto; menu mobile fissato al bordo inferiore e Wheel posizionata sopra la barra.
- `app/(platform)/multiplayer/[rankingId]/page.tsx` e `components/multiplayer-session-panel.tsx`: risolta la copertina salvata/predefinita dalle impostazioni del ranking, con URL firmato per gli asset privati.
- `app/(platform)/multiplayer.css`: copertina sfumata nella testata lobby, con palette estratta dall’immagine tramite `DynamicCoverTheme` e fallback grafico senza immagine.

### Verifiche
- Database: nessuna modifica prevista; si riutilizzano le impostazioni e lo storage bucket `renq-covers` già esistenti.
- CI TypeScript, ESLint e Production Build: da eseguire sul commit risultante.
- Test browser desktop/mobile, persistenza Wheel durante navigazione, posizione viewport durante scroll e copertina lobby con immagine privata/pubblica: da eseguire nel collaudo finale unico.
- Nessun deployment Production intermedio.


## 45. Catalogo Reality TV — 19 novembre 2026

### Implementazione iniziale
- Aggiunta la tipologia Reality TV in Film e serie, con selettore Per reality / Per stagione coerente con Discografia Album / Brani.
- Ricerca dei programmi TMDB; recupero delle stagioni e dei cast per stagione; aggregazione deduplicata dei partecipanti per la modalità Per reality.
- Gli elementi rankabili sono i concorrenti con nome, immagine profilo quando disponibile e metadati della stagione di provenienza.
- La copertura dipende dai dati presenti nel provider TMDB; i cast mancanti non vengono inventati.

### Correzione del recupero cast — 19 novembre 2026
- La prima implementazione interrogava gli endpoint TMDB `/credits` di stagione: per reality con crediti episodici incompleti questi endpoint possono restituire soltanto una parte del cast, spesso concentrata sulla stagione corrente.
- Sostituiti come fonte primaria con gli endpoint `/aggregate_credits` sia a livello di serie sia a livello di stagione, che aggregano i crediti degli episodi appartenenti rispettivamente a tutte le stagioni o alla singola stagione.
- In modalità Per reality il cast viene ora letto con una singola richiesta aggregata e deduplicato per ID persona; le stagioni di provenienza vengono ricavate dai ruoli aggregati. Se l'endpoint aggregato della serie non restituisce persone, viene usato il fallback sulle stagioni.
- In modalità Per stagione viene usato l'aggregato della singola stagione, con fallback ai crediti standard quando l'aggregato è vuoto.
- Nessuna modifica al database e nessuna nuova integrazione: resta TMDB.

### Verifiche
- Commit applicativi: `19e3a15dd913d5c21b4881f41335278ec1184dcc`, `cb9cf5e856978ec7fa676ecb2c699b3e34166ae5` e correzione del narrowing TypeScript `5575d541e8ca6e7d693676eb668bd573bbcb865c`.
- GitHub Actions Code quality #294 e #295: la build Vercel del commit `19e3a15` ha individuato un errore TypeScript nel narrowing dei numeri di stagione; corretto esplicitando il controllo `typeof number === "number"`. Nuova CI sul commit `5575d541` da verificare.
- Test funzionale autenticato su Grande Fratello VIP e confronto effettivo dei cast per stagione: ancora da eseguire; la correzione è basata sulla semantica documentata degli endpoint TMDB.
- Nessun deployment Production eseguito per questa correzione; richiede CI verde e autorizzazione esplicita dell'utente.


## 46. Wheel isolata dal layout tramite portal — 19 novembre 2026

- La registrazione utente ha confermato che lo spostamento fuori da `.platform-main` non risolveva il problema: la Wheel continuava a seguire l'espansione verticale del documento.
- `components/renqd-wheel.tsx`: il launcher e il pannello vengono ora renderizzati con `createPortal` direttamente in `document.body`, dopo il mount client. Il nodo non è più discendente di `.platform-frame` né di contenitori applicativi che possano alterare il containing block di `position: fixed`.
- La posizione del launcher resta gestita da CSS `position: fixed` rispetto al viewport; il pannello conserva lo stato di apertura, trascinamento e gli elementi temporanei.
- Nessuna modifica al database. CI e build di produzione da verificare sul commit risultante; deploy Production da eseguire solo dopo CI verde e autorizzazione dell'utente.


## 47. Fonti Reality TV e pagina attribuzioni — 19 novembre 2026

### Catalogo Reality TV
- Aggiunto `lib/catalog/reality-sources.ts` con interrogazione delle API MediaWiki di Wikipedia italiana e Big Brother Wiki su Fandom.
- Il recupero dei concorrenti prova prima Wikipedia e poi Fandom; se entrambe non restituiscono una lista utilizzabile, resta il fallback TMDB già presente.
- La ricerca del programma, le stagioni e le immagini continuano a utilizzare TMDB.
- Gli elementi recuperati da Wikipedia/Fandom conservano nei payload `sourceProvider` e `sourceUrl`, oltre all'identificativo TMDB del programma.
- L'estrazione automatica si basa sulle sezioni e sulle righe tabellari delle pagine wiki; copertura e correttezza devono essere collaudate su edizioni reali, perché la struttura delle pagine non è uniforme.

### Attribuzioni e interfaccia
- Aggiunta la pagina autenticata `/attributions` con sezioni per Wikipedia, Fandom Big Brother Wiki e TMDB, licenze/condizioni e link alle fonti.
- Aggiunta nel solo footer della Home autenticata `/home` una piccola icona informativa ⓘ che apre la pagina.
- Nessun collegamento alle attribuzioni è stato aggiunto al footer globale o alle altre pagine.
- Aggiornato `PROJECT_DECISIONS.md` con l'ordine delle fonti e i vincoli di collocazione dell'icona.

### Verifiche e rilascio
- Commit applicativi/documentali: da consolidare e verificare.
- TypeScript, ESLint e Production Build: da verificare tramite CI.
- Test funzionale su Grande Fratello VIP 6 e su un reality internazionale: da eseguire; non considerare ancora validata la copertura dell'estrazione wiki.
- Deployment Production: richiesto dall'utente, da eseguire dopo CI verde e verifica del limite giornaliero Vercel.


## 48. Correzioni Wheel e fonti Reality TV — 19 novembre 2026

- Individuato il motivo della scomparsa della Wheel: `portalReady` partiva da `false` ma non veniva mai impostato a `true`, quindi il componente restituiva sempre `null`. Aggiunto il mount effect che abilita il portal verso `document.body`.
- Corretto il recupero dei reality per stagione: la ricerca ora considera più risultati MediaWiki e assegna priorità a titoli che identificano esplicitamente il numero/ordinale della stagione o edizione. Non accetta pagine generiche del programma come fonte per una stagione specifica; se non trova una pagina stagionale utilizzabile, lascia intervenire il fallback TMDB.
- Rimosse le cache sulle richieste MediaWiki e sulla risposta API `items`, per evitare che un elenco precedente venga riproposto da cache.
- Gli ID wiki ora includono anche la pagina sorgente, evitando collisioni tra nomi omonimi in pagine diverse.
- Commit su `main`: Wheel `3163ae614ea79a68b95eef4bfded9127fad2dd7e`; helper reality `5581579358e07cd6283199fd0e6dca8b0c6f1cbd` e correzione ID `dc805b21d87a440cfcc8168c7356679e53f79bd5`; route catalogo `e0121107da3645f2b181f108c1a535806b7e1f5a`; aggiornamenti documentali successivi.
- CI, verifica funzionale su GF VIP 6 e nuovo deployment Production: da verificare. Il deployment attualmente live contiene il precedente commit `ba0a03d`, non queste correzioni.


## 49. Correzione CI Wheel — 19 novembre 2026

- La prima correzione del portal usava un `useEffect` con aggiornamento sincrono di stato; la regola ESLint `react-hooks/set-state-in-effect` ha correttamente bloccato la CI.
- Sostituito il flag locale con `useSyncExternalStore`: snapshot server `false`, snapshot client `true`, senza aggiornamento di stato dentro un effect. Il portal viene quindi attivato dopo l'idratazione client, mantenendo il rendering server compatibile.
- Rimosso l'import non utilizzato era già risolto perché `useSyncExternalStore` viene ora usato.
- Commit applicativo: `d55459a482b8a9e159c24fffb085c767764802c4`.
- TypeScript, ESLint, Production Build e deploy Production: da verificare sulla nuova CI. Nessun deployment eseguito.


## 50. Correzioni anteprime brani, Wheel e creazione Appunti — 19 novembre 2026

- **Classic / anteprime musicali:** il controllo audio viene mostrato accanto a ogni elemento quando il ranking è una lista di brani (album o modalità Discografia → Brani). Se il catalogo non fornisce un URL di anteprima per una specifica traccia, il controllo resta visibile ma disabilitato e indica che l'anteprima non è disponibile; non viene simulata una riproduzione inesistente. La riproduzione continua a interrompere le altre anteprime Renqd.
- **Wheel:** aumentate dimensioni, contrasto, bordo e feedback focus/hover del pulsante «+» per rendere immediatamente riconoscibile l'azione di aggiunta.
- **Appunti / RLS:** individuata la causa architetturale: la creazione diretta tramite INSERT dal client API dipendeva dalle policy RLS della tabella. Aggiunte due RPC SECURITY DEFINER, `renqd_create_notes_folder` e `renqd_create_notes_document`, che verificano sessione, account APPROVED e permesso sulla cartella padre prima di inserire con l'identità `auth.uid()`. L'accesso EXECUTE è concesso ad `authenticated` e negato ad `anon`; RLS resta attivo e non è stato disabilitato.
- La route `app/api/notes/route.ts` usa ora le RPC per creare cartelle e documenti.
- Migrazione applicata al progetto Supabase live e registrata nel repository: `20261119160000_renqd_notes_create_rpc_rls_fix.sql`.
- Verifica database: entrambe le funzioni esistono come SECURITY DEFINER; `authenticated` può eseguirle e `anon` no. Test UI autenticato di creazione cartella/documento ancora da eseguire.
- Commit applicativi/documentali di questo gruppo: da consolidare; CI e deploy Production da verificare dopo gli aggiornamenti documentali.


## 2026-11-23 — Visual refresh and multiplayer Reveal implementation

- Added `app/renqd-identity.css`, imported globally and in the platform layout, to carry the warm ivory/orange visual language across the app.
- Updated `PlatformShell`: exact existing nav order, 244px fixed desktop sidebar, centered Renqd wordmark, activity bell and existing profile menu. Mobile bottom navigation is retained.
- Added serpentina-led loading transition for initial load and route changes, with reduced-motion support. Subtle brand watermark treatment is applied to hero/section surfaces.
- Refined Multiplayer lobby: cinematic cover hero, category/mode chips, lobby heading, two-column participants/readiness layout, completion progress and Reveal CTA.
- Multiplayer participants now return to the lobby after finishing. Database changes are applied: per-participant `reveal_ready_at`, session `reveal_sync_at`, unanimous Reveal RPC and guardrails preventing automatic or creator-only early reveal. The last completed participant confirmation schedules a shared reveal start 4 seconds later.
- Multiplayer Reveal auto-opens after the synchronized handoff and displays each participant's avatar, name and placement for every item. Grade placements display the merged arithmetic mean beside the placement and each participant's individual score.
- Supabase migration versions `20261123094548` and `20261123094550` are applied and their filenames in this repository match the database migration history.
- The production build for commit `e494abb` completed successfully and the deployment reached READY. Subsequent commits only center the header wordmark and align migration filenames; their Vercel production build is queued/in progress at the time of this note.
- Original brand SVG assets were not available in the current repository/current uploads; temporary CSS and inline-SVG marks are used pending re-upload of the source SVG/ZIP.


## 2026-11-23 — Integrazione degli asset SVG ufficiali Renqd

### Modifiche repository
- Aggiunti gli asset originali dello ZIP in `public/brand/`: pittogramma, wordmark, stellina e serpentina podio.
- Rifilati i viewBox per rimuovere gli ampi margini vuoti degli SVG sorgente; i tracciati originali sono mantenuti.
- Colorata la stellina del pittogramma con l'arancione ufficiale `#FF7900`, lasciando nera la R. Il wordmark conserva il colore già presente nello SVG originale.
- Aggiunto `app/icon.svg` come favicon vettoriale ufficiale.
- `PlatformShell` usa ora il pittogramma SVG nella sidebar desktop e il wordmark SVG nell'header. Voci e ordine della navigazione non sono stati modificati.
- `PageTransition` usa la serpentina SVG e la stellina ufficiale nel loading Style 1, mantenendo l'animazione ridotta per `prefers-reduced-motion`.
- Aggiornato `app/renqd-identity.css` per eliminare il marchio provvisorio CSS e dimensionare gli asset ufficiali.

### Verifiche e rilascio
- Modifiche applicative committate su `main`; nessuna modifica a database o servizi esterni.
- CI/build: da verificare sul commit risultante.
- Test visivo autenticato desktop/mobile e verifica favicon in browser: da eseguire nel collaudo finale.
- Nessun deployment Production eseguito.


## 2026-11-23 — Audit e hardening della cancellazione account

- Verificata la discrepanza tra documentazione e codice: il flusso di eliminazione account era già presente in `app/(platform)/admin/actions.ts`, `components/delete-account-button.tsx` e `supabase/functions/admin-delete-user/index.ts`; la Edge Function `admin-delete-user` risulta attiva su Supabase, versione 3.
- Verificate le foreign key verso `auth.users`: i dati proprietari principali usano `ON DELETE CASCADE`; i riferimenti di audit che devono sopravvivere usano `ON DELETE SET NULL`. La funzione preserva gli elementi personalizzati riutilizzati da altri Renq scollegando `ranking_items.custom_item_id` prima della cancellazione.
- Verificato lo Storage live: tutti gli oggetti presenti nei bucket `profile-media` e `renq-covers` seguono il prefisso della cartella dell'utente proprietario; la funzione li rimuove tramite Storage API, senza cancellare direttamente righe da `storage.objects`.
- Rilevato un rischio di concorrenza nella protezione dell'ultimo OWNER: due richieste simultanee potevano leggere lo stesso conteggio prima che una cancellazione fosse completata.
- Aggiunta e applicata al database la migrazione `20261123105438_renqd_admin_account_deletion_guard.sql`. Crea una riga di lock singleton con lease di 10 minuti e due RPC non eseguibili da `anon` o `authenticated`: `renqd_claim_admin_account_deletion` e `renqd_release_admin_account_deletion`. Il lock serializza le cancellazioni e scade automaticamente in caso di interruzione della Edge Function.
- Aggiornata localmente la Edge Function per acquisire il lock prima delle operazioni distruttive e rilasciarlo in `finally`; la distribuzione della nuova versione resta rinviata al rilascio cumulativo finale.
- Test SQL non distruttivo superato: prima acquisizione consentita, seconda acquisizione concorrente rifiutata, rilascio riuscito. Verificato che il lock live sia nuovamente libero.
- Il database live ha un solo OWNER approvato: non è stato eseguito alcun test di cancellazione reale e l'account OWNER non è stato toccato.
- Verifiche locali sul working tree: `deno check` Edge Function, `npx tsc --noEmit`, `npm run lint`, `npm run build` e `git diff --check` completati senza errori bloccanti. ESLint segnala warning preesistenti in altri file.
- Security Advisor: le nuove RPC di lock non risultano tra le funzioni SECURITY DEFINER eseguibili da `authenticated`. Il finding RLS senza policy sulla tabella di lock è intenzionale: la tabella è accessibile soltanto al backend privilegiato. Restano da analizzare separatamente i finding preesistenti.
- Nessun deployment Vercel è stato creato durante questo intervento; la nuova Edge Function e le modifiche applicative restano da includere nel rilascio cumulativo concordato.


## 2026-11-23 — Audit Fase 3: Cestino, cancellazione e revisioni

### Cestino e ripristino — verifica sul database Production
- Le RPC `renqd_soft_delete_ranking` e `renqd_restore_ranking` richiedono una sessione autenticata e un account approvato; operano esclusivamente sul Renq del proprietario e non consentono di spostare/ripristinare contenuti nascosti dalla moderazione.
- Il soft delete modifica `deleted_at`/`deleted_by` senza cancellare il Renq, i suoi elementi, le revisioni o le associazioni alle collezioni. Il ripristino azzera i campi di eliminazione e conserva `created_at` e `profile_collection_items.position`: la collocazione originaria non viene ricostruita da zero, ma resta intatta.
- Le query del Cestino sono limitate ai contenuti eliminati dall'utente e ordinano per `deleted_at` decrescente.

### Eliminazione definitiva e relazioni
- La RPC `renqd_permanently_delete_ranking` blocca la riga con `FOR UPDATE` e verifica proprietario, stato nel cestino, `deleted_by` e assenza di moderazione prima del `DELETE`.
- Verificate su Production le FK: elementi, revisioni, attività, sessioni Battle/Speed, commenti, like, messaggi, multiplayer, partecipanti, risultati, proposte e voci delle collezioni hanno cancellazione `CASCADE`; i log di moderazione conservano la traccia con `ranking_id` a `NULL`. I riferimenti agli elementi catalogo/custom usano `RESTRICT`, ma gli elementi del Renq vengono eliminati in cascata nella stessa transazione prima che restino riferimenti orfani.
- La RPC elimina inoltre gli elementi custom non riutilizzabili del proprietario che, dopo la cancellazione, non sono più referenziati.
- Individuato e corretto un difetto applicativo: l'errore di rimozione della copertina da Storage veniva ignorato. Ora l'API segnala un avviso esplicito dopo che il Renq è stato eliminato; l'interfaccia rimuove correttamente la riga già eliminata e mostra l'avviso anche nelle operazioni multiple.

### Revisioni
- `renqd_record_revision` acquisisce un lock sulla riga del Renq prima di calcolare la versione successiva; l'indice univoco `(ranking_id, version)` protegge da duplicazioni. Lo snapshot contiene dati del Renq, elementi, custom item e catalog entity associati.
- La cronologia attualmente espone versione, descrizione e data; non esiste una RPC o un'azione UI per ripristinare una revisione. Non risulta una decisione di prodotto che richieda il ripristino delle revisioni: resta una possibile estensione da confermare, distinta dal Cestino.

### Verifiche e limiti
- Verifiche sul database Production eseguite in sola lettura (definizioni RPC, colonne, FK, indici e policy RLS); nessun Renq o account reale è stato eliminato o modificato durante l'audit.
- `npm run lint`: superato (restano warning preesistenti); `npx tsc --noEmit`: superato; `npm run build`: superato; `git diff --check`: da ricontrollare dopo questa annotazione.
- Corretto anche il lint error React preesistente in `PageTransition`: lo stato del loader è ora derivato dal percorso stabilizzato, evitando `setState` sincrono nell'effect.
- Nessun commit/push GitHub, nessun deploy Vercel e nessuna nuova migrazione Supabase in questa fase. Il lavoro resta nel named sandbox `renqd-phase3` in attesa del rilascio cumulativo.


## 2026-11-23 — Hardening transazioni, dipendenze e audit configurazione

### Integrità transazionale dei Renq
- Aggiunta la migrazione locale 20261123140000_renqd_atomic_published_battle_operations.sql, non applicata a Supabase Production.
- renqd_update_published_ranking: blocca la riga del Renq, verifica proprietà, stato, completezza e unicità degli ID, registra la revisione precedente e aggiorna in un'unica transazione titolo, posizioni, gruppi di pari merito e snapshot.
- renqd_record_battle_choice_and_finalize: esegue l'ultima scelta Battle, calcola gruppi/posizioni e finalizza la classifica nella stessa transazione; se la finalizzazione fallisce, viene annullata anche l'ultima scelta.
- renqd_update_saved_cover: registra la revisione precedente e aggiorna copertina e posizione in modo atomico; restituisce il vecchio percorso Storage per la pulizia successiva.
- renqd_repeat_battle: verifica proprietà, modalità e stato e richiama il riavvio transazionale già esistente.
- Rafforzata renqd_save_ranking_snapshot: prima del salvataggio verifica che lo snapshot contenga esattamente gli elementi correnti e che posizioni, punteggi e gruppi coincidano con il database.
- Aggiornata app/api/rankings/route.ts per usare le nuove RPC nelle modifiche pubblicate, nelle scelte Battle, nella copertina e nella ripetizione Battle.
- La rimozione di vecchie copertine e delle copertine eliminate definitivamente ora produce un avviso visibile in caso di errore Storage; il Cestino conserva il risultato corretto dell'eliminazione anche quando resta una pulizia file da completare.

### Sicurezza e dipendenze
- Aggiornati next ed eslint-config-next a 16.4.6.
- Applicati gli aggiornamenti compatibili tramite npm audit fix e override mirato minimatch@3.1.5 → brace-expansion@^1.1.21.
- Audit npm finale: 0 vulnerabilità critiche, 0 alte, 4 moderate. Le residue appartengono alla catena dev-only shadcn / ts-morph / minimatch; la correzione proposta richiede un major update di shadcn a 1.0.0, non applicato per evitare una modifica non compatibile non verificata agli strumenti di sviluppo.
- Audit Supabase: 62 funzioni SECURITY DEFINER eseguibili da authenticated; 0 eseguibili da anon, 0 senza search_path fissato, 0 senza riferimento a auth.uid(). Le 7 funzioni che non corrispondono al controllo testuale generico applicano comunque controlli espliciti su profilo approvato/ruolo (OWNER, ADMIN o MODERATOR).
- Le 13 tabelle segnalate da RLS senza policy non concedono SELECT a anon o authenticated; accesso riservato a service_role.

### CAPTCHA, email e DNS
- Verificato nel codice il componente Turnstile e il passaggio del token a Supabase Auth per login, registrazione e recupero password.
- La variabile pubblica NEXT_PUBLIC_TURNSTILE_SITE_KEY risulta presente in Vercel Production. La configurazione CAPTCHA effettiva nelle impostazioni remote di Supabase Auth non è leggibile tramite i connettori disponibili e resta da verificare nel pannello Supabase; nessuna Secret Key è stata letta o spostata.
- RESEND_API_KEY e RENQD_EMAIL_FROM risultano presenti nell'ambiente Production Vercel; non è stata effettuata una spedizione di prova.
- DNS pubblico attuale: rsend.renqd.app risolve a rsend-euw1.forge.rmta.net; send.renqd.app risolve a send.forge.rmta.net. Nessun record DNS è stato modificato. Lo stato di verifica del dominio nel pannello Resend e il confronto con i record account-specifici restano da confermare.

### Interazione e navigazione
- La modalità Speed/Timed utilizza già RenqSortableList con drag handle e pointer handlers; le caselle di selezione multipla sono state ingrandite (20 px desktop, 22 px mobile) e rese touch-friendly.
- Il drag-and-drop non è dichiarato collaudato: manca ancora una prova end-to-end reale su dispositivo touch e sul flusso completo.
- Il comando «Torna a →» non è stato modificato: la richiesta storica non identifica la schermata di origine/destinazione e nel codice esistono più azioni di ritorno distinte. Serve indicare la schermata precisa per evitare di cambiare la navigazione sbagliata.

### Verifiche e confini del rilascio
- npm run lint: superato con warning preesistenti, soprattutto uso di img non ottimizzati.
- npx tsc --noEmit: superato.
- npm run build: superato.
- deno check --node-modules-dir=auto supabase/functions/admin-delete-user/index.ts: superato.
- Migrazione atomica validata in una transazione BEGIN/ROLLBACK; nessuna funzione della nuova migrazione è stata lasciata installata su Production.
- Nessun account o Renq reale eliminato o modificato durante i test.
- Nessun commit, push, branch develop, deployment Preview/Staging o deployment Production. Il codice e le migrazioni non applicate restano nel named sandbox renqd-phase3-recover in attesa della revisione e dell'autorizzazione esplicita al rilascio.

- Ulteriore avviso Supabase Security Advisor: auth_leaked_password_protection è disabilitato. È una configurazione di Supabase Auth (disponibile sui piani Pro e superiori) e non è modificabile tramite le azioni del connettore disponibili; resta da abilitare e verificare nel pannello Auth Settings.
- La Production Vercel resta sul deployment READY dpl_2ttceyTg9gj1iV5zwR2q2jFtLbsR, commit 162f3749f65ebc55f2ac32c13db083f9af0c1be6. La Edge Function admin-delete-user è ancora alla versione Production 3; la hardening locale non è stata distribuita.


## Aggiornamento attività aperte — 23 novembre 2026

### Attività precedentemente aperte, ora chiuse
- «Torna a →»: RISOLTO. L'utente ha confermato il 23/11/2026 che il comportamento è già stato corretto. Nessun nuovo intervento sul pulsante.
- Timed Rank — drag-and-drop: COMPLETATO. La lista utilizza RenqSortableList con pointer events e handle dedicato; l'interazione è stata ricontrollata nel codice.
- Selezione multipla mobile: COMPLETATA. I target checkbox sono 22px su mobile (20px desktop) con touch-action: manipulation; resta parte dei test generali di regressione.

### Richieste del 23 novembre — stato implementazione
- Menu notifiche: IMPLEMENTATO — ultime quattro notifiche, badge delle non lette e toast in basso a destra, con aggiornamento Realtime.
- Restyling Attività, Dashboard e Landing: IMPLEMENTATO — palette avorio/arancione, tipografia scura, superfici morbide; sidebar invariata.
- Loading: IMPLEMENTATO — pittogramma R fermo, stellina animata e serpentina ridimensionata.
- Valore massimo sentinella Grade: IMPLEMENTATO — campo mostra * e conserva il valore numerico interno.
- Multiplayer: IMPLEMENTATO NEL CODICE — copertina dinamica già presente nella lobby; conferma individuale del Reveal, sblocco sincronizzato, presentazione animata tramite RenqReveal, piazzamenti con nomi/foto e media aritmetica Grade.
- Home: IMPLEMENTATO — sezione «Riprendi Renq» per bozze recuperabili.
- Creazione: IMPLEMENTATO — riepilogo dell’album selezionato mantenuto visibile nel passaggio dallo step 3 allo step 4.
- Dado 3D: NON INDIVIDUATO nel codice sorgente attuale (ricerca su termini dice/dado/cube/Three.js/rotazioni 3D). Nessun componente da rimuovere in questo repository; non dichiarato rimosso.
- Pulsante + mobile: IMPLEMENTATO — area centrale del Crea resa più leggibile e stabile nella barra mobile; controlli di aggiunta con target touch minimo 44px.

### Stato rilascio
Tutte le modifiche restano locali nel sandbox sul branch main. Nessun commit, push, deploy, applicazione di nuove migrazioni o modifica alla Production senza autorizzazione esplicita dell'utente.

### Verifica tecnica e confini Production — 23 novembre 2026
- `npm run lint`: superato (warning preesistenti, nessun errore).
- `npx tsc --noEmit`: superato.
- `npm run build`: superato.
- `git diff --check`: superato.
- Non sono stati eseguiti test browser end-to-end con account reali né test fisici su smartphone; le verifiche precedenti su Timed Rank e selezione touch sono di codice/build.
- Migrazioni già presenti in Supabase Production e confermate: `20261123094548` (Reveal sincronizzato), `20261123094550` (guardrail Reveal), `20261123105438` (protezione cancellazione account).
- Migrazione atomica `20261123140000_renqd_atomic_published_battle_operations.sql`: presente nel repository locale, NON applicata a Production.
- Hardening locale di `supabase/functions/admin-delete-user/index.ts`: NON distribuito; la versione Production resta quella precedente.
- Nessun commit, push o deployment Vercel effettuato. Il rilascio cumulativo resta in attesa della conferma esplicita dell'utente.


## 2026-11-23 — Asset reference grafica canonica

- Aggiunta a `docs/design/renqd-visual-reference.jpg` la fotografia originale di riferimento della Lobby Multiplayer (ottimizzata in JPEG per contenere le dimensioni del repository; composizione e direzione visiva preservate).
- La reference è stata registrata in `PROJECT_DECISIONS.md` come riferimento visivo canonico per tutte le decisioni grafiche della piattaforma.
- Non confondere questa immagine con lo screenshot successivo della copertina multiplayer: quest'ultimo resta un riferimento specifico per la presentazione della copertina nella card di sessione.
- Questa modifica documentale non comporta modifiche al codice applicativo, database o deployment.

## 2026-11-23 — Follow-up UI and Home resume refinements

### Implemented on main
- Corrected `public/brand/r-logo.svg`: its original path geometry extends below the previous 360-unit viewBox; the viewBox now includes the full 540-unit vertical extent. This fixes the bottom crop wherever the official pictogram is used, including the sidebar and loading mark.
- Desktop navigation: the sidebar remains fixed to the viewport; the global header is sticky at the top. The page retains natural document scrolling and the Wheel remains independently fixed.
- Notes: the tag panel is explicitly ordered after the folder list and create-folder form.
- Profile: Followers/Following keeps the existing modal behavior. The backdrop is centered in the viewport and background body scrolling is locked while the modal is open.
- Wheel mobile: the orange Lucide dice icon is retained and the duplicate white emoji is hidden at the mobile breakpoint.
- Home / Riprendi Renq: cards now include cover artwork and its saved focal position. Home now combines the user's own recoverable DRAFT rankings with multiplayer sessions where the user is a pending or accepted participant; session cards link to the lobby.
- Riprendi Renq / Svuota tutto: added a confirmation-protected bulk action. It enumerates only the authenticated user's active DRAFT rankings and calls the existing `renqd_soft_delete_ranking` RPC for each record; no hard deletion is performed. Multiplayer sessions merely joined by the user are not deleted by this action.
- Explore and Activity: applied a substantial editorial refresh using the canonical Lobby reference language while preserving the existing feed, search, filters, notifications and messaging behavior.
- Profile follow modal: background scroll lock and viewport-centered presentation added.
- Music Album builder: step 4 now reads the currently selected album entity rather than the first track in the loaded item list.
- Grade creation: when the criterion is position, the unbounded upper limit is displayed as `*` while retaining the internal numeric sentinel `2147483647`.

### Battle algorithms — technical analysis, no behavior changed
The three existing Battle depths are implemented in `components/renq-experience.tsx` by generating the comparison-pair list from the current item order:
- **Rapida (`quick`)**: compares only adjacent items in their current order. For N items the list is (1,2), (2,3), …, (N−1,N), therefore N−1 comparisons. It is deterministic and does not shuffle the items.
- **Approfondita (`deep`)**: generates every unordered pair (i,j) with i < j, therefore N×(N−1)/2 comparisons.
- **Standard (`standard`)**: starts from the complete pair list. If the list is longer than 2N, it keeps every k-th pair, where k = ceil(M/(2N)) and M = N×(N−1)/2; otherwise it keeps all pairs. This is deterministic subsampling, not random sampling, and does not guarantee exactly 2N comparisons. Example: N=6 gives M=15, k=2 and 8 retained comparisons; N=10 gives M=45, k=3 and 15 retained comparisons.
- In solo Battle, a selected winner increments that item's win count. An explicit tie records the pair without adding a win. Finalization groups connected tie relationships (including automatic equal-win ties when enabled), sorts groups by wins descending and then original sort order, and assigns one sequential position per group. Every item in the same group receives the same position.
- The solo API records the final choice and finalizes the ranking atomically. Undo removes the last comparison and reverses its win/tie contribution; repeat restarts a completed Battle.
- Competitive multiplayer stores participant progress/result snapshots separately; its client-side completion path sorts by wins and carries explicit tie pairs. Do not assume this path is identical to solo finalization.
- **No Battle algorithm was changed in this batch.** The user approved receiving this technical explanation before choosing new comparison strategies or ranking rules.

### Commits and validation
- Changes were committed directly to `main` in the following grouped commits: `77b2a007` (pictogram SVG), `b74dd177` (initial Home action integration), `9e494a35` (bulk draft action), `85ed7844` (Home action component), `f2ce363b` and `a0d04db0` and `4c4aaba3` (layout and visual styles), `ae457763` (album context), `207cfee2` (profile modal), `f2d2dac3` (decisions documentation), `5fb95a7d` (Home multiplayer resume cards), `933704d7` (Grade sentinel display), and `03657733` (guarded bulk soft-delete).
- No database migration was added or applied. Existing soft-delete RPC is reused.
- No Vercel Production deployment was initiated. No Preview/Staging deployment or non-main branch was created.
- Browser-based visual regression and authenticated end-to-end tests remain outstanding. The latest Vercel check for the code commit was pending at the time of this note; deployment readiness must be confirmed against the resulting CI/build status.

## 2026-11-23 — CI correction and current deployment state

- Vercel's first build for the Home multiplayer-resume implementation failed at TypeScript validation because the nullable session filter used an overly broad type predicate. Corrected the predicate in `app/(platform)/home/page.tsx` in commit `85c480327b9c046e5ccc31c618c548d212908977`.
- Vercel check for commit `85c480327b9c046e5ccc31c618c548d212908977`: SUCCESS. Optimized Next.js production build compiled, TypeScript completed and Vercel reported Build Completed / Deployment completed.
- The GitHub-to-Vercel integration automatically created a deployment with target `production` from the push to `main`. Deployment `dpl_CvnKCvY5pDsb4rdFYXo7jr7CWcx1` reached READY and its aliases include `renqd.app`, `www.renqd.app`, and `renqd.vercel.app`.
- This Production deployment was triggered automatically by the repository's existing Vercel Git integration; no manual Vercel deploy action was invoked. This happened despite the project's documented requirement to wait for explicit deployment authorization. Record this as an unintended automatic Production promotion and do not perform any further release/rollback action without the user's direction.
- The earlier TypeScript failure is superseded by the successful build on `85c4803`. No local browser/device regression suite has been run; build success does not replace visual or authenticated end-to-end verification.


## 2026-11-23 — UI follow-up batch (local working tree on main)

### Implemented in the working tree
- **Home:** added the 30 px separation before «Riprendi Renq»; replaced `window.confirm()` with an in-app confirmation dialog (Annulla/Conferma), error feedback and success toast. The existing `delete-all-drafts` API and soft-delete semantics remain in use; multiplayer sessions are not included.
- **Administration:** added a dedicated visual layer for the complete dashboard, moderation lists/audit and user account detail surfaces. No role checks, actions, RPCs or authorization rules were changed.
- **Profile:** the second statistic is now Following rather than Collezioni. It opens the existing followed-profiles modal after scrolling the `.platform-content` container to the relevant area; both body and app-content scrolling are restored on close.
- **Explore:** replaced the improvised R/star mark in «Segui la curiosità» with the original `serpentina-podio.svg` and `stellina.svg` assets.
- **Desktop/tablet shell:** route transition now uses opacity only and explicitly removes transforms from `.platform-route-transition`, avoiding a transformed containing block for the fixed sidebar and anchored header.
- **Multiplayer:** the palette-sampling image is positioned invisibly and kept loadable; the only visible cover remains the image rendered inside the session heading.
- **Brand system:** expanded the use of original serpentina/stellina motifs across Home, Explore, profile, creation, administration, saved Renq, sport cards, inbox/notes and multiplayer surfaces. Removed/replaced legacy CSS-only R/asterisk/ring decorations. Functional icons remain unchanged.

### Validation
- `npx tsc --noEmit`: passed.
- `npm run lint`: passed; only existing warnings in unrelated files remain (unused imports/variables and legacy `<img>` usage). No new Explore `<img>` warnings remain after using `next/image` for the two SVG assets.
- `npm run build`: passed with Next.js 16.4.6; all app routes compiled.
- `git diff --check`: passed.
- No authenticated browser E2E test was run: this sandbox has no `.env`/`.env.local` and no Playwright installation. The single manual E2E pass remains outstanding and must be performed at the end of development with an approved test account/session.

### Release boundary
- Work remains uncommitted in the local working tree on `main`; no branch was created.
- The sandbox initially contained unrelated untracked generated artifacts `deno.lock` and `supabase/.temp/`; do not include them in the release commit.
- No GitHub push/commit, Vercel deployment, database migration, Supabase change or external-service action was performed.
- The GitHub-to-Vercel integration automatically creates a Production deployment when changes are pushed to `main`. Do not push or deploy until the user explicitly authorizes the final release. Build readiness is established; manual E2E and the user's release authorization remain outstanding.

### Production release completed — 2026-11-23
- User explicitly authorized deployment to Production from `main`.
- Code commit `672354d429cd7e61ab03bfb82538999e2226c568` (`Polish Renqd home profile admin and brand identity`) was pushed to `origin/main`.
- Vercel Production deployment `dpl_2ob7i2kbCZ72H8TSwTsNRZzR585e` completed with state `READY`.
- Production aliases assigned by Vercel include `https://renqd.app`, `https://renqd.vercel.app`, and `https://www.renqd.app`.
- Smoke check: `https://renqd.app` returned HTTP 200; `/home` resolved to the authenticated login surface when fetched without a user session. Interactive verification must be performed by the user in their authenticated browser.
- No Supabase/database migration or schema change was included in this release.


## 2026-11-23 — UI batch e ripristino correttivo

### Contesto e correzione della documentazione
I commit 672354d, 8f95a3c e cc21cb8 avevano pubblicato parti del gruppo UI concordato, ma la precedente nota di stato descriveva come pienamente completato anche il ripristino delle card: non era corretto. La modifica grafica full-bleed applicata all'header Multiplayer non rispettava la richiesta di mantenere la copertina dentro la card della sessione. Questa sezione sostituisce la precedente descrizione troppo ampia.

### Parti del gruppo UI già presenti nei commit precedenti
- Home: conferma in-app per «Svuota tutto» e feedback interno; la cancellazione continua a usare la soft-delete prevista.
- Dashboard Admin: foglio di stile dedicato e restyling della dashboard; nessuna modifica a ruoli, permessi, RPC o audit.
- Profilo: statistica «Following» al posto di «Collezioni» e apertura del modal dei seguiti; backdrop centrato, scroll del contenuto gestito e ripristinato alla chiusura.
- Scopri: decorazione dell'intestazione tramite SVG ufficiali; il mosaico viene adattato ai viewport ridotti.
- Moderazione: rimossa l'intestazione ridondante «Centro moderazione», mantenendo tab, liste, filtri, azioni e controlli di accesso.
- Creazione Album: il titolo automatico segue l'album selezionato e conserva le modifiche manuali dell'utente.
- Multiplayer e pagina Renq pubblicata: risoluzione degli avatar dei partecipanti da storage a URL firmati, con fallback alle iniziali.
- Le risorse SVG ufficiali presenti in public/brand sono r-logo.svg, renqd-logo.svg, stellina.svg e serpentina-podio.svg; i tracciati originali non vengono modificati.

### Correzioni incluse nel rilascio corrente
- Ripristinato l'header Multiplayer al layout card precedente: copertina come thumbnail contenuta nel riquadro, titolo e informazioni nella card chiara, stato separato e matitina per il creatore. La copertina continua a usare il punto focale salvato; DynamicCoverTheme mantiene la funzione di campionamento della palette senza mostrare l'immagine tecnica fuori layout.
- La card del Renq pubblicato conserva il componente/hero e la copertina già approvati; non viene introdotto un restyling alternativo.
- La sezione Home «Riprendi Renq» ha 30 px di spazio superiore rispetto alla sezione precedente.
- Le transizioni di route usano solo opacità, senza transform, per non interferire con gli elementi fixed della shell.
- La griglia Scopri passa a una sola colonna fino a 1100 px e impedisce ai pannelli di imporre larghezze minime che causino overflow su tablet.
- Rimossi gli stili residui dell'ornamento CSS-only R/stella non più utilizzato; la decorazione di intestazione usa l'SVG ufficiale.

### Verifiche
- git diff --check: superato.
- npm run lint: superato; restano warning preesistenti (import/variabili non utilizzati e uso legacy di img in file non modificati da questa correzione).
- npx tsc --noEmit: superato.
- npm run build: superato con Next.js 16.4.6; tutte le route compilate.
- Verificato che non esistano chiamate a window.confirm, window.alert, window.prompt o globalThis equivalenti nei sorgenti app, components e lib.
- Verificata la presenza dei quattro SVG ufficiali in public/brand.
- Non è stato eseguito un test visuale browser autenticato né un test E2E su dispositivo: la build non viene presentata come prova di tali verifiche.

### Confini del rilascio
- Nessuna migrazione Supabase, modifica dello schema, modifica di ruoli/permessi o mutazione di servizi esterni.
- Il rilascio è limitato a UI/CSS e documentazione.
- Il push su main attiva il deployment Production tramite l'integrazione Git esistente; il suo stato viene verificato separatamente.

### Storico dei rilasci UI precedenti
- 8f95a3c8fac1d4f317a608b04905cf46f6ac4322 — fix(ui): restore Renqd notifications and card layouts; Vercel dpl_GNPTXK2eRcRum53PLLFR99EdFteq READY.
- cc21cb825e1bf26cbe787240cf70f5ae6d3f937e — fix(multiplayer): resolve participant avatars on published Renq; Vercel dpl_HZN5Wmxg4wCdWnYnQr1f33Br2Ezy READY.
- f2929c147bbaf6ba8ec0fa5595c30ae118dd1fdb — aggiornamento documentale successivo; Vercel dpl_8KabN2RhRiHFH6XM2TSxeAy5yBT9 READY.


## 2026-11-23 — Correzioni UI successive alla verifica dell'utente

- **Intestazione rank classici:** corretta la gerarchia dei livelli della copertina sfumata e del contenuto, ripristinando la copertina nitida e una disposizione responsive del blocco copertina/titolo.
- **Lobby Multiplayer:** rimossi blur, opacità e trasformazioni dalla copertina visibile. L'immagine di campionamento della palette resta invisibile e non filtra la thumbnail.
- **Riprendi Renq:** quando una bozza ha anche una sessione multiplayer attiva, la card della sessione ha precedenza sulla card bozza, così il collegamento porta alla lobby e non all'editor di creazione.
- **Modal:** Following, conferme globali e conferma «Svuota tutto» vengono renderizzati direttamente in document.body tramite portal, così non restano intrappolati negli stacking context e negli overflow della pagina.
- Verifiche locali: git diff --check, npm run lint, npx tsc --noEmit e npm run build superati. ESLint segnala warning non bloccanti preesistenti.
- Nessuna modifica a schema Supabase, migrazioni, ruoli, permessi o dati. Test visuale autenticato non eseguito in questa sessione.


## 2026-11-24 — Nuove richieste UI e aggiornamento delle regole operative

### Decisioni e preferenze confermate dall'utente
- **Card Renq pubblicato:** individuare il riferimento corretto tramite la cronologia Git, senza chiedere all'utente di scegliere un commit che non conosce; ripristinare fedelmente la grafica di riferimento.
- **Card Lobby Multiplayer:** uniformare la presentazione alla card dei Renq pubblicati, mantenendo le funzionalità multiplayer già approvate e la copertina contenuta nel riquadro.
- **Elenchi Appunti:** comportamento standard richiesto e approvato: elenchi puntati/numerati dai pulsanti, continuazione automatica con Invio, doppio Invio per uscire, Tab/Shift+Tab per gestire i livelli.
- **Attività:** notifiche sempre aggiornate senza refresh manuale. Su mobile l'utente preferisce una soluzione mobile-friendly; le schede affiancate sono accettabili solo se ben organizzate e leggibili.
- **Appunti condivisi:** sincronizzazione degli aggiornamenti dopo l'autosalvataggio, con propagazione entro meno di 10 secondi e senza perdere o sovrascrivere modifiche concorrenti.

### Analisi tecnica già svolta — implementazione ancora da completare
- **Card pubblicata:** lo snapshot Git 7ffa974dc88d3af65a96e000843157751af142da (19 novembre 2026) è stato individuato come riferimento storico della card. Le regole globali introdotte in app/renqd-identity.css includono .saved-renq-hero nei selettori decorativi e ne sovrascrivono lo pseudo-elemento :after, interferendo con il gradiente originale. Il ripristino dovrà escludere .saved-renq-hero da entrambi i selettori globali in conflitto, conservando markup, dimensioni, spaziature, tipografia, pulsanti e responsive originali.
- **Lobby:** il componente interessato è components/multiplayer-session-panel.tsx, con stili in app/renqd-identity.css. La precedente decisione di progetto richiede una thumbnail contenuta nella card chiara, titolo/informazioni nella card, stato separato e controllo di modifica per il creatore. Non reintrodurre il layout full-bleed. Preservare tema dinamico e azioni già approvate.
- **Elenchi Appunti:** components/notes-workspace.tsx dispone già dei comandi insertUnorderedList e insertOrderedList; le API e le migrazioni di sanitizzazione ammettono ul, ol e li. La causa più probabile dei marcatori invisibili è il reset Preflight di Tailwind: servono stili espliciti per marcatori, margini, padding e liste annidate. Verificare anche l'idratazione del contenuto dell'editor contentEditable quando si apre un documento e il supporto Tab/Shift+Tab.
- **Autosave e Realtime Appunti:** il debounce esistente è di 850 ms e la subscription Realtime è già presente. Va verificata la gestione delle richieste di salvataggio concorrenti: una modifica durante una richiesta può usare un updated_at non aggiornato e produrre un conflitto 409. La soluzione deve serializzare i salvataggi, preservare le modifiche locali e non introdurre retry infiniti né sovrascritture.
- **Attività/Notifiche:** components/activity-inbox.tsx mantiene una subscription Realtime quando è montato, ma al ritorno sulla scheda Attività il componente può riutilizzare dati iniziali non aggiornati perché è stato smontato durante la visualizzazione di Messaggi. Al mount va previsto un riallineamento con Supabase, mantenendo Realtime. Rivedere inoltre il CSS mobile delle schede in app/(platform)/inbox.css e app/renqd-identity.css per eliminare ogni rischio di sovrapposizione/overflow.

### Stato del lavoro al 24 novembre
- Le quattro aree sono APERTE — ANALISI TECNICA EFFETTUATA, IMPLEMENTAZIONE NON ANCORA ESEGUITA.
- In questa sessione non sono stati modificati componenti applicativi, CSS, API, migrazioni o dati Supabase.
- Nessuna build, prova browser autenticata o test E2E è stata eseguita per queste quattro richieste.
- Il riferimento di partenza verificato su main è il commit 434ac88f25b1d1c8545daafc00bc69ecb2f9c048 (fix(ui): correct rank headers, lobby cover and modal layers, 23 novembre 2026).
- L'utente ha autorizzato il 24 novembre i push necessari su main senza ulteriore conferma a ogni push. Poiché il push può attivare automaticamente Vercel Production, le modifiche correlate dovranno essere raggruppate e verificate prima del push. L'autorizzazione non include migrazioni o modifiche a Supabase/servizi esterni.

### Riferimenti tecnici
- Card pubblicata: components/saved-renq-detail.tsx, app/(platform)/platform.css, app/renqd-identity.css.
- Lobby: components/multiplayer-session-panel.tsx, app/renqd-identity.css.
- Appunti: components/notes-workspace.tsx, app/api/notes/route.ts, app/globals.css e migrazioni di sanitizzazione note.
- Attività: components/inbox-workspace.tsx, components/activity-inbox.tsx, app/(platform)/inbox.css.


## 2026-11-24 — Implementazione card Renq, Lobby, Appunti e Attività

### Modifiche applicative rilasciate
- **Card dei Renq pubblicati:** ripristinato il comportamento grafico originario della card di riferimento Git del 19 novembre 2026 (`7ffa974dc88d3af65a96e000843157751af142da`). La causa era l'inclusione di `.saved-renq-hero` nei selettori globali che sostituivano il suo pseudo-elemento `:after` e forzavano il posizionamento dei figli. La card torna a usare il proprio gradiente di raccordo copertina/contenuto, senza reinterpretare markup o gerarchia.
- **Lobby Multiplayer:** rimosso il trattamento full-bleed della copertina e ripristinata una thumbnail contenuta nella card chiara, con titolo, informazioni, tag, stato e matitina. La copertina conserva il punto focale salvato e il tema dinamico della pagina. Aggiunto un layout dedicato per schermi piccoli.
- **Elenchi in Appunti:** ripristinati esplicitamente marcatori, margini, rientri e livelli annidati per elenchi puntati e numerati, neutralizzando il reset Preflight di Tailwind. Aggiunto Tab/Shift+Tab per indentare/de-indentare gli elementi `li`; Invio e doppio Invio restano gestiti dal comportamento nativo dell'editor contentEditable.
- **Idratazione Appunti:** quando si apre un documento o si cambia scheda, il contenuto HTML salvato viene sincronizzato con il nodo contentEditable senza sovrascrivere modifiche locali non salvate.
- **Autosave Appunti:** i salvataggi sono sequenziali: non parte una seconda richiesta mentre la prima è in corso; il salvataggio usa l'ultimo `updated_at` restituito dal server e, se l'utente continua a scrivere durante la richiesta, la versione successiva viene salvata dopo la conclusione della precedente. Il debounce resta di 850 ms. Un conflitto di concorrenza mantiene intatte le modifiche locali e sospende i tentativi automatici per evitare sovrascritture o retry infiniti. Gli echo Realtime delle modifiche dello stesso utente non vengono scambiati per modifiche di un collaboratore.
- **Attività/Notifiche:** al mount della scheda Attività, al ritorno in primo piano e al ripristino della visibilità viene eseguito un riallineamento con `user_notifications`; la subscription Supabase Realtime resta attiva. Gli eventi ricevuti durante il fetch vengono riconciliati con lo snapshot per non perdere inserimenti, aggiornamenti o cancellazioni concorrenti.
- **Inbox mobile:** le schede Messaggi/Attività usano una griglia a due colonne con larghezze minime controllate, testo contenuto e azioni flessibili, per evitare sovrapposizioni e overflow.

### File modificati
- `app/renqd-identity.css`
- `app/(platform)/platform.css`
- `app/(platform)/inbox.css`
- `components/notes-workspace.tsx`
- `components/activity-inbox.tsx`

### Verifiche e rilascio
- GitHub Actions — workflow Code quality sul commit finale `3ea2351030371b570354c6352c56079078ded152`: **SUCCESS**.
- TypeScript check: superato.
- ESLint: superato; restano warning non bloccanti già presenti nel repository.
- Production build GitHub Actions: superata.
- Vercel Production — deployment `dpl_4CFXRRUGqHGgw8eYoWH4WXX4Zq2Y`: **READY**, commit `3ea2351030371b570354c6352c56079078ded152`; alias Production tra cui `renqd.app` e `renqd.vercel.app`.
- Nessuna modifica a Supabase, schema, migrazioni, RLS, RPC, ruoli, permessi o dati.
- Non è stato eseguito un collaudo visuale autenticato né un test E2E interattivo su dispositivo. La build e lo stato Vercel READY non vengono presentati come sostitutivi di tali prove; resta da raccogliere la verifica visuale dell'utente sulle quattro aree.

### Sequenza dei commit applicativi
- `978e48e3f4c33f51bbc614a4560d85cb71d0171b` — ripristino card, stili Lobby, liste Appunti, autosave e refresh Attività.
- `98bfd843cd1c4798d5fb2556cb34bd8bfc18e2f8` — riconciliazione degli snapshot Attività con gli eventi Realtime.
- `3ea2351030371b570354c6352c56079078ded152` — correzione della collocazione dell'hook React per il tracciamento Realtime; commit finale verificato e distribuito.


## 2026-11-24 — Landing pubblica, identità, categorie, Reveal, commenti e Lobby

### Modifiche applicative su `main`
- **Landing pubblica:** rinnovato il trattamento grafico della pagina root con palette avorio, tipografia editoriale, arancio Renqd, superfici morbide e motivo decorativo SVG ufficiale. Il percorso `/` resta pubblico; login e registrazione continuano a essere raggiungibili dalla landing. Il wordmark usa `/brand/renqd-logo.svg`.
- **Login:** sostituito il vecchio wordmark testuale con il logo SVG ufficiale.
- **Categorie Home/Crea:** aggiornato esclusivamente lo stile delle card, mantenendo invariati classi funzionali, link, selezione, dati e flusso di creazione.
- **Loading:** rimossa la R statica che conteneva la stellina del logo; resta la sola stellina animata, mantenuta nella posizione iniziale precedente (angolo superiore destro del riquadro del pittogramma).
- **Reveal:** gli sfondi immagine delle slide sono esplicitamente non ripetuti, centrati e dimensionati `cover`, per mostrare una sola copia della copertina.
- **Commenti:** caricati i profili pubblici degli autori e risolte le immagini profilo; ogni commento mostra nome e avatar, con fallback alle iniziali. I nuovi commenti usano anche i dati del profilo dell'utente corrente.
- **Lobby Multiplayer:** rimosso il tag «In preparazione» nello stato LOBBY. La matitina apre un editor inline nella Lobby per titolo e copertina, con salvataggio tramite le azioni già esistenti `update-title` e `update-cover`. Non viene introdotto un editor parallelo né una nuova migrazione.
- **Nessuna modifica** a schema Supabase, migrazioni, RLS, ruoli, permessi o dati.

### Commit applicativi
- `879d43d7a38e6d5f9d10852d7937a8ce1c8ed9d1` — landing/login, card categorie, loading e Reveal.
- `a61dd19e45d9e770a8496e75bdf90f6dc515788d` — identità autore e avatar nei commenti.
- `0b668ad9db3f4b7ae0810267fbfb83de892483d5` — modifica inline titolo/copertina Lobby e rimozione stato «In preparazione».

### Verifiche e deployment
- Vercel Production per `0b668ad9db3f4b7ae0810267fbfb83de892483d5`: deployment `dpl_7nxTuap5H6bq4NRdNfB5JbMoGsHd`, stato **READY**.
- La compilazione Vercel ha completato compilazione Next.js e controllo TypeScript; la build è stata completata con tutte le route generate.
- GitHub Actions per `a61dd19e45d9e770a8496e75bdf90f6dc515788d`: workflow Code quality **SUCCESS** (TypeScript, ESLint e build).
- GitHub Actions per `0b668ad9db3f4b7ae0810267fbfb83de892483d5`: controllo TypeScript ed ESLint superati; build Production in esecuzione al momento dell'aggiornamento di questa nota.
- Non è stato eseguito un test browser autenticato o un collaudo manuale su dispositivo. Lo stato READY e la build non sostituiscono la verifica visuale dei flussi di login, commenti e modifica della Lobby.


## 2026-11-24 — Loading premium con sola stellina

### Modifica applicativa
- La schermata di caricamento ora mostra esclusivamente una stellina SVG inline: rimossi dal contenuto di loading la serpentina, il logo/wordmark e la didascalia.
- Implementata la combinazione approvata **Breathing Star + Morphing Star**: pulsazione lenta e contenuta, lieve rotazione, alone morbido e trasformazione fluida della sagoma tra una forma più appuntita e una più arrotondata.
- La stellina usa il colore arancio Renqd e mantiene il fondale chiaro/avorio. Non è più presente il movimento a rimbalzo.
- Aggiunto fallback `prefers-reduced-motion`: stellina statica, senza animazioni.
- La durata e la logica della transizione di pagina restano invariate; nessuna modifica a Supabase, database, migrazioni o servizi esterni.

### Verifiche e rilascio
- Verifiche di build/CI e deployment Production da completare dopo il commit su `main`; non dichiarare il rilascio completato prima dello stato Vercel **READY**.
- Il test visuale autenticato della schermata di caricamento resta da eseguire nel browser dell'utente.


## 2026-11-24 — Revisione animazione stellina loading
- Su feedback dell'utente, sostituita la versione grande, sfocata e morphing con la stellina SVG originale `/brand/stellina.svg`, nitida e senza filtri.
- Dimensione fissa 32 px, centrata su fondo avorio.
- Movimento: breve respirazione e successiva rotazione fluida, con pausa nel ciclo; nessun rimbalzo, morphing o spostamento.
- Mantenuto il fallback `prefers-reduced-motion` e invariata la durata della transizione di pagina.
- Modifica limitata a componente loading, CSS e documentazione. Nessuna modifica a Supabase, migrazioni, database o servizi esterni.
- Verifiche CI e deployment Production da completare per il commit di questa revisione; nessun test visuale autenticato eseguito in questa sessione.


## Macro-categoria Pokémon — stato lavori (24 novembre 2026)

### Fonti vincolanti e decisioni
- Registro canonico: Renqd_Documento_passaggio_progettazione_Pokemon_aggiornato_24-11-2026_decisioni_1-134_NameEmAll_chiusa_Doku.md nella Project Library.
- Handoff funzionale: Renqd_Specifica_MacroCategoria_Pokemon_Handoff.docx nella Project Library.
- Name ’Em All: decisioni 1–134 CHIUSE. Non riaprire, reinterpretare o riproporre decisioni consolidate.
- L'utente ha autorizzato l'implementazione, le migrazioni necessarie e i deploy necessari, con verifica prima del rilascio.
- Branch operativo: solo main. Nessun branch alternativo.

### Implementato
- Hub Pokémon, banner Home, navigazione desktop/mobile e area profilo integrata con gli account Renqd esistenti.
- Ultimate Favourite: matrice 22 colonne × 10 righe, controlli di compatibilità, generazioni, tipi, Mega, Mythical, Legendary, preferito assoluto, selezione forme, salvataggio e pagina pubblica.
- Name ’Em All: wizard a 7 step, catalogo, Solo, multiplayer individuale e collaborativo, lobby, inviti username/link, ready state, configurazione prima dell'avvio, massimo 8 partecipanti, countdown, timer, presenza, host transfer, pausa automatica, rientro anche dopo la finestra di 10 minuti, uscita con risultato parziale, espulsione OWNER, impostazioni visive, risultati con link pubblico e card PNG personale/completa. Il risultato distingue contributo personale e progresso squadra; l'IP usa i valori non arrotondati e Maestro è assegnabile anche nel condiviso se il singolo partecipante soddisfa tutti i requisiti.
- Name ’Em All social: Mi piace e lista utenti, commenti e risposte a un livello, ordinamento per apprezzamento/recenza, modifica/eliminazione, segnalazione, moderazione Owner, notifiche con preferenze separate.
- Name ’Em All privacy: visibilità predefinita e per singolo risultato, risultati privati accessibili al proprietario e ai partecipanti, blocco reciproco, gestione utenti bloccati anche con profili privati, identità dei partecipanti bloccati oscurate nelle classifiche. RLS aggiornata per profili, classifiche, commenti, risposte e like; le partite condivise restano consultabili dai partecipanti.
- Archivio Pokémon profilo: cards recenti verticali e storico orizzontale con artwork; filtri combinabili attività, Solo/Multiplayer, intervallo date Europe/Rome, livello, generazione, sezioni speciali e catalogo completo/personalizzato; ordinamento per data/punteggio; eliminazione singola e totale dei risultati Name ’Em All con doppia conferma. Il miglior livello e la medaglia Maestro sono persistenti anche dopo la cancellazione dello storico.
- Doku e Connections: iframe dei giochi originali (https://pokedoku.com/ e https://pokennection.com/), stato giornaliero Europe/Rome Da fare/Fatto, replay senza duplicare la registrazione e fallback dopo timeout di caricamento. Nessun completamento automatico senza segnale tecnico attendibile.
- Nessun clone dei giochi originali. Nessun completamento Doku/Connections inventato o derivato dal solo caricamento dell'iframe.

### Dati, servizi e migrazioni
- Supabase project: dgbogctuqtxzckigccbf.
- Edge Function pokemon-catalog-sync: ACTIVE, verify_jwt=true.
- Catalogo locale verificato: 1.025 specie, 326 forme, 97 Mega, 9 generazioni.
- Catalogo remoto Supabase: ancora vuoto all'ultimo controllo. È stato aggiunto il record iniziale obbligatorio in pokemon_catalog_sync_state (id=1), necessario affinché claim_pokemon_catalog_sync possa acquisire il lock; la sincronizzazione parte da una sessione autenticata e approvata. Non dichiarare il sync remoto completato finché non risulta almeno 1.000 specie.
- Tabelle di sessioni/risultati Name ’Em All e completamenti giornalieri erano vuote all'ultimo controllo; nessun record di gioco è stato creato o alterato durante i test.
- Migrazioni Name ’Em All, privacy, social, blocchi, notifiche, cancellazione risultati, progressi parziali, badge permanente, catalog sync seed e policy di blocco reciproco applicate al progetto Supabase e salvate in supabase/migrations. L'allineamento versioni locale/remoto è stato verificato dopo il riallineamento dei sei timestamp storici.

### Verifiche eseguite
- git diff --check: superato.
- npx tsc --noEmit: superato.
- npm run pokemon:catalog:verify: superato (valid=true, 1.025 specie, 326 forme, 97 Mega, 9 generazioni).
- npm run lint: exit 0, 0 errori; restano 92 warning non bloccanti.
- npm run build: superato; generate tutte le route Pokémon e API social/archivio/blocchi.
- Doku e Connections: entrambi i siti originali hanno risposto HTTP 200 all'ultimo controllo HEAD; nessun header X-Frame-Options o Content-Security-Policy è apparso in quella risposta. Non equivale a un test browser completo dell'iframe.
- Nessun test end-to-end con più account Renqd approvati; inviti, risposte simultanee, presenza, rientro, espulsione, privacy e notifiche restano da collaudare in ambiente preview.
- Nessun test visuale autenticato desktop/mobile eseguito in browser.
- Nessun test automatizzato dedicato è presente negli script package; package.json espone lint, build e verifica catalogo.

### Blocchi prima del rilascio pubblico
1. Eseguire preview/staging e smoke test autenticato desktop/mobile, incluse quattro modalità.
2. Eseguire il collaudo multiplayer con almeno due account approvati e verificare le policy RLS/permessi con casi owner, partecipante, non partecipante e utenti bloccati.
3. Verificare la sincronizzazione del catalogo remoto da un account approvato.
4. Verificare la compatibilità reale degli iframe in browser; il completamento resta Da fare se non esiste un segnale tecnico attendibile.
5. Revisione IP Pokémon obbligatoria prima del rilascio pubblico: Pokémon Support (30 gennaio 2026) chiede di non utilizzare IP Pokémon in progetti; il repository PokeAPI Sprites dichiara che le immagini restano copyright The Pokémon Company nonostante la dedica CC0 del repository. La nota e le fonti sono in docs/POKEMON_DATA_SOURCES.md. Il progetto non deve interpretare PokeAPI/CC0 o un disclaimer fan-made come licenza.
6. Solo dopo questi controlli aggiornare questo stato con preview, commit, deploy e versione live verificati.

### Prossimi passi operativi
- Allineare i file migrazione locali con le versioni effettivamente applicate in Supabase.
- Eseguire smoke test preview e correggere gli eventuali errori.
- Non dichiarare il progetto pronto per produzione finché i blocchi sopra non sono risolti.

## Altri filoni Renqd da preservare (non modificati in questa sessione)

### Resend DNS e Turnstile — recupero chat allegato
- Record DNS CNAME `rsend`: target da confrontare esattamente con quello mostrato da Resend; se corretto, attendere propagazione e usare `Restart verification`. Record `send` già verificato: non modificarlo.
- Turnstile: Site Key pubblica nel frontend; Secret Key esclusivamente nella configurazione Supabase, mai nel repository o nel frontend.
- Integrare il captcha nei moduli login, registrazione e recupero password e passare il token alle rispettive chiamate Supabase Auth.
- La nota di recupero indica per questo specifico filone il branch `develop`, senza toccare `main`. Non è stato modificato durante il lavoro Pokémon.
- Prima di chiudere il filone: confrontare il target DNS `rsend`, completare la configurazione CAPTCHA Supabase, impostare la Site Key nell'ambiente Preview e verificare una build/deploy Preview.

---

## Stato implementazione Pokémon — 24 novembre 2026 (aggiornamento)

**Stato codice: pronto per revisione e commit. Non ancora pubblicato su Production.**

### Implementazioni completate

- Hub Pokémon, Ultimate Favourite, Name 'Em All Solo e Multiplayer, archivio risultati e condivisione.
- UX Name 'Em All completata anche per audio configurabile, intro Pokédex, feedback animati, completamento generazioni, navigazione sezioni, ricerca mobile e parità Multiplayer per sezioni speciali/Forme Mega/dettaglio.
- Social risultati: like, commenti, risposte, notifiche, preferenze, privacy e blocchi; controlli RLS rafforzati per impedire visibilità residua di commenti/reazioni tra utenti bloccati.
- Doku e Connections continuano a usare gli iframe originali; il caricamento è verificato via HEAD, ma non esiste un segnale pubblico affidabile per registrare automaticamente il completamento. Non impostare "Fatto" su semplice caricamento.
- Catalogo locale verificato: 1.025 specie, 326 forme, 97 Mega, 9 generazioni. La sincronizzazione remota viene avviata dalla pagina Name 'Em All per utente autenticato e approvato; al controllo live il catalogo remoto era ancora vuoto.

### Database e sicurezza

- 151 migrazioni locali e 151 remote, versioni allineate.
- Nuove migrazioni: `20261124205653_pokemon_name_em_all_rls_visibility_guard`, `20261124205731_pokemon_comment_likes_block_visibility_guard`, `20261124211157_pokemon_missing_foreign_key_indexes`.
- Edge Function `pokemon-catalog-sync` ACTIVE (`verify_jwt=true`).
- Gli advisor Supabase mantengono warning globali preesistenti (funzioni SECURITY DEFINER, policy multiple, FK non indicizzate fuori dall'ultimo intervento e impostazione di protezione password leaked). Le policy Pokémon critiche sono state verificate individualmente; non dichiarare l'intero progetto senza warning.

### Verifiche eseguite

- `git diff --check` — OK
- `npx tsc --noEmit` — OK
- `npm run pokemon:catalog:verify` — OK
- `npm run pokemon:implementation:verify` — OK
- `npx eslint --quiet .` — OK
- `npm run lint` — exit 0, warning non bloccanti
- `npm run build` — OK

### Stato Git/Deploy

- `main` locale: 7 commit avanti rispetto a `origin/main` (`447a889`); HEAD documentale successivo al commit applicativo `8fc69e4`.
- Working tree pulito: aggiornamenti applicativi e documentali committati localmente.
- Nessun push eseguito e nessun nuovo deploy Vercel; Production resta sul commit documentale `447a889`. Il push su `main` attiverà il deploy automatico.

### Prima del rilascio Production

Restano test autenticati multi-account, controllo visuale mobile/iframe con account reali e revisione IP/licenze delle risorse Pokémon. Questi sono gate di collaudo/rilascio, non indicano che si debba riscrivere l'implementazione.


---

## Aggiornamento Pokémon — 25 novembre 2026

### Rifiniture richieste
- Ultimate Favourite: selettore a colori; Preferito Gen. limitato alle selezioni dei tipi della stessa generazione; Preferiti assoluti in una scheda dopo Gen. IX, con candidati derivati dalle selezioni esistenti per categoria.
- Name ’Em All: loghi dei tipi, Poké Ball predefinita, Pokédex visibile e ordinamento Pokédex predefiniti, sezione descrittiva speciale ridisegnata, risposta automatica su corrispondenza esatta, input sticky senza suggerimenti e schede generazione comprimibili.
- Name ’Em All: nuova opzione Illimitato predefinita, gestita anche server-side. Migrazione remota applicata: `20261125172713_pokemon_name_em_all_unlimited_mode`; le sessioni illimitate usano `duration_seconds=0` e non hanno deadline.

### Verifiche e gate
- Dry-run transazionale delle modifiche RPC Supabase: superato; la migrazione è stata poi applicata con successo.
- Il codice applicativo e la migrazione locale sono stati pubblicati su `main` (commit `a7036ddb9ab60b6d5c3f1c49df3bf2160b8ad1e5`).
- Deploy Production del commit applicativo completato con stato `READY` (deployment `dpl_FhpVDZkFH8D9pS5SvVsBenFyLy3F`); alias `renqd.app` assegnato alla release. Compilazione Next.js, controllo TypeScript e generazione delle pagine statiche superati.
- Nessun nuovo schema o tabella è stato introdotto; la migrazione aggiorna esclusivamente le funzioni RPC esistenti per il nuovo comportamento illimitato.

- Verifica visuale/interattiva desktop e mobile non eseguita: la pagina applicativa richiede login e non era disponibile una sessione browser autenticata per il test. Necessaria conferma funzionale dell’utente dopo l’accesso.


---

## Aggiornamento Pokémon e landing — 25 novembre 2026

### Modifiche richieste
- Home: banner con Glaceon (#471), Espeon (#196) e Leafeon (#470), con maggiore distanza dalla sezione principale.
- Hub `/pokemon`: hero rinnovato con le stesse tre Eeveelutions.
- Card Doku e Connections: badge «Fatto»/«Non fatto» letti da `pokemon_daily_completions` per la data corrente Europe/Rome; nessuna scrittura manuale o completamento al caricamento dell'iframe.
- Doku/Connections: rimosso l'avviso richiesto; rimosso l'overlay Renqd di caricamento che poteva coprire il gioco; aggiunto un collegamento visibile per aprire il provider in una nuova scheda.
- Landing pubblica `/`: ricostruita con il wordmark SVG ufficiale, nuova sezione hero, presentazione dei flussi Renqd, area Pokémon e CTA; i percorsi login/registrazione e il redirect degli utenti autenticati restano invariati.

### Diagnosi PokeDoku
- Il gioco viene caricato da `https://pokedoku.com/` dentro un iframe di terze parti. Il suo evento `load` non dimostra che la griglia sia stata inizializzata.
- La pagina pubblica indicizzata del provider espone uno stato «Loading…» e i contenuti del gioco sono gestiti lato provider; il problema non può essere risolto intervenendo sul CSS della griglia Renqd. Il codice di PokeDoku, i suoi script/API e le sue policy non sono controllati da Renqd.
- La release elimina l'overlay locale e rende disponibile l'apertura diretta del provider. Il caricamento della griglia all'interno dell'iframe deve essere verificato nel browser autenticato; se resta bloccato, la causa esatta va letta dalla console/network del browser e può richiedere un intervento del provider.
- Il badge «Fatto» rimane legato a un completamento verificato già presente nel database. In assenza del segnale attendibile, mostra «Non fatto»; non viene introdotto un pulsante che falsifichi il completamento.

### Database e verifiche
- Nessuna migrazione Supabase o modifica dei dati: lettura della tabella esistente `pokemon_daily_completions`.
- Nessuna modifica a ruoli, permessi o policy.
- La verifica visuale dell'iframe con sessione autenticata resta limitata: il provider è esterno e non è possibile ispezionare il suo DOM cross-origin dal contesto Renqd.


### Rilascio Production — 25 novembre 2026
- Commit applicativo: `d8a2dc2b5fd9848dbc984b7804df51ae5f6d2f8b`.
- Deployment Vercel: `dpl_13fzba6jn2GEZ8bui6oG6o2d7JZk`, stato `READY`, target `production`.
- Alias verificati: `renqd.app`, `www.renqd.app`, `renqd.vercel.app`.
- Build Next.js completata in 13 secondi; le route `/pokemon`, `/pokemon/doku` e `/pokemon/connections` risultano incluse nel build.
- Smoke check HTTP della landing pubblica `https://renqd.app/`: HTTP 200; wordmark, nuovo hero, sezione Pokémon e link login/registrazione presenti nel markup.
- Scansione runtime logs sul deployment negli ultimi 15 minuti: nessun log di livello error/fatal trovato.
- Non è stato possibile eseguire un test visuale autenticato della pagina `/pokemon` né verificare l'effettiva inizializzazione della griglia PokeDoku nell'iframe. Il fallback apre il provider direttamente in una nuova scheda.
- La revisione IP Pokémon già indicata nel registro di progetto resta una verifica separata da completare; la release è stata effettuata su richiesta esplicita dell'utente.


---

## 2026-11-25 — Grade, Ultimate Favourite e Name ’Em All: correzioni

### Modifiche applicative pubblicate su main
- Grade: le card valutate e quelle ancora da valutare mostrano ora le anteprime audio, usando `RenqMusicActions` e i metadati `previewUrl` già idratati dal dettaglio Renq.
- Ultimate Favourite: il comando PNG cattura una tavola export dedicata che rappresenta tutte le 10 righe e le 22 categorie; non dipende più dalla generazione aperta nell'editor. Include le selezioni e gli slot non compilati.
- Name ’Em All: eliminato il debounce di 420 ms. Il riconoscimento esatto nel catalogo locale aggiorna immediatamente la griglia e il feedback; la chiamata RPC resta autorevole e l'aggiornamento ottimistico viene annullato in caso di errore server.
- Name ’Em All: restyling completo della pagina risultato e nuova gerarchia visiva per medaglia/livello, statistiche, dettaglio Pokédex, classifica e strumenti export.
- Name ’Em All: «Predefinito» è ora un tag dedicato con dimensioni e allineamento controllati sotto «Illimitato».
- Multiplayer Name ’Em All: il vincolo `pokemon_name_em_all_sessions_duration_seconds_check` è stato corretto per accettare `duration_seconds=0` come sentinel illimitato, mantenendo `60–86400` per le durate finite. La causa era la mancata estensione del CHECK nella precedente migrazione della modalità Illimitato, non un problema di rendering della lobby.

### Database e verifica
- Migrazione remota applicata: `20261125181037_pokemon_name_em_all_unlimited_duration_check`.
- Verifica SQL successiva: `CHECK ((duration_seconds = 0) OR (duration_seconds >= 60 AND duration_seconds <= 86400))`.
- La migrazione corrispondente è versionata in `supabase/migrations/20261125181037_pokemon_name_em_all_unlimited_duration_check.sql`.
- Da verificare nel deployment: build, anteprime Grade con elementi musicali reali, esportazione PNG completa e creazione lobby in entrambe le modalità multiplayer. La verifica funzionale multi-account non può essere dedotta dal solo stato READY della build.


### Ulteriori verifiche e correzioni del 25 novembre
- La schermata di configurazione mostrava anche un secondo difetto: il controllo `canStart` consentiva soltanto Illimitato e Custom, nonostante l'interfaccia offrisse preset da 30, 60 e 90 minuti. Ora i tre preset sono ammessi e il pulsante di avvio è coerente con le opzioni mostrate.
- Build Vercel del commit `c1ceead9440d62f42b1ee8d5280fbfc54041a881`: READY, TypeScript completato e route Pokémon incluse.
- Alias production assegnati: `renqd.app`, `www.renqd.app`, `renqd.vercel.app`.
- Runtime log error/fatal della nuova deployment: nessun evento trovato.
- Non è stato possibile completare un test reale con due account distinti per invito, ready e avvio partita. Il fix database e la build sono verificati; il flusso multiplayer va confermato con un test utente effettivo.


---

## 2026-11-25 — Rifinitura visuale Pokémon e landing

- Banner /pokemon: rimossi la didascalia testuale «GLACEON · LEAFEON · ESPEON» e il contatore «01 — 04»; restano soltanto le tre illustrazioni.
- Risultato Name ’Em All: corretto il contrasto della metrica principale (che nella schermata allegata diventava una barra bianca), riordinata la card del livello e migliorata la leggibilità di statistiche, medaglia e navigazione dei dettagli. Contenitore limitato e centrato per desktop, con adattamento mobile.
- Durata Name ’Em All: «Predefinito» è ora un tag compatto, non un testo corsivo che si confonde con le altre etichette.
- Landing pubblica: rimossi dal menu superiore i collegamenti interni «Come funziona» e «Pokémon»; restano logo, accesso e registrazione. Le sezioni sono ancora presenti nella pagina, ma non vengono proposte come voci di navigazione.
- Aiuti: il testo sulle impostazioni suggerite è stato trasformato in un riquadro informativo con icona, titolo e testo descrittivo.
- Lobby multiplayer: riprogettata in una griglia desktop a due colonne, con intestazione dedicata, partecipanti più leggibili, area inviti distinta, stato pronto/host più chiaro e impostazioni raggruppate; su mobile torna a colonna singola.
- Le modifiche sono state effettuate nei componenti components/pokemon/hub.tsx, components/pokemon/name-em-all.tsx, app/page.tsx e negli stili in app/(platform)/pokemon.css.


---

## 2026-11-25 — Name ’Em All: lobby, durata, input e timer

### Modifiche applicative
- Step «Quanto tempo hai?»: i cinque selettori hanno larghezza e altezza uniformi e sono disposti su una riga desktop; il layout si riadatta su schermi stretti.
- Lobby multiplayer Name ’Em All: ricostruita con il linguaggio visivo della lobby multiplayer Renq, usando intestazione ampia, schede partecipanti/inviti pulite, avatar e stati più leggibili, azioni principali coerenti e impaginazione desktop a due colonne con fallback mobile. Le azioni e le regole esistenti sono mantenute.
- Input di gioco: dopo la registrazione riuscita di una specie il campo viene svuotato e il focus viene riportato automaticamente all'input; lo stesso avviene quando il Pokémon risulta già scoperto.
- Timer: il valore iniziale del countdown deriva da deadline_at quando presente. Il tick aggiorna il tempo dalla deadline assoluta; la conclusione automatica non viene invocata se la deadline manca o non è realmente trascorsa, e applica 2 secondi di tolleranza per la differenza tra orologio browser e server. Le sessioni Illimitate restano escluse.

### Diagnosi del falso avviso timer
- Il precedente effetto client concludeva la sessione sulla sola condizione remaining <= 0. remaining poteva essere inizializzato da remaining_seconds restituito dal server, anche quando quel valore era obsoleto rispetto a deadline_at; ciò poteva invocare la RPC di conclusione prima della deadline e far apparire l'errore «Il timer non è ancora scaduto».
- La condizione è stata resa dipendente dalla deadline assoluta e protetta da una tolleranza di sincronizzazione. Non sono state modificate RPC, schema, dati o migrazioni Supabase.

### File applicativi
- components/pokemon/name-em-all.tsx
- components/pokemon/multiplayer-lobby.tsx
- app/(platform)/pokemon.css

### Verifiche
- Da completare con la build Vercel e con una sessione reale: avvio partita temporizzata, digitazione di più Pokémon consecutivi senza click aggiuntivo, lobby con almeno due account e viewport mobile.


---

## 2026-11-25 — Name ’Em All redesign, pause/discard and Ultimate Favourite publish fix

### Name ’Em All
- Rebuilt the configuration wizard presentation around the same warm Pokémon hub banner language: Eeveelution artwork, stronger hero, clearer seven-step progress, warmer selection cards, better generation/type selectors, duration/mode cards and a more deliberate summary/footer.
- Rebuilt the result screen composition. The personal result and public Renq result now share the same ResultView and hero; the public version passes the owner's display name into the same hero instead of rendering a separate legacy heading.
- Pause, save-partial and delete dialogs are rendered in a portal attached to document.body, fixed to the viewport center and lock background scrolling. This avoids their position being constrained by a scrolled game page.
- Added an explicit «Elimina partita» path for solo sessions. A new owner-checked RPC deletes the active/paused solo ranking and cascades its session/discoveries without creating a result. Multiplayer sessions are not eligible.
- Added deleteNameEmAllSoloAction and confirmation before permanent deletion.

### Ultimate Favourite publish failure — root cause and fix
- Supabase PostgreSQL logs for the user's failed publish request at 2026-11-25 18:34:49.790 UTC identify SQLSTATE 42883: function jsonb_object_length(jsonb) does not exist, in renqd_save_pokemon_ultimate_favourite, line 13. This was the direct cause of the generic publish failure.
- Replaced the unsupported call with a count over jsonb_object_keys(...), preserving the 220-cell validation and the rest of the save/publish logic.
- Applied migration 20261125183720_fix_ultimate_favourite_publish_jsonb_object_count.
- Added clearer RPC error logging and surfaced the returned database message in the server action.
- Verified the replacement RPC exists and the JSONB key-count expression returns the expected count. No user ranking was created or changed by verification.

### Database migrations applied
- 20261125183720_fix_ultimate_favourite_publish_jsonb_object_count
- 20261125183742_add_name_em_all_solo_discard_action

### Files changed
- components/pokemon/name-em-all.tsx
- app/(platform)/pokemon.css
- app/(platform)/platform.css
- app/(platform)/pokemon/ultimate-favourite/actions.ts
- app/(platform)/pokemon/name-em-all/actions.ts
- supabase/migrations/20261125183720_fix_ultimate_favourite_publish_jsonb_object_count.sql
- supabase/migrations/20261125183742_add_name_em_all_solo_discard_action.sql

### Verification remaining
- Production build and authenticated browser checks of all seven wizard steps, pause/discard flow, personal/public result views and an actual Ultimate Favourite publish/update.


### Production release
- Production deployment: dpl_A6zSTFZzSbfEDBJvzR28YgGb6o2j
- Commit: 752c1a0bc8cf835550f7b86a514d08feb67e2e2a
- Vercel target: production; status READY; aliases include renqd.app and www.renqd.app.
- Build completed successfully (Next.js compile and TypeScript checks).
- Runtime error scan for the deployment returned no error/fatal logs.
- A first build attempt failed on a literal escaped newline introduced in the Ultimate Favourite action; the source was corrected and the subsequent production build passed.
- Authenticated end-to-end browser verification is still outstanding. In particular, test a real published Ultimate Favourite update, solo pause/delete, and both private and public result screens.


---

## 2026-11-25 — Lobby Name ’Em All e conversazione nei risultati pubblici

### Modifiche
- Lobby Name ’Em All: palette aggiornata al blu notte #101b31, blu #182d4b, blu medio #234a62 e accento #527fa4, con superfici azzurre chiare, intestazione navy con texture discreta, partecipanti e inviti riorganizzati visivamente. Nessuna modifica alle azioni o alle regole multiplayer.
- Risultato pubblico Name ’Em All: conversazione racchiusa in una card centrata con larghezza massima di 980px, spaziature e controlli coerenti con la palette blu.
- Aggiunto il collegamento «Torna al profilo» sopra al risultato pubblico. Per l'autore porta a /profile; per gli altri utenti porta al profilo pubblico dell'autore (/u/{username}).

### File modificati
- components/pokemon/name-em-all.tsx
- app/r/[slug]/page.tsx
- app/(platform)/pokemon.css

### Verifiche
- Da completare: build Vercel e verifica visuale autenticata della lobby e del risultato pubblico Name ’Em All, inclusi il link di ritorno e il layout mobile.


---

## 2026-11-25 — Rifinitura lobby e multiplayer Name ’Em All

### Implementato
- Lobby: wrap celeste esteso a tutta l'area contenuti della piattaforma (senza coprire topbar e sidebar), banner con Piplup, partecipanti in righe verticali a larghezza piena e messaggio di inviti inviati molto più evidente.
- Lobby realtime: sottoscrizione Supabase Realtime agli aggiornamenti di partecipanti/sessione, con refresh di sicurezza ogni 5 secondi per riflettere subito gli inviti accettati.
- Wizard: tutte le cinque sezioni speciali attive di default; icone dei tipi ingrandite; card modalità ridisegnate con contrasto e gerarchia più chiari.
- Multiplayer: corretta la regola CSS che trattava le sezioni di generazione come celle di catalogo. Ora il contenitore usa una singola colonna e ogni generazione contiene una griglia Pokédex responsive a 12/9/6/4 colonne, come la modalità Solo.
- Fine partita: l'host termina tramite RPC e aggiorna la route; i partecipanti ricevono l'aggiornamento di sessione via Realtime e passano alla vista del risultato senza refresh manuale.

### File modificati
- components/pokemon/multiplayer-lobby.tsx
- components/pokemon/name-em-all.tsx
- app/(platform)/pokemon.css

### Verifiche
- Build Vercel e TypeScript da completare sul deployment di produzione.
- Verifica visuale autenticata della lobby, accettazione invito in tempo reale, griglia multiplayer e chiusura sessione da completare con una sessione multiplayer reale.


---

## 2026-11-25 — Name ’Em All multiplayer, Ultimate Favourite e giochi quotidiani

### Name ’Em All multiplayer
- Rimosso dalla schermata di partita attiva il riquadro «Invita altri Allenatori» e i relativi controlli; gli inviti restano nella lobby.
- Il campo di risposta multiplayer ora usa la stessa struttura visiva del campo Solo, riconosce subito le corrispondenze esatte senza debounce e ripristina il focus dopo una risposta valida o già scoperta.
- Le celle multiplayer riutilizzano il markup Poké Ball/immagine e la stessa geometria responsiva della griglia Solo.
- La scheda di aiuto e la conferma di «Termina per tutti» portano automaticamente la vista sul dialogo.
- Diagnosi timer Illimitato: la RPC multiplayer trattava deadline_at NULL come scadenza. La condizione è stata corretta in modo che soltanto le sessioni con duration_seconds diverso da zero richiedano una deadline valida e non scaduta. La stessa regola è stata applicata alla RPC degli aiuti.
- Migrazione Supabase applicata: 20261125193000_fix_name_em_all_multiplayer_unlimited_timer.
- Il passaggio al risultato dopo «Termina per tutti» resta affidato alla RPC di completamento, a Realtime e al refresh server-side esistenti; non è stato ancora collaudato con più account reali.

### Ultimate Favourite
- Il PNG viene generato su una tavola fissa 1200 × 1200 px.
- Tutte le 220 celle sono disposte in 10 righe × 22 categorie, con immagini, nomi e numeri Pokédex in formato compatto.

### Doku e Connections
- Aggiunta una RPC sicura per registrare o annullare il completamento giornaliero dell'utente autenticato e approvato, per DOKU e CONNECTIONS, usando la data Europe/Rome.
- Nelle pagine dei due giochi è disponibile l'azione esplicita «Segna fatto» / «Annulla»; il badge dell'hub si aggiorna leggendo il record giornaliero.
- Gli iframe visitati restano montati nel layout autenticato anche quando si naviga tra le altre pagine Renqd: il passaggio interno a un'altra pagina non smonta più il gioco e non azzera il suo stato in memoria.
- Migrazione Supabase applicata: 20261125193500_pokemon_daily_completion_toggle.
- Limite PokeDoku: il gioco resta un servizio esterno in iframe. La release non può correggere gli script/API del provider o un eventuale blocco di inizializzazione nel contesto iframe. Il collegamento per aprire il provider direttamente resta disponibile. Non è stato possibile verificare la griglia con una sessione browser autenticata; non dichiarare risolto lo spinner finché non è stato provato sul dispositivo dell'utente.

### File modificati
- components/pokemon/multiplayer-game.tsx
- components/pokemon/name-em-all.tsx
- components/pokemon/ultimate-favourite.tsx
- components/pokemon/daily-game.tsx
- components/pokemon/daily-frames.tsx
- app/(platform)/layout.tsx
- app/(platform)/pokemon.css
- app/(platform)/pokemon/name-em-all/actions.ts
- supabase/migrations/20261125193000_fix_name_em_all_multiplayer_unlimited_timer.sql
- supabase/migrations/20261125193500_pokemon_daily_completion_toggle.sql

### Verifiche da completare
- TypeScript, lint e build Production sul commit cumulativo.
- Test multiplayer autenticato con sessione Illimitata: risposta corretta, risposta duplicata, aiuto ortografico, modalità condivisa e individuale.
- Test visivo della griglia/input desktop e mobile, modali di aiuto e «Termina per tutti» con almeno due account.
- Verifica che Connections mantenga lo stesso board/progresso dopo navigazione interna tra pagine Renqd.
- Verifica della griglia PokeDoku dentro l'iframe; il provider diretto funziona secondo la segnalazione dell'utente, ma l'inizializzazione embed non è stata verificata e può essere limitata dal provider/browser.
- Verifica del PNG quadrato: tutte le 220 celle, leggibilità delle etichette e assenza di clipping.


### Release Production
- Deployment: dpl_Ba7aD9RJ7pPLmBh8oh7XeD5TA7hw
- Commit: c26faeedeaa029534b300313e6aaa99b165e20f5
- Stato Vercel: READY, target production.
- Alias: renqd.app, www.renqd.app e renqd.vercel.app.
- Build Next.js e controllo TypeScript completati correttamente dopo la correzione del tipo del valore di completamento giornaliero.
- Rimane necessaria la verifica browser autenticata dei flussi multiplayer e dell'embed PokeDoku; lo stato READY certifica il build/deploy, non il test end-to-end.


---

## 2026-11-25 — Correzioni riconoscimento multiplayer e rifiuto inviti

- Name ’Em All multiplayer (condiviso e individuale): riconoscimento delle corrispondenze esatte avviato direttamente da onChange, senza debounce.
- Rimosso il controllo locale `found.has(exactMatch.id)` dal percorso di autocomplete: poteva intercettare un render transitorio dopo aver registrato un Pokémon e bloccare il nome successivo (caso Mew → Mewtwo). La RPC server decide se la specie esatta è già stata scoperta.
- Dopo risposta corretta o duplicata, il campo viene svuotato e rifocalizzato dopo il completamento del render React.
- Rifiuto invito: RPC `renqd_pokemon_name_em_all_respond_invite` resa tollerante verso inviti orfani/storici e già gestiti per il solo rifiuto; la relativa notifica viene marcata letta. L'accettazione non è consentita se l'invito non è valido e pendente.
- Dopo un rifiuto riuscito, la notifica Name ’Em All viene rimossa immediatamente dalla lista Attività.
- Migrazione applicata: `20261125210000_fix_name_em_all_invite_decline_stale_notifications`.
- Test end-to-end autenticato non ancora effettuato; build Production da verificare.


## 2026-11-25 — Name ’Em All multiplayer: matching immediato
- Allineato il riconoscimento alla modalità Solo: `normalizedAliases` del catalogo viene consultato direttamente nell'evento `onChange`.
- La cella del Pokémon viene aggiornata e il campo svuotato immediatamente, senza attendere la RPC; la risposta server conferma la scoperta oppure provoca rollback se non valida.
- Aggiunto un lock sincrono della richiesta per prevenire invii duplicati causati da render/eventi ravvicinati.
- Da verificare sul deployment: Mew seguito da Mewtwo, in entrambe le modalità multiplayer, oltre a risposte duplicate e rollback in caso di risposta non valida.


---

## 2026-11-26 — Name ’Em All: collisioni, coda risposte e correzioni responsive

### Riconoscimento dei nomi ambigui
- Aggiunto il matching condiviso in `lib/pokemon/catalog.ts`: la corrispondenza esatta e il controllo dei prefissi usano gli alias normalizzati effettivamente presenti nel catalogo attivo.
- L'eccezione è limitata ai nomi completi che sono anche prefissi di un altro nome valido nel catalogo. Per questi nomi più brevi si richiede Invio; tutti gli altri nomi restano riconosciuti istantaneamente al completamento.
- Applicato lo stesso criterio a Solo, multiplayer individuale e multiplayer condiviso.

### Coda intelligente e input sempre disponibile
- Introdotto `components/pokemon/use-name-em-all-submission-queue.ts`, una coda client condivisa che invia le RPC in sequenza e conserva l'ordine di digitazione.
- In Solo e in entrambe le modalità multiplayer la cella viene aggiornata subito in modo ottimistico e il campo viene svuotato senza attendere la risposta server. Il campo resta utilizzabile anche mentre le registrazioni precedenti sono in corso.
- La risposta server resta autorevole; gli errori applicativi o di connessione annullano la relativa scoperta provvisoria. La coda continua con gli elementi successivi.

### Correzione persistenza Solo — modalità Illimitata
- Causa individuata nella RPC `renqd_pokemon_name_em_all_submit_answer`: il controllo della scadenza trattava sempre `deadline_at IS NULL` come tempo scaduto, anche quando `duration_seconds=0` indicava una partita Illimitata.
- Corretta la condizione: la verifica di `deadline_at` si applica soltanto alle sessioni con durata diversa da zero.
- Migrazione Supabase applicata: `20261126080249_fix_name_em_all_solo_unlimited_answer_registration`.
- Migrazione versionata in `supabase/migrations/20261126080249_fix_name_em_all_solo_unlimited_answer_registration.sql`.
- Verificata la definizione SQL remota e testata la logica del guard: durata zero non scade per deadline NULL; una durata finita senza deadline resta scaduta/non valida.

### Navigazione mobile e lobby
- La barra mobile contiene sei destinazioni, ma una regola CSS successiva ne impostava cinque colonne. Ripristinate sei colonne e forzata la visibilità dell'icona SVG di «Crea».
- Il launcher Wheel mobile ora mostra la stessa icona Lucide Dices del desktop; l'emoji è nascosta.
- Il badge di stato «Pronto» nella lobby è vincolato a una singola riga, senza wrapping o restringimento.

### Build e limiti di verifica
- Deployment Production Vercel: `dpl_6J2UkdbEsPGrY4jci9TaZVH8dvG4`, commit `d36a2608a5fe7ae3d3ec1f3201e924d0d076cf16`, stato `READY`.
- La build Next.js/TypeScript è completata. Non equivale ancora a un test end-to-end autenticato: restano da provare in browser Mew → Mewtwo, più risposte rapide consecutive, rollback dopo errore e persistenza dopo refresh nelle tre modalità.
- Il provider PokeDoku resta esterno e cross-origin. Il contenitore Renqd monta l'iframe sulla route corretta, ma non è stato possibile ispezionare il DOM o gli errori runtime interni al provider; non è stata introdotta una modifica speculativa al gioco esterno.
- Restano da completare il redesign della pagina `/profile/pokemon`, lo standard condiviso per tutti i modal, la diagnosi browser autenticata di PokeDoku e l'archivio delle decisioni storiche.


## 2026-11-26 — Profilo Pokémon, standard condiviso dei modal e archivio decisioni

### Profilo Pokémon
- Ridisegnata la presentazione di `/profile/pokemon` con hero Trainer Profile, identità Allenatore, scorciatoie alle due modalità e sistema visivo coordinato blu notte/azzurro/avorio con accenti Renqd.
- Riordinati i blocchi: statistiche e archivio attività prima delle preferenze di privacy/notifica.
- Non sono state rimosse funzionalità: filtri, ordinamento, partite recenti, lista completa, gestione risultati, preferenze privacy, notifiche e utenti bloccati restano collegati agli stessi dati e azioni.

### Standard condiviso dei modal
- Creato `components/ui/dialog.tsx`: portal su `document.body`, overlay centrato e adattivo, blocco scroll, focus iniziale, focus trap, Escape, chiusura da backdrop, ripristino focus/scroll e gestione di dialog annidati.
- `components/confirm-dialog.tsx` ora usa il componente condiviso.
- Migrati allo standard condiviso i modal individuati in Name ’Em All Solo e multiplayer (scheda Pokémon, pausa, uscita, terminazione), archivio profilo Pokémon, Ultimate Favourite, social dei risultati, liste follower/following e segnalazione Renq.
- Aggiunti gli stili base globali per i nuovi modal, così i prossimi possono riutilizzare lo stesso componente senza reimplementare gestione focus e scroll.
- La ricognizione ha coperto i componenti interattivi individuati nel repository; resta una verifica finale delle eventuali superfici secondarie e dei comportamenti in viewport mobile.

### Archivio delle decisioni
- Creato `PROJECT_DECISIONS_ARCHIVE.md`.
- Trasferita nell'archivio la prima formulazione dell'animazione di caricamento «Breathing Star + Morphing Star», esplicitamente superata dalla revisione approvata il 24 novembre.
- Nel registro attivo `PROJECT_DECISIONS.md` resta la sola decisione sostitutiva. Le decisioni precedenti ancora valide non sono state archiviate solo per anzianità.

### PokeDoku — diagnosi
- Verificato il flusso Renqd: `PokemonDailyFrames` monta l'iframe sulla route `/pokemon/doku`, la mantiene persistente dopo la prima visita e la mostra solo sulla route attiva. La toolbar include già il collegamento al provider originale.
- L'iframe è cross-origin: dal codice Renqd non è possibile leggere il DOM, lo stato React o gli errori JavaScript interni di PokeDoku. In questa sessione non è disponibile un browser con estensione collegata per ispezionare Console/Network del client.
- Non è stata modificata la logica del provider né aggiunta una soluzione speculativa. La causa del loader interno infinito resta da verificare in un browser reale; distinguere caricamento documento, inizializzazione JS e storage/cookie di terza parte.

### Verifiche e rilascio
- Ultimo deployment codice verificato READY: `dpl_4CdF2xb6sAZsu61S9jUNq7qrqJ8t`, commit `5be10a2cc9ca62aa441ee47ac3c051aa2fd2f01f`.
- Dopo quel deployment sono stati aggiornati soltanto i documenti di progetto e l'archivio decisioni; verificare il deployment associato al commit documentale più recente.
- Restano necessari test E2E autenticati per coda rapida, collisioni (Mew/Mewtwo), rollback e persistenza dopo refresh in tutte le modalità, oltre al collaudo visivo mobile/desktop dei modal e della pagina profilo.


### Aggiornamento tecnico — 26 novembre 2026
- Allineato anche Solo al matching diretto nell'evento `onChange`: il nome non ambiguo viene messo in coda nello stesso evento, senza attendere un effetto successivo. Per i nomi ambigui, Invio conferma il nome più breve; se si continua a digitare, il nome completo più lungo viene riconosciuto al completamento.
- Gestite anche le ripetizioni di un nome già scoperto o già presente nella coda: il campo viene svuotato e mostra il feedback corretto, senza creare richieste duplicate.
- Deployment Production Vercel verificato READY: `dpl_9r76CYBxxGXdz5WFcCFg5vCCpUgS`, commit `8e67ee0bd7ccfed8d7c54469b7068f641c83ce16`. Build Next.js completata, compilazione riuscita e controllo TypeScript concluso senza errori.


### Correzione navigazione mobile — 26 novembre 2026
- Corretto il componente sorgente `components/platform-shell.tsx`: la barra mobile contiene ora esattamente cinque destinazioni nell'ordine approvato (Home, Scopri, Crea, Attività, Profilo). Rimossa Pokémon dalla sola navigazione inferiore; la pagina e la navigazione desktop restano disponibili.
- Il controllo «Crea» usa ora un pulsante esplicito collegato a `router.push("/create")`, con stile e target touch dedicati, invece di dipendere dal Link condiviso con le altre voci.
- Rimosso dal markup Wheel il nodo emoji 🎲. Su mobile viene mostrata l'icona Lucide `Dices` già prevista per desktop; aggiunta una regola responsive finale che prevale sulle vecchie regole CSS duplicate che ripristinavano sei colonne e l'emoji.
- Deployment Production READY: `dpl_CM3CqHxJ9EGecaSW6t5HDKm32TcW`, commit `d6acc9f3dfe849abb210724ad35fd0b1ccd8a118`.
- Verificato l'alias Vercel: `renqd.app` ora punta a `dpl_CM3CqHxJ9EGecaSW6t5HDKm32TcW`; anche `www.renqd.app` reindirizza al dominio principale sullo stesso deployment.
- La verifica automatica della build è superata. Non è stato possibile effettuare un collaudo visuale autenticato nel browser collegato in questa sessione; chiedere un refresh completo sul dispositivo e confermare l'interazione reale del pulsante Crea.


## Daily Red e rifiniture Name ’Em All — 26 novembre 2026

### Daily Red
- Aggiunta la card «Daily Red» nell'hub Pokémon con icona dedicata e descrizione della sfida quotidiana.
- Aggiunta la route autenticata `/pokemon/daily-red`, riutilizzando il layout e il componente delle sfide quotidiane.
- Aggiunto l'iframe persistente su `https://daily-red.com/` al contenitore condiviso di Doku/Connections; resta disponibile il link esterno in nuova scheda.
- Aggiunto il codice `DAILY_RED` al registro `pokemon_daily_completions`, al controllo RPC e all'azione server. La migrazione `20261126095000_pokemon_daily_red_completion.sql` è stata applicata al progetto Supabase live.
- Verifica SQL live: constraint `pokemon_daily_completions_game_mode_check` ammette DOKU, CONNECTIONS e DAILY_RED; la RPC aggiornata mantiene il controllo `private.is_approved_user()` e la data Europe/Rome.

### Name ’Em All
- Solo: la scheda di una specie non scoperta non mostra più nome, artwork, numero, tipo o forme. Mostra esclusivamente il pannello di aiuto ortografico e il pulsante per rivelare progressivamente le lettere. Le schede delle specie scoperte mantengono i dettagli precedenti.
- In Solo, multiplayer individuale e condiviso, le celle non scoperte mostrano «???» al posto di «Pokémon».
- Aggiunto lo stato di compressione indipendente alle sezioni speciali, oltre alle generazioni, in tutte le tre modalità.
- Aggiunte regole CSS esplicite per garantire contrasto testo/sfondo nei pulsanti dei modal di aiuto e pausa.

### Verifiche e limiti
- Modifiche applicative e migrazione sono su `main`; deployment Production associato al commit `17be7f4c69398fe2ed74bf0a8a41463c9546b6aa` avviato, build in corso al momento dell'aggiornamento.
- La compilazione TypeScript è stata avviata dopo la compilazione Next.js; attendere lo stato finale del deployment prima di dichiarare il rilascio completato.
- L'incorporamento Daily Red è stato configurato con iframe e fallback esterno; non è ancora stato possibile effettuare una prova runtime autenticata per confermare che il provider consenta l'embed e che il gioco funzioni correttamente dentro Renqd.
- Restano da collaudare nel browser: aiuti Solo (lettera per lettera senza spoiler), modal multiplayer, compressione di tutte le sezioni speciali, pulsanti pausa e Daily Red su desktop/mobile.


### Stato rilascio — aggiornamento 26 novembre 2026
- Il deployment Production del commit applicativo `17be7f4c69398fe2ed74bf0a8a41463c9546b6aa` è risultato `READY`; la build ha completato la compilazione Next.js e TypeScript.
- Il successivo deployment Production del commit documentale `bd260bc30c5007d21c554ace17fd43f1190c555f` è anch'esso `READY` e gli alias `renqd.app` e `www.renqd.app` risultano associati.
- Il riepilogo del rilascio resta subordinato al test effettivo del provider Daily Red dentro iframe e al collaudo UI autenticato di Name ’Em All.


### Name ’Em All — modal aiuti e scheda Pokémon (26 novembre 2026)

- Introdotto components/pokemon/discovery-dialog.tsx, modal condiviso da Solo e da entrambe le varianti multiplayer.
- Pokémon non scoperto: cinque controlli indipendenti e cumulabili (lettera progressiva, verso, tipi, descrizione Pokédex e silhouette). Nessuno dei controlli mostra il nome o l'immagine a colori.
- Pokémon scoperto: immagine ufficiale, nome, numero nazionale, generazione, tipi, descrizione Pokédex e riproduzione del verso.
- Le descrizioni vengono richieste a PokeAPI (pokemon-species/{id}), privilegiando la lingua italiana e usando l'inglese come fallback. I versi sono riprodotti dal repository pubblico PokeAPI Cries tramite file OGG per ID nazionale.
- La chiamata server-side per la lettera è stata resa comune al modal: in Solo ritorna i dati aggiornati direttamente al componente; in multiplayer usa l'azione multiplayer corrispondente.
- Corretto il controllo spellingHelp in Solo: le sessioni storiche prive della proprietà esplicita non disabilitano più il pulsante; viene disabilitato soltanto quando il valore è false.
- Aggiunti stili dedicati responsive e coerenti con la palette del modal Renqd.
- Da verificare nel browser autenticato: click lettera in Solo, progressione su più click, caricamento descrizione PokeAPI, riproduzione audio e comportamento mobile. La build Production deve essere controllata prima di considerare pubblicato il gruppo.


### Profilo integrato e layout dei Renq — lavoro in corso (26 novembre 2026)

- Il profilo proprietario ora dispone delle schede Collezioni, Renq e Pokémon. L'archivio Pokémon e le preferenze sono renderizzati nella nuova scheda, senza duplicare la pagina dedicata.
- Le liste Renq del profilo proprietario e dei profili pubblici mostrano sei elementi per pagina con controlli precedente/successiva.
- Il profilo pubblico espone le stesse tre schede; la scheda Pokémon usa l'archivio in sola lettura e filtra i risultati con le regole di visibilità esistenti e la RPC di accesso Name ’Em All.
- `/profile/pokemon` reindirizza a `/profile?section=pokemon`; il profilo legge il parametro per aprire direttamente la scheda corretta.
- `/r/[slug]` è ora avvolta nel PlatformShell autenticato, con gli stessi fogli di stile principali, header, sidebar e menu mobile. Il menu evidenzia Renq nelle route `/r/` e `/renq/`.
- Non è stato avviato alcun deployment manuale. Restano da eseguire build, test UI autenticati desktop/mobile, verifica dei casi di privacy per profili pubblici/privati e test di navigazione/cronologia prima del rilascio.


## 2026-11-26 — Rifiniture profilo Pokémon integrato

- Rimosso dal riepilogo profilo il collegamento legacy «Pokémon» accanto al badge Pubblico/Privato; resta la scheda Pokémon come punto di accesso all’archivio.
- Impostazioni Name ’Em All rese comprimibili con `details/summary`, chiuse per impostazione predefinita e accessibili tramite il riepilogo «Privacy e notifiche».
- Esclusi `POKEMON_NAME_EM_ALL` e `POKEMON_ULTIMATE_FAVOURITE` dagli elenchi Renq del profilo proprietario e del profilo pubblico e dai preferiti presentati come Renq. I risultati restano caricati nella scheda Pokémon e mantengono le regole di visibilità e accesso già esistenti.
- Modifiche applicative e documentazione aggiornate su `main`. TypeScript, lint, build e deployment cumulativo da verificare; nessun deployment Production avviato da questa modifica.

## 2026-11-26 — Rilascio rifiniture profilo Pokémon integrato

- Verificate nel diff del commit applicativo `8ccea964ba2e98e5dfce6c07a1106ea8f627aa82` le tre modifiche approvate: rimozione del link legacy Pokémon accanto al badge Pubblico/Privato; pannello «Privacy e notifiche» Name ’Em All chiuso per default tramite `details/summary`; esclusione di Name ’Em All e Ultimate Favourite dagli elenchi Renq e dai preferiti presentati come Renq, mantenendo i risultati nella scheda Pokémon.
- Deployment Production Vercel: `dpl_9WSHQZDBE8M5zFJH9zMyPAgmSy3Z`, commit `8ccea964ba2e98e5dfce6c07a1106ea8f627aa82`, stato `READY`; alias `renqd.app`, `renqd.vercel.app` e `www.renqd.app` associati.
- Build Production superata: compilazione Next.js, controllo TypeScript, generazione delle pagine statiche e route completati.
- Il controllo runtime Vercel per errori/fatal negli ultimi 30 minuti non ha restituito log.
- ESLint non è stato eseguito separatamente in questa sessione: l'ambiente container non ha accesso di rete per clonare/installare il repository e non è disponibile un'azione GitHub Actions dispatch nel connettore. Non dichiarare il lint superato sulla sola base della build Vercel.
- Test funzionali autenticati e collaudo visuale desktop/mobile non eseguiti: il browser collegato non è disponibile in questa sessione. Verificare con account autenticato la scheda Pokémon, l'espansione delle preferenze e l'assenza dei due tipi di risultato nelle schede Renq e Preferiti, sia nel profilo proprietario sia in quello pubblico.

## 2026-11-26 — Macro-categoria Drag Race (implementazione in corso)

### Fondamenta e catalogo
- Approvata dall'utente la specifica funzionale finale Drag Race v1.0; autorizzata l'implementazione su `main`.
- Create le tabelle Supabase `drag_race_franchises`, `drag_race_queens`, `drag_race_seasons`, `drag_race_episodes`, `drag_race_lipsyncs`, `drag_race_catalog_sync_state`, `drag_race_sessions` e `drag_race_results`.
- Abilitata e forzata RLS sulle tabelle Drag Race; catalogo in lettura per account approvati; stato sincronizzazione leggibile dagli account approvati; sincronizzazione riservata a OWNER/ADMIN/MODERATOR.
- Create le RPC `drag_race_claim_catalog_sync`, `drag_race_create_session`, `drag_race_update_session` e `drag_race_record_guess_them_all`. Le sessioni sono proprietarie; l'aggiornamento terminale genera il risultato aggregato; Guess Them All aggiorna statistiche aggregate senza creare sessioni singole.
- Create le tabelle `drag_race_track_records` e `drag_race_saved_seasons` con RLS: record modificabili dal proprietario e stagioni salvate in sola lettura dopo l'inserimento.
- Deploy Edge Function `drag-race-catalog-sync` attiva con JWT obbligatorio. Importa il pacchetto MIT `tkalejandro/drag-race-mcp` versione 1.1.1, controlla la completezza del pacchetto, importa franchise/Queen/stagioni/episodi/lipsync e risolve artista/preview tramite iTunes Search API.
- Il catalogo non è ancora stato sincronizzato: occorre eseguire una volta il comando «Sincronizza catalogo» dall'hub con un account staff. Le immagini Queen non sono incluse nel pacchetto; è stato aggiunto un lookup Commons limitato a immagini CC0/Public Domain con avatar SVG di fallback.
- Attribuzione e licenza MIT aggiunte in `/attributions` e `public/licenses/drag-race-mcp-MIT.txt`.

### Integrazione UI e giochi
- Aggiunta voce Drag Race alla sidebar desktop, senza inserirla nella bottom navigation mobile.
- Aggiunto banner Drag Race nella Home e hub autenticato `/drag-race` con conteggi catalogo e controllo di sincronizzazione staff.
- Aggiunta home Lalaparuza `/drag-race/lalaparuza`.
- Implementato il flusso Guess the Lipsync: configurazione numero personalizzato, franchise multipli, filtro stagioni, estrazione casuale, player preview, autocomplete Queen/alias, reveal, errori per slot, rinuncia, avanzamento automatico e riepilogo con sessione persistita.
- Implementato Lipsync for Your Life: configurazione franchise/stagioni, Queen ripetibili, canzone casuale, scelta vincitrice, contatori per Queen, Stop con conferma e salvataggio del solo riepilogo.
- Implementato Slayoff: cast casuale/manuale, Randomize e drag-and-drop dell'ordine iniziale, preliminari automatici per numeri non bilanciati, tabellone a eliminazione, selezione manuale/casuale dei brani per duello, Randomize dei brani non disputati, drag-and-drop delle assegnazioni, conferma vincitrice e avanzamento. Lo spareggio per il terzo posto tra le semifinaliste perdenti è un default tecnico provvisorio; resta da verificare con l'utente. La modifica delle Queen nei turni futuri durante il torneo non è ancora implementata.
- Implementato anche Guess Them All con selezione franchise, card uniche per Queen, autocomplete/alias, validazione, aiuti lettera, timer, riepilogo e statistiche aggregate (senza salvataggio di sessioni singole). Le RPC aggiornano statistiche generali e per franchise; la lettura rispetta la privacy del profilo.
- Le pagine di Season Simulator e Track Record non sono ancora implementate. Restano da completare classifiche UI, badge/obiettivi, cronologia completa consultabile per i giochi che la prevedono, condivisione immagine, immagini Queen per le fonti senza immagini libere e gestione dati ufficiali Track Record.

### Verifiche e limiti
- Build Next.js e controllo TypeScript superati sui commit verificati fino a `36ab8786f649ce5b5349e2f23e237cb0f333a457`; le modifiche successive (Slayoff, collegamenti Lalaparuza, attribuzioni e policy visibilità stato catalogo) non hanno ancora una build verificata.
- Vercel ha restituito il limite API `api-deployments-free-per-day` (HTTP 402, retry dopo 24 ore) per la creazione di un deployment staging. Non modificare impostazioni/billing: il rilascio finale resta in attesa del reset del limite o dell'intervento del proprietario.
- Il catalogo non è stato popolato e non sono stati eseguiti test E2E autenticati. La build READY non equivale a collaudo runtime.
- Non dichiarare completata la macro-categoria: restano da implementare Season Simulator, Track Record e Guess Them All, completare tutte le funzionalità trasversali e svolgere test TypeScript/build/ESLint/RLS/regressione e collaudo autenticato desktop/mobile.


### Track Record — lettura del workbook e fondazioni PPE (26 novembre 2026)

- Ricevuto e analizzato il workbook Excel «Copia di Drag Race.xlsx»: 90 fogli stagione, 1.037 righe Queen, foglio Punteggi, Hall of Fame e 2026 circle.
- Il foglio Punteggi contiene 32 righe, corrispondenti a 25 chiavi testuali distinte mantenendo separate le varianti con spaziature diverse. Le regole sono state trasferite in `drag_race_track_record_scoring_rules`, insieme ai colori di default ricavati dal workbook.
- Il PPE viene calcolato come media aritmetica dei punteggi associati ai piazzamenti degli episodi inclusi nel relativo intervallo di calcolo; le celle vuote e i valori non presenti nel foglio Punteggi non contribuiscono. Il Grand Finale è escluso dal PPE. Le stringhe importate conservano la spaziatura originale: il matching non deve trasformare automaticamente valori non riconosciuti in placement validi.
- Il workbook contiene 939 formule PPE basate su intervalli, riprodotte esattamente usando le chiavi e i punteggi del foglio Punteggi. Altre 86 formule sono manuali; 17 di queste producono un valore diverso dal ricalcolo standard. La tabella Punteggi resta quindi la fonte dei punteggi predefiniti per i nuovi calcoli, mentre i valori PPE preesistenti delle formule manuali restano dati storici e non vengono assunti come regola generale.
- Applicata a Supabase la migrazione `20261126125909_drag_race_track_record_scoring_and_templates`: tabella scoring con RLS e tabella `drag_race_track_record_templates` predisposta per i 90 fogli ufficiali. La migrazione corrispondente è presente su `main`. Una seconda migrazione riallinea due chiavi che differiscono solo per spaziatura, mantenendo il matching fedele al testo originale.
- I 90 fogli stagione del workbook NON sono una fonte di dati per il catalogo e non verranno importati: il file è soltanto un esempio visivo/funzionale di Track Record. La scala PPE del foglio `Punteggi` è invece confermata come scala di scoring predefinita. I template stagione devono essere generati dal catalogo Drag Race sincronizzato, non dal workbook. Hall of Fame, commenti, esportazioni e collaudo restano da completare. Non dichiarare completato Track Record.


### Track Record — primo flusso UI (26 novembre 2026)

- Aggiunta la route autenticata `/drag-race/track-record`: archivio dei template ufficiali e schede personali dell'utente. I template possono essere copiati in una scheda proprietaria, senza modificare il modello condiviso.
- Aggiunta la route `/drag-race/track-record/[id]` con tabella episodi, selettori di placement, PPE calcolato dalle regole DB e autosave dopo ogni modifica. Le schede altrui accessibili in pubblico sono mostrate in sola lettura.
- Aggiunto il motore condiviso `lib/drag-race/track-record.ts`: calcolo PPE con matching testuale esatto, ordinamento Queen attive per PPE decrescente, sezione eliminate in ordine di eliminazione e posizione ricalcolata.
- Collegato Track Record dall'hub Drag Race e caricato il foglio di stile responsive.
- Verifica database: 25 chiavi di scoring distinte presenti; RLS e FORCE RLS attivi sia sulla tabella scoring sia sulla tabella template. I template ufficiali sono ancora 0: il contenuto dei 90 fogli Excel non è stato ancora importato nella tabella.
- Il commit applicativo più recente è `9e827af865b7e98d01fa7c43628e9c24b18c2da5`. Il check Vercel risulta fallito per il limite giornaliero di build (`build-rate-limit`); non è stato avviato un nuovo deployment. Nessuna build TypeScript/Next.js di questo gruppo è quindi verificata.


### Track Record e acquisizione dati — aggiornamento 26 novembre 2026

- Chiarimento vincolante dell'utente: il workbook «Copia di Drag Race.xlsx» è esclusivamente un esempio di Track Record già popolato. Non è fonte per Queen, cast, stagioni, episodi, placement, eliminazioni, vincitrici o lipsync. La sola parte del workbook adottata come riferimento di prodotto è la scala PPE del foglio `Punteggi`, confermata dall'utente come valida.
- L'importatore `drag-race-catalog-sync` è stato esteso per salvare i fatti Queen/episodio in `drag_race_episode_queen_facts`: vincitori mini/maxi challenge, top/bottom dichiarati, partecipazione/vittoria/eliminazione lipsync, eliminazione stagionale e piazzamento finale stagionale, con provenienza e versione fonte.
- Nuova migrazione `20261126143000_drag_race_episode_queen_facts.sql` applicata a Supabase live. La tabella ha RLS e FORCE RLS attivi, lettura solo per account approvati; scrittura riservata al service role.
- La Edge Function è stata ridistribuita come versione 2 ACTIVE con JWT obbligatorio. Durante la sincronizzazione genera un template Track Record per ogni stagione presente nel catalogo, usando Queen, episodi e dati della fonte community `@tkalejandro/drag-race-mcp@1.1.1`.
- Regola di integrità: solo un evento di eliminazione esplicitamente presente nella fonte viene precompilato come `ELIM`. Challenge winner, top/bottom e lipsync restano fatti distinti e non vengono convertiti arbitrariamente in WIN/HIGH/SAFE/LOW/BTM2. I placement mancanti restano vuoti e modificabili.
- La UI Track Record mostra i fatti sorgente disponibili e avverte che le celle vuote non significano SAFE. La copia personale conserva la provenienza del template. I template ufficiali vengono popolati dalla sincronizzazione del catalogo, non da Excel.
- Verifica DB dopo migrazione: tabella presente, RLS=true, FORCE RLS=true; 25 regole PPE presenti; template ancora 0 perché la sincronizzazione iniziale del catalogo non è stata eseguita in questa sessione.
- CI GitHub Actions «Code quality» sul commit `1e75f16dcab7ece8b8c9fb64e41c6d41691ccd93` era in corso al momento dell'aggiornamento. Vercel ha continuato a segnalare il limite build giornaliero; non dichiarare verificata la build Production né pubblicata la nuova UI.


### Track Record — struttura dal catalogo, risultati manuali, social e strumenti (26 novembre 2026)

- **Regola vincolante:** Track Record è una funzionalità personale, non un archivio di Track Record ufficiali. L'utente parte dalla struttura di una stagione del catalogo e assegna personalmente tutti i risultati competitivi. Questa regola non modifica il Season Simulator.
- `drag-race-catalog-sync` genera template con franchise/titolo/numero/anno, contestant, episodi, nomi Mini/Maxi Challenge e canzone lipsync quando disponibile. Nessun placement, rank, vincitrice, eliminazione o fatto competitivo viene copiato nei template. Ogni cella parte con `placement: null`, ogni Queen con `winner: false`.
- La copia personale azzera difensivamente eventuali placement/winner legacy e salva uno snapshot del nome e dell'immagine Queen disponibili al momento della creazione, mantenendo l'ID per il collegamento al profilo Queen.
- L'editor mostra challenge e canzone lipsync; consente di assegnare manualmente placement e vincitrice (una sola per scheda), modificare le regole PPE e l'inclusione degli episodi. La modifica di inclusione PPE aggiorna anche gli episodi eleggibili delle Queen; gli episodi nuovi vengono inclusi per default.
- Il ranking è ordinato per PPE; a parità usa il miglior placement. Le eliminate sono ordinate per episodio di eliminazione, placement di quell'episodio e ordine di uscita manuale. I placement Lalaparuza `OUT (R1/R2)` non sono trattati come eliminazione dalla stagione.
- La scheda include statistiche stagionali, conteggi placement, layout tabellare desktop e card mobile, ricerca/filter per Queen/franchise/stagione, selettori rapidi episodio/stagione.
- Esportazioni: CSV, Excel XML 2003 (`.xls`), PDF tramite stampa browser e PNG. Le Track Record pubbliche su profili pubblici hanno condivisione rapida del link. La scheda può essere eliminata definitivamente; la Hall of Fame si aggiorna perché legge solo le vincitrici manuali dei record esistenti.
- La Hall of Fame si alimenta esclusivamente dalle Queen contrassegnate manualmente come vincitrici nelle Track Record degli utenti; non legge `winner_ids` del catalogo.
- Aggiunto collegamento Track Record nella navigazione del profilo utente. Le Queen di catalogo nelle schede e nella Hall of Fame collegano al proprio profilo; nome e immagine della scheda restano snapshot.
- UI social: commenti e risposte a un livello, modifica/eliminazione del proprio commento, like, moderazione owner/staff, segnalazioni di schede/commenti, aggiornamento realtime dei commenti e notifiche dedicate nell'Inbox e nel menu notifiche.
- La notifica like include `trackRecordId`, così l'Inbox apre la Track Record corretta.
- Migrazione `20261126170000_drag_race_track_record_hidden_read_policy.sql` applicata: le policy RLS impediscono la lettura ordinaria delle schede nascoste; la policy pubblica usa `private.can_view_drag_race_track_record`.
- Migrazione `20261126171000_drag_race_track_record_like_notification_target.sql` applicata: le notifiche like includono il riferimento alla Track Record.
- `drag-race-catalog-sync` è **versione 5 ACTIVE**. `drag-race-track-record-wikipedia-sync` è **versione 6 ACTIVE** ma dismessa e risponde HTTP 410.
- Verifica Supabase: 25 regole PPE presenti; template, Track Record, stagioni e episodi sono ancora a 0 righe perché la sincronizzazione catalogo non è stata eseguita. Nessun dato utente è stato importato o alterato. I 90 fogli del workbook Excel restano esclusi; la scala PPE `Punteggi` resta approvata.
- GitHub Actions «Code quality» sul commit `243207ec6a15cfa4fdf476c60dafbf7288d79fcf`, run `45837650999`: **success** per parser test, TypeScript, ESLint e build Production.
- La pubblicazione UI su Vercel non è riuscita: l'API ha restituito HTTP 402 `api-deployments-free-per-day` (limite giornaliero, retry indicato dopo 24 ore). Non è disponibile un Vercel CLI locale per il fallback; non sono state modificate impostazioni o billing. L'ultima Production Vercel resta sul commit `c0b817f5161e7ebac1d1f662dfb35295cf4f510e`, quindi la nuova UI non è ancora pubblicata.
- Dopo il deploy UI, un account staff dovrà sincronizzare il catalogo per generare i template di struttura. Il collaudo E2E di commenti/like/report richiede una Track Record reale e utenti autenticati; non è ancora stato eseguito.
- Backlog successivo: collaudo E2E con catalogo e utenti; confronto multi-stagione/leaderboard Track Record (esplicitamente futuro); completamento delle altre modalità Drag Race ancora aperte, in particolare Season Simulator e funzioni di sessione/risultati.


### Revisione visuale Pokémon / Drag Race e shell collezioni (26 novembre 2026)

- Home: due card hub affiancate desktop, con movimento/hover condiviso e impilamento responsive; Pokémon blu con Glaceon, Leafeon, Espeon; Drag Race rosa/nero con Trixie Mattel, Naomi Smalls, Monét X Change.
- /pokemon: hero coordinato con home, blu, descrizione breve e tag; modalità Pokémon in palette blu.
- /drag-race: hero minimale coordinato; modalità presentate come card sul modello di /pokemon; rimosso il pannello con metriche del catalogo condiviso.
- Sincronizzazione catalogo mantenuta perché necessaria a popolare i dati consumati dalle modalità; per OWNER/ADMIN/MODERATOR è disponibile in fondo alla pagina in un pannello richiudibile. Non è mostrata come contenuto principale.
- Restyling trasversale CSS per giochi, Lalaparuza, Guess Them All, profili Queen e Track Record: card, stati hover/focus, transizioni, animazioni d'ingresso e rispetto di `prefers-reduced-motion`.
- Foto Queen nelle card Drag Race provenienti da Wikimedia Commons; attribuzioni e licenze CC BY 2.0 aggiunte a `/attributions`. Il ritratto di Trixie è stato successivamente sostituito con una fotografia singola CC BY 2.0 di SeeBee2189 (commit `f3cbc26053fdae8ae5edfd7bd1367268dd4bc721`).
- `/collections/[slug]`: il layout ora carica la stessa `PlatformShell` autenticata delle altre pagine, mantenendo header, sidebar e navigazione mobile.
- Modifiche UI e CSS committate direttamente su `main`. GitHub Actions «Code quality» sul commit `2e9e08280472809be8bd6357eff669efc1ec24dd`, run `45839307744`: **success** per parser test, TypeScript, ESLint e build Production. Vercel Production deployment `dpl_GWycFskgS2okpMctUtH99QSFfPt3` sullo stesso commit: **READY**, URL `https://renqd-40s9y41pd-opiteam.vercel.app` (alias Production aggiornati dal deployment).
- La revisione fotografica successiva è stata verificata da GitHub Actions «Code quality» sul commit `f3cbc26053fdae8ae5edfd7bd1367268dd4bc721`, run `45839930461`: **success** per parser test, TypeScript, ESLint e build Production. Il tentativo di creare un nuovo deployment Vercel per questo commit ha restituito HTTP 402 `api-deployments-free-per-day` (retry dopo 24 ore); il CLI Vercel non è installato nell'ambiente e non è disponibile un fallback locale. La versione Production READY resta pertanto quella del commit `2e9e082`; il nuovo ritratto di Trixie è su `main` ma non ancora online.


### Lalaparuza — statistiche, privacy, classifiche, cronologia e attività social (26 novembre 2026)

- Preferenze condivise salvate per utente in drag_race_user_preferences: animazioni, audio, autoplay, volume, visibilità generale delle statistiche e override di visibilità per modalità. La UI è integrata nell'archivio Drag Race del profilo, non duplicata nelle singole modalità.
- Le tre modalità con player audio (Guess the Lipsync, Lipsync for Your Life, Slayoff) leggono le stesse preferenze. Il volume è applicato al player; l'autoplay resta disattivato per default e rispetta anche il toggle audio.
- Le statistiche aggregate sono separate per modalità e franchise; il profilo mostra anche un riepilogo generale Lalaparuza. Il profilo pubblico ha una scheda Drag Race e applica la privacy per modalità.
- Aggiunte classifiche permanenti, settimanali e mensili. Guess Them All è raggruppato per franchise; le altre modalità usano la riga aggregata ALL. Le sessioni interrotte restano nella cronologia e nei conteggi personali ma sono escluse dalle classifiche.
- Aggiunta cancellazione definitiva della singola partita e dell'intera cronologia Drag Race. La cancellazione singola elimina anche risultato e attività collegati e ricostruisce statistiche e classifiche dalle sessioni rimaste; la cancellazione completa azzera anche le statistiche aggregate Guess Them All. La UI usa il dialogo di conferma condiviso.
- Le partite completate vengono registrate automaticamente in drag_race_activity tramite trigger su drag_race_results e compaiono nel feed sociale Renqd. Il feed applica follow accettato, profilo pubblico, privacy per modalità e blocchi reciproci. L'accesso diretto alla tabella attività è intenzionalmente negato: la lettura avviene tramite RPC feed.
- La Home ora ha due card hub con geometria e comportamento condivisi su desktop e mobile. Le immagini Drag Race usano thumbnail dirette Wikimedia per Trixie Mattel e Monét X Change; la sorgente già verificata di Naomi Smalls è rimasta invariata. Sono stati aggiunti fallback e attribuzioni/licenze anche per le immagini di riserva. La grafica CSS delle card era assente e ora è stata aggiunta.
- Migrazioni applicate a Supabase e registrate in supabase/migrations: 20261126151051_drag_race_user_preferences_shared, 20261126152012_drag_race_statistics_privacy, 20261126152349_drag_race_period_leaderboards_and_session_stats, 20261126153104_drag_race_completed_activity_in_social_feed, 20261126153632_drag_race_history_deletion_and_stats_rebuild, 20261126154014_drag_race_leaderboard_and_activity_indexes.
- Verifica strutturale DB: RLS e FORCE RLS attivi su preferenze, statistiche permanenti, statistiche periodiche e attività. La tabella drag_race_activity ha zero policy dirette per scelta deny-by-default; il feed usa RPC SECURITY DEFINER con i controlli indicati. Gli advisor performance hanno mostrato warning preesistenti generali e un FK non indicizzato su drag_race_activity.actor_id, poi coperto da indice insieme agli indici per feed, risultati utente e classifiche.
- CI GitHub Actions: success sui commit d887ad71b928fd6af75d57763000105edbd585f2, cec796ec88debfa363f711b1e48bc8d2a07f9ed2 e 4a175a3e953f7f762f2c9d2a6728c4a665acfeaa. Il commit fb3b59047909818c295583641cafe156e909ccb9 ha superato lint, TypeScript e build dopo la correzione dell'apostrofo non escapato. I commit successivi di attribuzioni, indici e filtro query sono ancora da verificare con CI al momento di questo aggiornamento.
- Vercel Production deployment dpl_DpUP21xJqukQ4v9suuX5wZPJXo44, commit d887ad71b928fd6af75d57763000105edbd585f2, stato READY. Questo deployment include la UI di cancellazione cronologia, il feed Drag Race e la correzione delle card Home con le nuove sorgenti immagini. I commit successivi (4a175a3, de9a164, df1b122, 5e8c842) sono già su main ma non risultano ancora inclusi in quel deployment.
- Non è stato eseguito un collaudo autenticato end-to-end né una verifica visiva diretta delle immagini nel browser. Dopo il deployment cumulativo, controllare che le tre fotografie appaiano sia nelle card Home sia nell'hub Drag Race; testare completamento/interruzione, privacy, classifiche, feed e cancellazione cronologia con un account approvato.
- Restano fuori da questo gruppo di rilascio: badge/obiettivi e relative notifiche, collaudo funzionale completo, sincronizzazione iniziale del catalogo se non già eseguita, e completamento delle altre modalità ancora aperte (in particolare Season Simulator e Track Record secondo il backlog della macro-categoria).

### Correzioni finali e riallineamento migrazioni (26 novembre 2026)

- Corretto l'ID usato dalla cancellazione di una voce storica: l'API riceve ora il vero session_id, non l'ID del risultato. Anche le righe risultato caricate fuori dalla finestra delle ultime sessioni possono quindi eliminare la sessione proprietaria. Gli elementi sintetici di condivisione statistiche sono esplicitamente non eliminabili e non confondono le sessioni interrotte con le sconfitte.
- La funzione di visibilità statistiche per modalità usa confronti booleani sicuri invece di cast diretto del JSON: un valore malformato in mode_visibility ricade sull'impostazione generale senza interrompere la lettura del profilo o delle classifiche. Migrazione live e file repository: 20261126154330_drag_race_privacy_safe_mode_overrides.
- Il feed sociale applica ora i blocchi reciproci anche agli eventi Ranking, oltre agli eventi Drag Race. Migrazione live e file repository: 20261126154521_renqd_social_feed_reciprocal_block_filter.
- Riallineati i nomi dei file SQL ai versioni effettive registrate da Supabase: 20261126154014 (indici), 20261126154330 (privacy safe override), 20261126154521 (blocchi feed). I vecchi nomi locali non corrispondenti sono stati rimossi.
- CI GitHub Actions: success sui commit 5cec3b64780037cc836d76f8b01286136a4bd128 e 3392f57aae3337472fd53c95cab2133534ce35f6; il run del commit e7f2942bcc9980669397f7577ee7aa135c3dc860 è in corso. I precedenti run falliti 1dc824d e ef57d sono tentativi intermedi, corretti dal commit 5cec3b6.
- Supabase migrations: tutte le otto migrazioni Drag Race/Feed elencate nella sezione precedente risultano applicate nel progetto live; il database non contiene ancora sessioni o risultati Drag Race, quindi non è stata necessaria una migrazione dati retroattiva.
- Produzione Vercel resta sul deployment READY d887ad71b928fd6af75d57763000105edbd585f2. Le correzioni successive sono su main e CI-verificate, ma non ancora pubblicate: la creazione deployment ha restituito il limite giornaliero API HTTP 402 e non è disponibile Vercel CLI nell'ambiente. Non dichiarare aggiornato il sito live fino al successivo deployment READY.
- Restano da eseguire test funzionali autenticati e verifica visiva browser delle immagini. Nessun dato utente è stato cancellato o modificato durante queste verifiche.


## 26 novembre 2026 — Ciclo di completamento Drag Race

### Ambiente e baseline

- Repository: `opidevelop/renqd`, branch locale `main`, baseline `fe0b02c`.
- Lavoro svolto in Sandbox Vercel persistente `renqd-drag-race-completion`; working tree non ancora committato.
- Nessun push GitHub e nessun deploy Vercel Production eseguito in questo ciclo.
- Il rilascio Production resta cumulativo e va eseguito solo dopo il completamento delle modalità e dei test finali.

### Modifiche già effettuate

- **Salvataggio atomico Season Simulator:** nuova RPC `drag_race_save_season`, migrazione `20261126162645_drag_race_atomic_season_save`. Inserimento della stagione e chiusura della sessione avvengono nella stessa transazione; la RPC è idempotente per una sessione già completata e salvata. Test transazionale eseguito su Supabase con rollback: inserimento, chiusura e idempotenza verificati; nessun record di test lasciato nel database.
- **Finale Season Simulator:** conteggio finaliste preimpostato dal formato (Top 2/3/4, Points, Lipsync) ma modificabile; in modalità Points l'ordine iniziale deriva dal PPE calcolato sulle regole di scoring; per Top 2 e Lipsync è selezionabile/estratto un brano finale con preview e link Apple Music. Restano da completare le logiche di stagione/ritorno/Fame Games descritte più avanti.
- **Guess Them All:** classifiche permanenti e periodiche includono le partite interrotte, usando `games_started > 0`; le altre modalità continuano a richiedere `games_completed > 0`. Per Guess Them All il tie-break primario dopo il risultato è il minor tempo.
- **Slayoff:** eliminato il match aggiuntivo non approvato per il terzo posto; le due sconfitte in semifinale condividono il terzo posto. La finale conclude il torneo.
- **Segnalazioni catalogo:** nuova tabella `drag_race_catalog_reports`, migrazione `20261126163642_drag_race_catalog_reports`, RLS attiva e forzata. Gli utenti approvati possono segnalare Queen e lipsync; OWNER/ADMIN/MODERATOR possono consultare e aggiornare lo stato. Aggiunto il form alle schede Queen e ai brani di Guess the Lipsync, Lipsync for Your Life e Slayoff; aggiunta la console in `/admin?section=drag-race-reports`.
- **Fonti catalogo:** verificato il tarball esatto `@tkalejandro/drag-race-mcp@1.1.1`: 723 Queen, 22 franchise, 82 stagioni, 857 episodi, 802 lipsync. Controlli sui riferimenti a Queen, cast, challenge, lipsync, stagioni ed episodi superati senza riferimenti mancanti o ID duplicati. Dettagli in `docs/drag-race/DATA_SOURCES.md`.
- **Migrazioni:** riallineati i nomi locali di cinque file ai versioni effettivamente registrate in Supabase e ricostruita la migrazione PPE swatches mancante dai dati live. Totale migrazioni locali e remote: 184; ultima versione remota verificata `20261126163642`. Non sono state applicate altre migrazioni oltre alle due nuove sopra indicate.

### Verifiche

- `npm run drag-race:wikipedia-parser:verify`: superato.
- `npx tsc --noEmit`: superato.
- `npm run lint`: superato con warning preesistenti (principalmente `<img>` e una dipendenza di hook nel componente Slayoff).
- `npm run build`: superato.
- Test RLS transazionale per inserimento segnalazione come utente approvato: superato; nessun record di test persistente.
- `shadcn` è stato spostato da `dependencies` a `devDependencies` (versione bloccata 4.23.0), perché CLI di sviluppo. `npm audit --omit=dev`: 0 vulnerabilità. L’audit completo segnala ancora 4 moderate nella catena dev `shadcn → ts-morph → @ts-morph/common → minimatch`; la correzione richiederebbe `npm audit fix --force`, non eseguito per evitare aggiornamenti potenzialmente breaking.

### Stato live e blocchi residui

- **Catalogo Supabase non ancora sincronizzato:** il catalogo live resta senza Queen/stagioni/episodi/lipsync/template Track Record. La sincronizzazione deve essere avviata dalla UI da un account staff autenticato dopo il rilascio; la verifica del pacchetto non equivale alla sincronizzazione live.
- **Season Simulator incompleto:** `seasonFormat` non modifica ancora la logica; `returningFormat` non implementa comportamenti distinti; il toggle Fame Games attuale accumula punti durante gli episodi, mentre la decisione approvata lo colloca prima della stagione. Non inventare la logica: il documento della specifica funzionale finale v1.0 non è disponibile nel repository corrente (sono disponibili il registro decisioni e il handoff, non il testo completo della specifica). Richiedere all'utente il documento finale o una decisione esplicita prima di completare queste regole.
- **Guess Them All:** conflitto nel handoff tra decisione #20 (non salvare sessioni individuali, solo aggregati) e decisione #47 (cronologia completa delle partite). Nessuna risoluzione successiva trovata in `PROJECT_DECISIONS.md` o `PROJECT_STATUS.md`; chiedere all'utente quale requisito prevale prima di implementare la cronologia.
- **Badge/obiettivi e notifiche:** sistema dedicato Drag Race non ancora completato; soglie/nomi badge non sono presenti nei documenti accessibili. Non inventare premi o soglie senza la specifica finale.
- **Track Record E2E:** da eseguire dopo sincronizzazione catalogo, con template reali e più account; la regola resta personale/manuale e non deve importare risultati ufficiali.
- **Lalaparuza:** verificare E2E tutte le modalità dopo il catalogo; restano da completare badge/notifiche e verifiche finali di privacy, condivisione e storico.
- **Release:** nessun commit/push/deploy in questo ciclo. Prima del rilascio: test desktop/mobile E2E, audit RLS/database, aggiornamento documentazione e singolo deploy Production cumulativo.


## Aggiornamento UX Drag Race — immagini e CTA (26 novembre 2026)

- Il selettore franchise usa card con artwork/logo e collegamento alla fonte/licenza; la ricerca immagini Commons considera solo licenze riutilizzabili (CC0, pubblico dominio, CC BY, CC BY-SA e GFDL) e prevede un fallback brandizzato.
- Le immagini Queen vengono risolte da Wikimedia Commons con fallback; i selettori e le anteprime del cast devono mostrarle accanto al nome. Le fotografie non disponibili con licenza compatibile restano rappresentate da un fallback, senza ricorrere a immagini non autorizzate.
- Il CTA delle modalità Drag Race è «Gioca».
- Il catalogo sorgente Drag Race non contiene fotografie Queen: l'arricchimento visuale è separato dai dati biografici e dai risultati competitivi.


## Precisazioni Lalaparuza — 27 novembre 2026

- Guess the Lipsync limita il secondo suggerimento alla Queen partner della coppia corrente; il filtro ammette solo lipsync con esattamente due Queen.
- Guess the Lipsync, Lipsync for Your Life e Slayoff mostrano «Cambia canzone» quando la preview iTunes manca o genera un errore. Il cambio mantiene invariata la coppia Queen o il duello e seleziona un brano alternativo con preview disponibile.
- La fonte dinamica Wikipedia è ora integrata nel sincronizzatore catalogo tramite MediaWiki API: viene letta la sezione `Lip syncs` delle pagine stagione, vengono accettate solo righe con episodio e coppia di due Queen risolti senza ambiguità e viene conservata la provenienza in `raw_data.wikipedia`. La verifica del 27 novembre 2026 ha rilevato una sezione `Lip syncs` in 71/82 stagioni; per le 11 pagine senza sezione utilizzabile resta il catalogo strutturato come fallback. Non viene effettuato scraping Fandom. La sincronizzazione effettiva del database va lanciata da un account staff tramite il pulsante catalogo nell'hub Drag Race.


## Aggiornamento implementazione Drag Race — 27 novembre 2026

- Pubblicato il sistema visuale condiviso Pop Collectible / Minimal Glam per hub, giochi, selettori, tabelloni, Season Simulator e Track Record, con stati responsive, focus accessibili e supporto a `prefers-reduced-motion`.
- Guess Them All mantiene la ricerca sticky durante lo scorrimento; dopo aver indovinato una Queen, il nome apre il profilo completo. La fotografia mantiene il collegamento alla propria attribuzione/licenza.
- Slayoff usa il componente immagini Queen con fallback e collegamento alla fonte, invece di un'immagine diretta non attribuita.
- Il sincronizzatore Supabase `drag-race-catalog-sync` è alla versione 8 e integra la fonte Wikipedia descritta in `docs/drag-race/DATA_SOURCES.md`. I record già presenti vengono riconciliati e le preview Apple/iTunes verificate sono conservate.
- Il pulsante staff dell'hub mostra il numero di lipsync riconciliati e il numero di stagioni con sezione Wikipedia. La sincronizzazione non viene considerata eseguita finché non è stata lanciata da un account staff.
- La ricerca preview Apple/iTunes per i record Wikipedia usa titolo e artista e accetta solo corrispondenze esatte dopo normalizzazione; gli abbinamenti ambigui restano non eleggibili. Prima della prima sincronizzazione con la nuova fonte, il database aveva 13/800 lipsync con preview: il dato va rivalutato dopo l'azione staff.
- Verifiche locali: `npm run drag-race:wikipedia-parser:verify`, `npx tsc --noEmit`, `npx eslint --quiet`, `npm run build` e `git diff --check` superati.


## Chiarimento per il completamento Drag Race — 27 novembre 2026

- L'utente ha risolto il conflitto relativo a Guess Them All: **va mantenuta la cronologia completa delle partite**, non soltanto gli aggregati statistici. L'implementazione deve conservare i dettagli delle sessioni consultabili nello storico.
- L'utente ha confermato che Season Simulator e Badge/obiettivi/notifiche saranno controllati in un secondo momento: restano fuori dal completamento corrente e non devono essere modificati sulla base di regole inventate.
- Tutte le altre richieste Drag Race restano obbligatorie e devono essere portate a termine.
- Direzione grafica approvata: Camp & Colourful minimal/Apple-like, ispirazione app TV Time e Muvy, senza copiarne l'interfaccia; resta vincolante la reference visiva canonica Renqd.
- Stato di questa registrazione: decisioni chiarite e documentate. Non equivale a implementazione o verifica funzionale delle attività mancanti.


## Avvio completamento Drag Race — interventi iniziali (27 novembre 2026)

### Guess Them All
- Le Queen nascoste mostrano ora soltanto `???`, senza mascherare la lunghezza del nome carattere per carattere.
- Il controllo Aiuto compare soltanto dopo aver selezionato la card della Queen; il click successivo rivela una lettera. La card selezionata ha uno stato visivo e supporta tastiera.
- L'avvio della partita crea una sessione `GUESS_THEM_ALL`; la finalizzazione salva lo stato completo e il riepilogo (queue, Queen indovinate e mancanti con nome, franchise, errori, aiuti, tempo e percentuale).
- La cronologia nel profilo mostra i dettagli delle Queen indovinate e mancanti, oltre agli errori, aiuti, percentuale e durata.
- La finalizzazione usa la nuova RPC transazionale `drag_race_finalize_guess_them_all_session`, che salva sessione/risultato e richiama l'aggiornamento delle statistiche nella stessa transazione, evitando il doppio conteggio tra `drag_race_update_session` e `drag_race_record_guess_them_all`.
- La cancellazione di una singola partita ricostruisce gli aggregati e i dati periodici, inclusi i totali Queen indovinate di Guess Them All, a partire dalle sessioni rimaste.
- Migrazione applicata a Supabase: `20261127095553_drag_race_guess_them_all_history_integrity`. File locale allineato allo stesso identificativo.
- Verifica read-only: 723 Queen e 82 stagioni presenti nel catalogo live; prima dell'attivazione del nuovo flusso non risultavano sessioni/risultati/stats Guess Them All. La nuova RPC esiste, è eseguibile da `authenticated` e non da `anon`. Advisors eseguiti: restano warning preesistenti generali su funzioni SECURITY DEFINER e tabelle RLS senza policy; la nuova RPC segue il modello RPC protetto con controllo account approvato e ownership.

### UX e visual
- Applicata la prima passata della direzione approvata Camp & Colourful minimal/Apple-like: superfici scure, accenti rosa/viola, contrasti e card coerenti nelle pagine Drag Race e nei giochi.
- Le card Lalaparuza sono interamente cliccabili, più alte e con CTA coerente.
- La direzione è applicata nel codice ma non è ancora stata sottoposta al collaudo visuale manuale su desktop/mobile.

### Verifiche e rilascio
- GitHub Actions ha superato TypeScript, ESLint e build per i commit `e1938ea`, `8828eab` e `4fb4e9e`. I primi tentativi `bba383d`, `7418482` e `ab76eb7` avevano rilevato un errore JSX nella mappa delle card Lalaparuza, corretto nel commit `4fb4e9e`.
- I controlli automatici sui commit della nuova migrazione e del flusso atomico sono ancora in esecuzione; verificarne l'esito prima di dichiarare completato il blocco.
- Nessun deployment Production eseguito. Non è stato eseguito un test browser autenticato; il catalogo e i nuovi flussi richiedono ancora collaudo end-to-end.


## Aggiornamento Guess Them All — cronologia, raggruppamento e integrità statistiche (27 novembre 2026)

- Il catalogo passato al gioco ora include stagioni, franchise e partecipazioni Queen. La schermata di gioco offre filtri di navigazione per franchise e stagione e raggruppa le card per prima partecipazione pertinente, mantenendo una sola card per Queen. Le Queen indovinate mostrano foto, franchise e partecipazioni/placement originali disponibili nel catalogo.
- La ricerca resta sticky. La card nascosta è selezionabile con mouse o tastiera; soltanto dopo la selezione compare l'azione «Rivela una lettera».
- Il payload della cronologia è stato ridotto per restare nei limiti JSON delle RPC: lo stato conserva gli ID della queue e delle Queen indovinate, mentre il profilo risolve nomi e placement dal catalogo. Il riepilogo conserva percentuale, errori, aiuti, durata, risultati per franchise e numero di lettere rivelate per Queen.
- La finalizzazione è stata corretta dopo l'ispezione della funzione `drag_race_create_session`: questa registra già `games_started`. La finalizzazione usa `drag_race_update_session` per stato/risultato e contatori completata/interrotta; una RPC interna separata aggiunge esclusivamente i totali Queen indovinate, evitando il doppio conteggio.
- La RPC interna `drag_race_add_guess_them_all_queen_counts` non è eseguibile da `authenticated` né da `anon`; viene invocata soltanto dalla finalizzazione server-side. La RPC pubblica di finalizzazione è eseguibile da `authenticated` e non da `anon`.
- La ricostruzione statistiche dopo cancellazione singola considera anche percentuale, tempo, errori, aiuti e Queen indovinate per le sessioni Guess Them All completate o interrotte.
- Migrazioni live e file locali allineati:
  - `20261127095553_drag_race_guess_them_all_history_integrity`
  - `20261127100015_drag_race_history_stats_rebuild_accuracy`
  - `20261127100129_drag_race_guess_them_all_stats_session_counters`
  - `20261127100247_drag_race_guess_them_all_internal_stats_guard`
- Test SQL transazionale con rollback superato: creazione sessione, finalizzazione completata, risultato, statistiche aggregate, statistiche settimanali, cancellazione singola e ricostruzione; nessun dato di prova persistente. Verifica successiva: 0 sessioni, 0 risultati e 0 righe statistiche Guess Them All residue.
- La cronologia nel profilo mostra Queen indovinate e mancanti con partecipazioni/placement, riepilogo per franchise e aiuti utilizzati.
- La navigazione Lalaparuza è stata rifinita in una colonna verticale di card alte e interamente cliccabili.
- CI: i commit `153c81b`, `2c9d320` e `55f3e64` hanno superato TypeScript/ESLint/build. I controlli sui commit successivi che includono la risoluzione dei dati Queen nel profilo e l'ultimo layout verticale sono ancora in esecuzione; verificarli prima di chiudere il blocco.
- Nessun deployment Production eseguito e nessun test browser autenticato eseguito.


## Aggiornamento Lalaparuza — brani unici, coppie multiple e risultati (27 novembre 2026)

- Guess the Lipsync raggruppa i record per titolo/artista normalizzati e mantiene tutte le coppie Queen distinte del brano negli episodi/stagioni selezionati. La prima risposta può essere una qualunque Queen presente in una coppia; la seconda è limitata al partner della stessa coppia. La rinuncia mostra tutte le coppie associate al brano.
- La query Guess the Lipsync include i record con artista e coppia esatta anche quando la preview manca; un prompt entra nell'estrazione soltanto se almeno un record del gruppo ha una preview verificata. Se un brano è ripetuto e una delle sue righe ha la preview, le altre coppie dello stesso brano restano comunque valide.
- Lipsync for Your Life e Slayoff deduplicano i brani per titolo/artista, evitando estrazioni sovrappesate da ripetizioni dello stesso brano in episodi diversi.
- Lipsync for Your Life: le card Queen sono interamente cliccabili; il pulsante è «Shantay»; aggiunti «Double Shantay» (entrambe vincono) e «Double Sashay» (nessuna vincitrice, entrambe registrano una sconfitta). Le decisioni sono registrate nel riepilogo sessione.
- Slayoff: aggiunti filtri stagione per i brani, deduplicazione, salvataggio di modifiche/randomizzazione dei brani e card Queen fotografiche per il duello attivo. Il tabellone riceve animazioni di ingresso/avanzamento e mantiene il riepilogo delle due semifinaliste al terzo posto condiviso.
- Il catalogo live verificato prima della nuova sincronizzazione contiene 845 record lipsync, circa 802 combinazioni titolo-artista e 17 preview. Edge Function `drag-race-catalog-sync` versione 10 attiva; la nuova ricerca Apple/iTunes USA deve ancora essere eseguita da un account staff per misurare l'aumento reale delle preview.
- CI: i commit `81f61d3`, `4fff2f1` e `94ca28d` hanno superato TypeScript/ESLint/build. I controlli per gli ultimi interventi su Lipsync for Your Life, Slayoff e documentazione sono in esecuzione.
- Nessun deployment Production eseguito.


## Hardening delle partite interrotte — 27 novembre 2026

- Il test transazionale della finalizzazione ABANDONED ha individuato un vincolo preesistente in `drag_race_update_session`: per il primo risultato interrotto di un franchise veniva tentato l'inserimento di `best_result = NULL`, incompatibile con il vincolo NOT NULL di `drag_race_user_stats`.
- Aggiunto il trigger `drag_race_user_stats_best_result_default`, che normalizza a 0 il risultato migliore quando una sessione interrotta non ha un punteggio completato. Non altera i risultati completati.
- Migrazione Supabase e file locale allineati: `20261127101426_drag_race_interrupted_session_best_result_default`.
- Test SQL transazionale con rollback ripetuto e superato: avvio sessione, finalizzazione ABANDONED, contatori avviata/interrotta, Queen indovinate, assenza di riga risultato completato e cancellazione/ricalcolo storico. Nessun dato di prova persistente.


- Guess Them All salva inoltre lo stato attivo ogni 15 secondi tramite `drag_race_update_session`: queue, Queen trovate, errori, aiuti e tempo. Se la scheda viene chiusa senza passare dal pulsante di uscita, la sessione resta consultabile come In corso con l'ultimo stato sincronizzato; la finalizzazione esplicita la chiude come COMPLETED o ABANDONED.
- Test SQL transazionale con rollback superato anche per autosave ACTIVE → finalizzazione ABANDONED → statistiche interrotte → cancellazione e ricostruzione. Nessun dato di prova persistente.

## 27 novembre 2026 — nuova architettura catalogo Queen e lipsync dinamici (lavoro in corso)

### Decisione funzionale confermata
- Il catalogo permanente è centrato su Queen, fotografie con provenienza/licenza, alias, franchise, stagioni di partecipazione e statistiche/placement originali disponibili.
- Restano i dati strutturali di franchise, stagioni, episodi e challenge necessari alle funzionalità esistenti, inclusa Track Record. I placement originali delle Queen sono dati di carriera e non precompilano le Track Record personali.
- Non devono più essere sincronizzati o mantenuti come catalogo permanente canzoni, lipsync, coppie Queen o metadati Apple/iTunes.
- Le tre modalità Lalaparuza useranno Wikipedia MediaWiki API e Apple/iTunes al momento del gioco. Candidati ambigui, incompleti o senza preview vengono scartati automaticamente.
- Tutti i franchise e le stagioni sono selezionati per impostazione predefinita; i filtri utente restano disponibili.
- Le tabelle e i dati lipsync legacy non sono stati cancellati: saranno dismessi soltanto dopo la rimozione e la verifica di tutte le dipendenze applicative.

### Modifiche locali iniziali
- Creato supabase/functions/drag-race-lipsync-source/ con un nuovo servizio Edge Function autenticato, parser Wikipedia isolato, verifica cast/episodi, raggruppamento per titolo/artista, preview iTunes esatta e cache in memoria a 6 ore. Il risultato include tutte le coppie e le occorrenze con provenienza Wikipedia.
- Guess the Lipsync, Lipsync for Your Life e Slayoff sono stati collegati al nuovo helper client; le rispettive pagine non interrogano più drag_race_lipsyncs. I filtri franchise/stagione e le funzioni di cambio brano usano il recupero dinamico.
- Il nuovo servizio non scrive canzoni o coppie nel database. La richiesta può filtrare franchise/stagioni, chiedere fino a 200 candidati ed escludere brani già proposti.
- Modificata localmente supabase/functions/drag-race-catalog-sync/index.ts: la sincronizzazione non scrive più righe drag_race_lipsyncs, non arricchisce brani con iTunes, azzera il campo legacy drag_race_episodes.lip_sync, non conserva dati lipsync dentro raw_data, non scrive fatti lipsync e non inserisce il titolo della canzone nei template Track Record. I conteggi lipsync legacy vengono azzerati nello stato sincronizzazione.
- Aggiunta la configurazione verify_jwt = true per il nuovo servizio in supabase/config.toml.
- Nessuna migrazione database eseguita; nessun dato legacy cancellato; nessuna Edge Function live aggiornata; nessun deployment Vercel/Production eseguito.
- Verifiche locali superate: npm run drag-race:wikipedia-parser:verify; npx tsc --noEmit; npm run lint (solo warning preesistenti, nessun errore); npm run build; transpilation esbuild delle due Edge Function; diff check. Il nuovo servizio Edge è stato inoltre sottoposto a controllo TypeScript con stub locali per i global Deno; il vero deno check non è disponibile nella sandbox corrente.
- Audit read-only database: 845 righe legacy in drag_race_lipsyncs e 802 valori non null in drag_race_episodes.lip_sync. Le tre modalità Lalaparuza non leggono più drag_race_lipsyncs; Season Simulator resta però una dipendenza legacy temporanea e continua a leggerla, essendo fuori perimetro. Per questo la tabella non viene svuotata o eliminata finché Season Simulator non sarà riaperto. Il nuovo catalog sync azzererà lip_sync sugli episodi alla prossima sincronizzazione; nessun dato è stato modificato nel database in questo ciclo.
- Non è ancora stato eseguito un test end-to-end contro il nuovo servizio live: le Edge Function non sono state distribuite. Nessuna migrazione database, nessun push e nessun deployment Vercel eseguiti.


## 27 novembre 2026 — fase grafica Pop Collectible: Hub Drag Race

- Avviata la fase grafica senza riaprire la progettazione: identità rosa/viola/lilla, linguaggio pop e televisivo, hub con quattro card. Il solo mockup già approvato resta il tabellone Slayoff; nessun mockup aggiuntivo richiesto o introdotto.
- Ridisegnato components/drag-race/hub.tsx: hero editoriale Pop Collectible con collage di tre ritratti già presenti nel progetto, titolo e micro-label; quattro card originali con gerarchia tipografica, numerazione, artwork iconografico, varianti cromatiche e CTA.
- Aggiornato app/(platform)/drag-race.css con stile dedicato e responsive per desktop e mobile. Le scorciatoie Classifiche community e I tuoi risultati, gli strumenti staff e il flusso di sincronizzazione sono stati mantenuti.
- Nessuna modifica alla navigazione globale, alla bottom navigation mobile, alle funzionalità delle modalità o ai dati.
- Verifiche del blocco Hub: npx tsc --noEmit, npx eslint --quiet components/drag-race/hub.tsx, npm run build e git diff --check superati.
- Stato: Hub aggiornato localmente; non eseguiti push GitHub né deploy. Prossimo blocco: profilo Queen e pagine stagione, poi Guess Them All e le modalità Lalaparuza; Slayoff dovrà rispettare il tabellone approvato.


## 27 novembre 2026 — fase grafica Pop Collectible: avanzamento schermate

- Ripresa la fase grafica dall'Hub Drag Race e dal profilo Queen, già aggiornati nel blocco precedente.
- Completata la veste Pop Collectible per Guess Them All: configurazione, schermata di gioco, card delle Queen, stato completato e risultati. Nessuna modifica a regole, progressi, autosalvataggio o persistenza.
- Completato il Game Center Lalaparuza con tre card dedicate, responsive desktop/mobile.
- Allineate alla stessa identità le schermate Guess the Lipsync, Lipsync for Your Life e Slayoff: hero, configurazione, controlli, superfici di gioco e risultati. La geometria e la disposizione del tabellone Slayoff approvato non sono state modificate.
- Allineati anche Track Record (archivio e editor) e Season Simulator: hero, pannelli, card e accenti coerenti con la palette rosa/lilla/viola.
- Nessuna modifica a navigazione globale o bottom navigation mobile. Nessuna modifica funzionale, al database o alle Edge Function in questo blocco grafico.
- Verifiche superate dopo l'insieme delle modifiche: `npx tsc --noEmit`, ESLint mirato sui componenti modificati, `npm run build` e `git diff --check`.
- Stato: modifiche locali non ancora committate, push o deploy. Restano da completare la revisione visiva responsive effettiva e le schermate secondarie (stagioni salvate, dettaglio Track Record, classifiche e risultati personali).

## 2026-11-27 — Drag Race: schermate secondarie e responsive pass

- Ripreso il lavoro dalla sandbox persistente `renqd-drag-race-completion`; recuperato lo snapshot locale con le modifiche grafiche precedenti non committate. Nessuna modifica precedente è stata scartata.
- Rifinite le card dell'archivio Stagioni salvate e la presentazione in sola lettura delle stagioni completate; aggiunti adattamenti per viewport stretti e tabelle scorrevoli.
- Eseguito un pass responsive sul dettaglio Track Record: toolbar verticale su mobile, controlli export a griglia, statistiche più compatte, contenitori con larghezza vincolata e stampa senza controlli.
- Eseguito un pass responsive su classifiche e archivio personale Drag Race: gestione overflow tabelle, filtri in colonna e griglie statistiche adattive.
- Le pagine di archivio, dettaglio stagione, dettaglio Track Record e classifiche erano già presenti come funzionalità; questo blocco ne completa soprattutto la rifinitura visiva/responsive senza cambiare il modello dati o la logica applicativa.
- Verifiche superate: `npx tsc --noEmit`, ESLint mirato (0 errori; 1 warning preesistente `@next/next/no-img-element` nel dettaglio stagione salvata), `npm run build`, `git diff --check`.
- Limite della verifica: non è stato eseguito un collaudo browser autenticato a viewport desktop/tablet/mobile; il responsive pass è verificato tramite CSS/build e resta da controllare visivamente su dispositivi reali.
- Nessun commit, push, deploy, migrazione o intervento sul database eseguito.


## 29 novembre 2026 — avvio implementazione catalogo Drag Race e restyling

### Decisioni e audit iniziale
- Ricevuta conferma owner della specifica Drag Race consolidata (27 decisioni), incluse le decisioni tecniche 26A e 27A.
- Aggiornato `PROJECT_DECISIONS.md` su `main` con il registro delle nuove decisioni.
- Repository operativo: `main` esclusivamente, come stabilito dalle regole vincolanti. Il branch `develop` risulta attualmente identico a `main` al commit `d601ed0fc911622d71cca55a21b383a3da82589c`; non viene usato come branch operativo.
- Vercel project `renqd` collegato al repository `opidevelop/renqd`. Ultimo deployment Production verificato al momento dell'audit: commit `3cc6b1866a3deef9af604cf197e610b0a3eb605e`, stato READY, alias `renqd.app`. Il commit `d601ed0fc911622d71cca55a21b383a3da82589c` ha un deployment READY su `develop` ma non è ancora quello servito dal dominio Production.
- Supabase live: progetto `dgbogctuqtxzckigccbf`, stato ACTIVE_HEALTHY, PostgreSQL 17.6.1, regione eu-west-1.
- Workbook ricevuto: `renqd_dragrace.xlsx`. Fogli e righe verificate: Catalogo (1.037 record dati; colonne Franchise, Stagione, Nome queen, Placement finale, Immagine), Poster (90 record dati; Franchise, Stagione, Immagine), Franchise (25 record dati; Franchise, Immagine). Il foglio Franchise contiene un'area di formattazione anomala fino alla colonna 16.381, da ignorare durante la lettura: i dati effettivi sono nelle prime due colonne.

### Stato implementazione
- Nessuna migrazione Supabase o modifica applicativa è stata ancora applicata in questo audit iniziale.
- Prossimo lavoro: mappatura delle route/componenti Drag Race e delle funzioni di sincronizzazione attuali; audit schema/migrazioni e dati live; progettazione del modello normalizzato e importazione non distruttiva; quindi implementazione incrementale con test e deployment cumulativo.
- Non dichiarare la nuova gestione Excel, i selettori condivisi, le modifiche Appunti, Slayoff o Name 'Em All disponibili in produzione finché codice, database, build, deploy e test richiesti non sono verificati.


## 29 novembre 2026 — reset del piano Drag Race e nuova base catalogo Excel

Questa sezione è il riferimento operativo corrente per il perimetro Drag Race definito dalla specifica tecnica definitiva v1.0 del 29 novembre 2026 (`Testo incollato(5).txt`). Le annotazioni precedenti che descrivono modifiche grafiche Drag Race locali/non committate di sessioni precedenti sono considerate obsolete e non fanno parte della baseline: il lavoro riparte dal codice effettivamente presente su `main`. Le decisioni già approvate e non in conflitto restano valide; le regole specifiche delle modalità non vengono riaperte.

### Stato Git e ambienti
- Branch operativo: `main` esclusivamente.
- Commit applicativo presente su `main` al riavvio: `87b689a312bf7ff9b06bf3bb940c1ab02d6560e4` (preferenza artwork ufficiale per poster stagione).
- Working tree verificato pulito prima dell'avvio del nuovo ciclo.
- Snapshot e sandbox Vercel precedenti di sviluppo Renqd eliminati su richiesta dell'owner; i deployment Production, il repository GitHub, il dominio e il progetto Supabase non sono stati cancellati.
- Nuova sessione di lavoro Vercel attiva: `renqd-drag-race-implementation`.
- TypeScript, ESLint e build Next.js superati sulla baseline `main` appena ripristinata. Questo è un controllo di baseline, non un collaudo delle nuove funzionalità.

### Specifica attiva
- La specifica tecnica Drag Race v1.0 del 29 novembre è approvata e costituisce il perimetro operativo: catalogo Excel, sincronizzazione Excel–Supabase, modello Franchise/Queen/Stagioni/Partecipazioni, gestione amministrativa, selettori condivisi, Appunti, Lipsync for Your Life, Guess the Lipsync, Slayoff e Name 'Em All.
- Workbook ufficiale verificato: `renqd_dragrace.xlsx`; fogli `Catalogo` (1.037 partecipazioni, 798 nomi distinti), `Poster` (90 record), `Franchise` (25 record). Le 16.381 colonne formattate del foglio Franchise sono anomalia di formattazione: i dati reali sono nelle prime due colonne.
- Excel è la fonte amministrativa ufficiale; Supabase è il database operativo. Ogni modifica amministrativa deve essere coordinata, idempotente, tracciata e verificata su entrambi i sistemi. Nessuna riga Excel può essere cancellata; le correzioni devono conservare lo storico.
- Le decisioni specifiche già approvate per le modalità restano applicabili dove compatibili. In particolare non si alterano le regole di gioco già approvate né le eccezioni temporanee già registrate in `PROJECT_DECISIONS.md`.

### Audit Supabase live — sola lettura
Progetto `dgbogctuqtxzckigccbf` (ACTIVE_HEALTHY). L'infrastruttura Drag Race presente è una base precedente/eterogenea e non corrisponde ancora al modello relazionale richiesto dalla nuova specifica. Conteggi rilevati:
- `drag_race_franchises`: 23;
- `drag_race_queens`: 723;
- `drag_race_seasons`: 82;
- `drag_race_episodes`: 857;
- `drag_race_lipsyncs`: 845;
- `drag_race_sessions`: 23;
- `drag_race_results`: 4;
- `drag_race_track_records`: 1;
- `drag_race_track_record_templates`: 82;
- `drag_race_saved_seasons`, `drag_race_catalog_reports` e `drag_race_archive_imports`: 0 ciascuna.

Sono state rilevate FK da episodi, facts, lipsync e template/Track Record verso il catalogo stagioni/Queen; le sessioni e i risultati sono dati di gioco persistenti. Non è stata eseguita alcuna cancellazione o modifica dei dati Supabase in questo audit. Non eliminare in blocco le tabelle di sessioni, risultati, Track Record, commenti, preferenze o statistiche: contengono dati utente. Il nuovo modello catalogo va progettato e popolato separatamente; la migrazione dei riferimenti applicativi e l'eventuale dismissione delle tabelle legacy avverranno solo dopo verifica delle dipendenze e conservazione dei dati.

### Stato implementativo corrente
- Nuovo schema catalogo v2 creato con tabelle separate per Franchise, Queen, Stagioni e Partecipazioni, più import run idempotenti, righe di staging, revisione duplicati, storico correzioni e registro workbook. Le nuove tabelle hanno RLS attivo e lettura limitata a utenti approvati; audit/import sono limitati allo staff e lo storico correzioni al solo OWNER.
- Il codice Drag Race presente su `main` contiene già le route e le modalità legacy; non è ancora stato trasformato integralmente per il modello Excel normalizzato.
- Applicata al database live la migrazione `20261129195918_drag_race_excel_catalog_v2`; le nuove tabelle normalizzate sono presenti con RLS abilitato.
- Import dei dati Excel non ancora eseguito: prima dell'applicazione ai record operativi va completata la validazione identità/deduplicazione; il workbook resta integro e non è stato modificato.
- Nessuna nuova interfaccia amministrativa Excel/Supabase è dichiarata completata.
- La migrazione è presente su `main` con il nome allineato alla history Supabase. Il commit applicativo che contiene lo schema è `7d0b64fce17f947a56b2ff082695b76ae37a995b`; deployment Vercel relativo verificato `READY`. Nessuna funzionalità UI nuova è ancora dichiarata disponibile in produzione. I successivi commit `68872ff` e `515a4d6` hanno riallineato il nome del file alla versione registrata da Supabase.
- Il vecchio catalog-sync Edge Function e le tabelle legacy richiedono revisione e sostituzione coordinata, senza interrompere le funzionalità che dipendono ancora da episodi/season IDs.

### Prossime attività vincolanti
1. Definire schema normalizzato e mapping deterministico dal workbook, incluse identità Queen e partecipazioni separate.
2. Implementare migrazioni additive/versionate, audit storico e pipeline di importazione/validazione; non cancellare dati utente.
3. Testare import completo, deduplicazione e integrità prima di spostare le letture applicative.
4. Implementare sincronizzazione coordinata Excel–Supabase e pannello OWNER/ADMIN.
5. Adeguare selettori, modalità, Appunti e interfacce secondo la specifica.
6. Eseguire test funzionali, RLS, responsive, regressione e build; poi commit su `main`, push, deploy e verifica Production.

Nessuna funzionalità del nuovo progetto va dichiarata completata prima della verifica prevista dai criteri di accettazione della specifica.



## 29 novembre 2026 — pipeline Excel v2 e dismissione scrittura legacy

Questo aggiornamento è il riferimento operativo più recente e prevale sulle note di stato precedenti quando descrivono import, UI o sincronizzazione del catalogo.

- Il nuovo modello normalizzato v2 è applicato su Supabase: Franchise, Queen, Stagioni, Partecipazioni, import run idempotenti, righe di staging, revisione duplicati, change log e registro workbook.
- È stata applicata la migrazione di autorizzazione per la pipeline: OWNER/ADMIN approvati possono creare e gestire gli import e le revisioni; le correzioni dei record catalogo restano OWNER-only; nessuna policy DELETE è stata aggiunta. Le policy di lettura usano helper auth scalari. I metadati dei workbook sono leggibili da OWNER/ADMIN, mentre gli oggetti binari del bucket restano scaricabili solo dall'OWNER.
- L'endpoint POST /api/drag-race/catalog/sync riceve un file XLSX, valida struttura e fogli, calcola SHA-256, normalizza gli URL immagine conservando l'URL originale nello staging, archivia il file nel bucket privato drag-race-archives/catalog/, registra l'import in modo idempotente e mette le righe in staging. Non scrive ancora entità nel catalogo operativo.
- La pagina /drag-race mostra il pannello «Gestione catalogo» solo a OWNER/ADMIN approvati. Sono disponibili API GET/PATCH per la coda di revisione e azioni OWNER-only per confermare identità Queen, separare identità omonime, allineare i nomi franchise o gestire il poster mancante. Export Excel e sincronizzazione finale saranno esposti dopo revisione e controlli di coerenza.
- Il parser XLSX è implementato con Node built-in ZIP/deflate e XML, senza nuove dipendenze npm. È stato verificato con un workbook XLSX di test a tre fogli.
- L'Edge Function legacy drag-race-catalog-sync è stata disabilitata (HTTP 410): nessuna sincronizzazione automatica da fonti esterne. Le vecchie RPC import_drag_race_archive e admin_add_drag_race_entry non sono più eseguibili da authenticated, anon o service_role; revoche verificate.
- Il workbook analizzato contiene 1.037 partecipazioni, 90 righe Poster e 25 franchise. Il controllo statico ha rilevato 206 gruppi di nomi Queen ripetuti da sottoporre a risoluzione identità, due disallineamenti di denominazione franchise tra fogli e un poster mancante. Non vengono unificate Queen in base al solo nome e nessun record operativo è stato ancora scritto.
- L'archivio binario del workbook e il registro workbook verranno completati al primo upload autenticato dal pannello; il checksum e il nome del file sono pronti per l'import idempotente. Se lo staging esiste già senza archivio binario, il successivo upload completa l'archiviazione senza duplicare le righe.
- Rimossa l'infrastruttura di staging legacy non più usata: tabelle drag_race_archive_imports e drag_race_catalog_sync_state e RPC import_drag_race_archive/admin_add_drag_race_entry eliminate. Erano strutture di import obsolete; nessuna sessione, risultato, Track Record, episodio, fact, preferenza o statistica è stata cancellata.\n- Dati legacy e dati utente restano intatti: non sono state eliminate sessioni, risultati, Track Record, episodi, facts, preferenze o statistiche. La migrazione delle modalità e la dismissione delle tabelle legacy sono ancora da eseguire dopo il crosswalk.
- Verifiche locali sulla baseline modificata: TypeScript, ESLint e build Next.js superati. Deployment Production verificato READY sul commit applicativo 5e150899d533f2e109629edea2e1145255a635b0; alias renqd.app, www.renqd.app e renqd.vercel.app assegnati senza errori.

### Prossime attività
1. Pubblicare e verificare la pipeline in Production.
2. Caricare il workbook dal pannello OWNER/ADMIN e completare l'archiviazione privata.
3. Caricare il workbook dal pannello e usare la coda di revisione OWNER per identità Queen e allineamenti franchise; poi eseguire controlli reachability/content-type sugli URL.
4. Dopo conferma esplicita, creare le entità e partecipazioni normalizzate, con crosswalk verso gli ID legacy necessari a cronologia e Track Record.
5. Migrare selettori e modalità al nuovo catalogo, poi testare RLS, regressione e dati storici prima di dismettere le tabelle legacy non più referenziate.


## 29 novembre 2026 — applicazione atomica del catalogo Excel v2

- Il secondo workbook acquisito dall'OWNER è il run `dbaf3d6c-cc19-49f5-99ec-2a1a18e99a03`. La verifica live ha confermato 1.152 righe di staging valide: 1.037 `Catalogo`, 90 `Poster`, 25 `Franchise`; nessuna riga INVALID.
- Il workbook aggiornato contiene **797 Queen distinte** (non 798: il controllo diretto del file aggiornato e il conteggio PostgreSQL normalizzato concordano), 206 gruppi di nomi ripetuti. Tutte le 206 revisioni Queen risultano `SAME_IDENTITY`; la revisione franchise risulta `USE_CATALOG_NAMES`. Non è rimasta alcuna revisione aperta. Il poster precedentemente mancante è stato aggiunto.
- Applicata la migrazione `20261129210000_drag_race_catalog_atomic_apply.sql`: aggiunti i campi immagine a livello di partecipazione e l'RPC `drag_race_apply_catalog_import(uuid)`, SECURITY INVOKER, eseguibile da authenticated ma con controllo OWNER approvato nel corpo funzione. L'operazione è transazionale, idempotente e si interrompe se il catalogo v2 contiene già record, se restano revisioni o se i conteggi non coincidono.
- Test preliminare della RPC eseguito in una transazione autenticata come OWNER e poi annullato con ROLLBACK. Successivamente l'OWNER ha autorizzato l'applicazione e il run è stato applicato realmente in transazione: 25 franchise, 90 stagioni, 797 Queen e 1.037 partecipazioni.
- Aggiunta route `POST /api/drag-race/catalog/apply` e azione OWNER nel pannello Gestione catalogo, con riepilogo e conferma esplicita. L'import reale è stato eseguito direttamente tramite la stessa RPC autenticata; il pannello resta disponibile per gli import successivi.
- Le immagini conservano URL normalizzato e URL originale. Licenza e raggiungibilità delle immagini non sono state verificate indipendentemente: i metadati sono marcati `UNVERIFIED`; non dichiarare completata la verifica di licenza né rimuovere i fallback. Il progetto non automatizza scraping Fandom.
- Nessuna tabella legacy, sessione, risultato, Track Record, episodio, fatto, preferenza o statistica è stata cancellata o aggiornata. Le modalità continuano a dipendere dal catalogo legacy finché non sarà completato il crosswalk e il passaggio delle letture.
- Commit applicativo più recente in questa fase: `e437b10127f621e6f99d18c8b3e32bd65be06234`. GitHub Actions #1007 e deployment Production Vercel sono in corso al momento di questo aggiornamento; verificare entrambi prima di chiedere all'OWNER di usare il nuovo pulsante.

### Prossimi passaggi
1. Chiudere CI e verificare Production READY sul commit corrente.
2. L'OWNER applica il run corrente dal pannello: confermare che il database v2 contenga esattamente 25/90/797/1.037 e che tutte le 1.152 righe siano APPLIED.
3. Eseguire crosswalk stabile verso codici franchise/season e Queen legacy, senza modificare i dati utente; verificare dipendenze e foreign key.
4. Migrare progressivamente le letture dei selettori e delle modalità, preservando la compatibilità dei dati storici.
5. Verificare separatamente licenze, attribuzioni e disponibilità delle immagini prima di esporle come artwork utilizzabile.


## 29 novembre 2026 — catalogo applicato e crosswalk legacy iniziale

- Run Excel `dbaf3d6c-cc19-49f5-99ec-2a1a18e99a03` completato con stato `SUCCEEDED`. Verifiche live: 25 franchise, 90 stagioni, 797 Queen, 1.037 partecipazioni. Tutte le 1.152 righe sono `APPLIED`; nessuna riga residua, nessun riferimento partecipazione→Queen/stagione orfano e nessun nome normalizzato duplicato.
- I dati legacy non sono stati modificati o cancellati. Creato `drag_race_catalog_legacy_crosswalk` per collegare gli ID legacy alle entità v2.
- Crosswalk esatto: 23/23 franchise, 82/82 stagioni, 715/723 Queen. La differenza ESAS è stata risolta tramite alias metadata: il nome Excel `Drag Race España: All Stars` è preservato, mentre il codice legacy ESAS e l'ID stagione `ESAS-S01` sono collegati senza rinominare il record sorgente.
- Otto Queen legacy non hanno una corrispondenza normalizzata esatta e restano `NEEDS_REVIEW`: Athena Likis, ChelseaBoy, Kalorie Karbdashian Williams, Kornbread "The Snack" Jeté, La Bella Vampi, Lydia B. Kollins, Rosé e Sapphira Cristál. Sono presenti suggerimenti non vincolanti per i casi con corrispondenza basata su punteggiatura/diacritici e due candidati parziali. Nessuna identità è stata unita automaticamente.
- Aggiunta API e pannello OWNER per risolvere il crosswalk legacy: conferma di una Queen del catalogo o dichiarazione esplicita di assenza di corrispondenza. Le decisioni sono atomiche e registrate nel change log; aggiunto il tipo audit `LEGACY_CROSSWALK`.
- Il test della funzione `drag_race_resolve_legacy_crosswalk` per l'abbinamento ChelseaBoy → Chelsea Boy è stato eseguito in transazione autenticata OWNER con ROLLBACK: funzione e audit hanno superato il test senza modificare il crosswalk.
- Stato: 23 franchise e 82 stagioni legacy sono collegati; 715 Queen legacy collegate; 8 Queen richiedono revisione OWNER. Tutte le vecchie sessioni, risultati, episodi, facts, Track Record, template, commenti, preferenze e statistiche sono conservati.
- Le immagini importate restano marcate `UNVERIFIED` per licenza e raggiungibilità; non si automatizza scraping Fandom. La UI di gestione crosswalk è in attesa di CI e deploy del commit corrente.

### Prossimi passaggi
1. Verificare CI e Production READY per il pannello crosswalk.
2. L'OWNER rivede le otto Queen legacy nel pannello «Riconciliazione Queen legacy»; non confermare una corrispondenza se non è certa.
3. Verificare licenze e disponibilità artwork e completare i controlli sulle immagini senza accesso automatizzato a Fandom.
4. Analizzare le letture legacy per ciascuna modalità e migrare progressivamente le query al catalogo v2 usando il crosswalk; mantenere compatibilità per i dati non mappati.
5. Solo dopo test di regressione e integrità, pianificare l'eventuale dismissione delle tabelle catalogo legacy, mai delle tabelle con dati utente.


## 2026-11-29 — Catalogo Drag Race v2, Guess Them All e Appunti

### Stato operativo aggiornato

La sezione seguente aggiorna e supera le note precedenti sul crosswalk e sulla prima migrazione delle modalità.

**Catalogo ufficiale applicato**
- Workbook applicato: run `dbaf3d6c-cc19-49f5-99ec-2a1a18e99a03`.
- 25 franchise, 90 stagioni, 797 identità Queen, 1.037 partecipazioni.
- 1.152 righe di staging applicate; nessuna partecipazione orfana; nessun nome normalizzato duplicato.
- Le tabelle legacy e i dati utente sono stati conservati.

**Crosswalk legacy completato**
- 23/23 franchise legacy collegati.
- 82/82 stagioni legacy collegate.
- 723/723 Queen legacy collegate.
- La Bella Vampi è stata collegata a Vampirashian: il record legacy conteneva già Vampirashian come alias e l'OWNER aveva confermato che si trattava della stessa persona. L'alias storico è stato aggiunto alla Queen normalizzata e la correzione è stata registrata nel change log.
- Nessuna fusione basata esclusivamente sulla somiglianza dei nomi.

**Migrazione Guess Them All / Name 'Em All**
- La pagina carica ora franchise, stagioni, Queen e partecipazioni dal catalogo v2.
- Le 25 franchise sono esposte attraverso i codici stabili presenti nei metadati del catalogo.
- I conteggi statistici server-side sono verificati contro le partecipazioni v2, con conteggio distinto delle Queen.
- Il contatore di utilizzo dei franchise viene incrementato all'avvio di una sessione e alimenta l'ordinamento del selettore.
- I placement sono conservati come stringhe sorgente, senza conversioni arbitrarie.
- Le card Queen non indovinate mostrano `?`; «Indizio» rivela una lettera casuale non già rivelata, rispettando lettere Unicode, spazi e caratteri speciali. Le card indovinate mostrano soltanto nome e franchise.
- Le card stagione sono collassabili e restano consultabili nel riepilogo finale.
- Suoni e feedback di scoperta riutilizzano il modulo e la preferenza audio di Name 'Em All Pokémon.
- La pagina profilo individuale Queen è stata rimossa come richiesto dalla specifica.
- Test database della creazione/finalizzazione sessione su tutti i codici franchise eseguito in transazione con rollback: nessun record di test persistente e nessuna modifica alle statistiche utente.

**Immagini**
- Le route Queen, franchise e stagione risolvono prima il catalogo normalizzato e il crosswalk.
- Rimossa la ricerca/scraping automatizzata Fandom dalle route Queen e franchise.
- La ricerca alternativa su Wikimedia Commons resta subordinata alla mancanza dell'immagine e al controllo della licenza.
- I link immagine importati dal workbook restano marcati UNVERIFIED finché non viene completata una verifica delle fonti/licenze.

**Appunti**
- Individuata la causa della perdita degli a capo: il sanitizer server-side e il trigger PostgreSQL eliminavano i tag `div` generati da `contentEditable`, concatenando i blocchi di testo.
- Il sanitizer API e quello PostgreSQL ora conservano i blocchi `div`; la rimozione dei contenuti script e dei tag non ammessi è mantenuta.
- Test SQL verificato: due blocchi `div` e i relativi `br` restano separati; il contenuto di `script` viene eliminato.

### Cosa resta da completare

1. Verificare la build e il deploy Production del commit più recente prima di considerare disponibili le modifiche.
2. Completare il componente condiviso per la selezione delle stagioni e portarlo progressivamente nelle modalità.
3. Migrare le letture di Lipsync for Your Life, Guess the Lipsync, Slayoff e Track Record al catalogo v2, mantenendo il crosswalk verso gli identificativi legacy dove servono episodi, brani, risultati e sessioni storiche.
4. Completare e verificare la struttura Name 'Em All per stagione, inclusi i casi di Queen presenti in più stagioni; non introdurre duplicazioni di identità o modifiche non approvate alle regole di gioco.
5. Testare in UI il salvataggio e la riapertura degli Appunti con paragrafi, elenchi puntati e numerati; il test del sanitizer DB è già passato.
6. Completare i restyling di Lipsync for Your Life, Guess the Lipsync e Slayoff senza alterare le regole di gioco.
7. Completare i test responsive, autorizzazioni, sincronizzazione Excel/Supabase e regressione.
8. Non dismettere le tabelle legacy finché tutte le modalità e i dati storici non saranno stati verificati; non eliminare mai tabelle o record utente.



### Aggiornamento 2026-11-29 — Selettore stagioni condiviso

- Creato `SeasonPicker` riutilizzabile: card poster quasi quadrate, scorrimento orizzontale su mobile, raggruppamento per franchise, selezione singola/multipla e comandi di selezione per gruppo.
- Name 'Em All include ora la scelta delle stagioni prima dell'avvio; i codici stagione selezionati vengono salvati nella sessione.
- Il backend verifica che ogni stagione appartenga a uno dei franchise selezionati e calcola i conteggi Queen sulle sole stagioni scelte.
- Test transazionale su un singolo franchise e una singola stagione completato con rollback; nessun dato utente persistente modificato.
- Production READY sul commit `7aae912be830bc4aa39cfc7ccd2fcd937a9dc833`.

Il selettore è pronto per essere integrato nelle altre modalità. Per Lipsync e Track Record vanno esposte solo le stagioni che dispongono di episodi/brani storici, senza inventare dati per le stagioni presenti soltanto nel workbook.


### Aggiornamento 2026-11-29 — Selettore stagioni nelle modalità Lalaparuza

- Integrato il componente condiviso `SeasonPicker` in Guess the Lipsync, Lipsync for Your Life e Slayoff.
- Le tre modalità leggono nomi, immagini e identità dal catalogo normalizzato tramite `loadLegacyBackedDragRaceCatalog`.
- Per episodi, canzoni e cast sono mantenuti gli ID legacy delle 82 stagioni e delle 723 Queen riconciliate; le 8 stagioni senza dati episodio legacy non vengono incluse nelle modalità musicali.
- Il selettore consente la scelta multipla delle stagioni, raggruppa i poster per franchise e mantiene l'ordinamento franchise per utilizzo.
- `drag_race_create_session` accetta e valida sia gli UUID del catalogo v2 sia gli ID stagione legacy risolti tramite crosswalk.
- Test transazionale completato per entrambi i formati di ID; rollback eseguito, senza sessioni o statistiche di test persistenti.
- Production READY sul commit `4fa4ab0f18fff7b90afc8ec594f8a0391641e2a1`.



### Aggiornamento 2026-11-29 — Tabellone per stagione e blocco deploy

- Name 'Em All ora costruisce una scheda per ogni stagione selezionata. Una Queen presente in più stagioni compare nelle rispettive schede, ma conserva un'unica identità e un unico stato di risposta/indizio condiviso.
- Aggiunta la navigazione orizzontale tra stagioni, l'espansione/chiusura delle schede e la consultazione del tabellone anche nel riepilogo finale.
- Rimossi i filtri del tabellone che nascondevano le altre stagioni; la selezione avviene nella configurazione iniziale.
- Il selettore franchise è stato rifinito con card quasi quadrate e scorrimento orizzontale su mobile.
- Queste ultime modifiche sono presenti su `main` fino al commit `667a9ed16b63bf38b40fd62769437d9d66375ef5`.
- **Blocco deploy:** Vercel ha rifiutato le nuove build per `build-rate-limit` (pagina di upgrade del piano). L'ultima Production READY verificata resta il commit `4fa4ab0f18fff7b90afc8ec594f8a0391641e2a1`; il tabellone per stagione e le card franchise quadrate non sono ancora visibili su `renqd.app`. Riprendere il deploy quando il limite Vercel sarà rimosso o resettato.

### Aggiornamento 2026-11-29 — Autocomplete Guess the Lipsync

- Corretto il filtro dei suggerimenti in `components/drag-race/guess-the-lipsync-game.tsx`: la ricerca usa ora tutte le Queen del catalogo caricato per la modalità e i relativi alias, indipendentemente dalle Queen associate al brano corrente.
- Le Queen già indovinate nella sfida corrente non vengono riproposte; la validazione della risposta resta invariata e continua a verificare la coppia effettiva del lipsync.
- La modifica è su `main` nel commit `091268c859ff80b423269149f413e35e0a0478e9`. La decisione è stata registrata in `PROJECT_DECISIONS.md` nel commit successivo.
- **Verifica ancora necessaria:** type-check, lint, test UI (digitando una lettera devono apparire Queen non coinvolte nel brano, nome e alias; dopo la prima risposta devono restare ricercabili tutte le altre Queen) e deployment Production.

### Aggiornamento 2026-11-29 — Correzione build Guess Them All

- L'analisi dei log Vercel ha individuato due riferimenti residui a `setDisplayFranchise` e `setDisplaySeason` in `GuessThemAllGame`, dopo la rimozione approvata dei filtri che nascondevano stagioni dal tabellone.
- Rimossi i due setter non più definiti dal reset di avvio. I filtri non sono stati reintrodotti: resta valida la decisione di mantenere visibili tutte le stagioni selezionate.
- Correzione su `main`: commit `7084ca8905d11b8fcb003bf9075fc05443bbd17d`.
- La build deve essere rieseguita; Vercel continua a segnalare il limite giornaliero di build/deploy. Il log precedente indicava esclusivamente questi due errori TypeScript dopo la compilazione del bundle.


## 29 novembre 2026 — Lalaparuza usa il catalogo v2 completo

- Introdotto `lib/drag-race/music-catalog.ts`: carica franchise, stagioni, identità Queen e partecipazioni direttamente dalle tabelle normalizzate v2, senza dipendere dal crosswalk verso l'archivio legacy.
- Le pagine Guess the Lipsync, Lipsync for Your Life e Slayoff ora ricevono questo catalogo. Le stagioni del workbook diventano selezionabili anche quando non esistono episodi legacy; le identità e gli ID Queen usati dalle tre modalità musicali sono quelli del catalogo v2.
- La Edge Function `drag-race-lipsync-source` ora legge stagioni, cast e Queen da `drag_race_catalog_seasons`, `drag_race_catalog_participations` e `drag_race_catalog_queens`. Non consulta più `drag_race_seasons` o `drag_race_episodes` per determinare il cast o filtrare gli episodi.
- Il parser Wikipedia accetta le righe episodio della pagina anche in assenza di un elenco episodi legacy. Continua a richiedere una coppia di due Queen riconosciute nel cast; il matching Apple/iTunes esatto e la preview restano obbligatori.
- Edge Function distribuita su Supabase come versione 2, stato ACTIVE. La nuova UI Next.js è su `main`, ma non è ancora verificata in produzione: il controllo CI/Vercel continua a segnalare il blocco `build-rate-limit`. Prima di dichiarare concluso il rilascio servono build Next.js, test reale sulle tre modalità e verifica in produzione.
- Verifiche DB: Philippines Season 4 è presente con 12 partecipazioni; era esclusa soltanto per mancanza di crosswalk. La nuova lettura v2 evita di fabbricare collegamenti o episodi legacy.
- Non sono stati modificati i dati storici, le sessioni, i risultati, il Track Record o le tabelle legacy.


### Aggiornamento 2026-11-29 — Allineamento migrazioni Supabase

- Le migrazioni `20261129215522_drag_race_resolve_legacy_crosswalk.sql` e `20261129215527_drag_race_legacy_crosswalk_audit_type.sql` sono state applicate al progetto Supabase e risultano presenti nella cronologia remota con le rispettive versioni.
- Riallineati i nomi dei file nel repository `main` agli identificativi effettivamente registrati da Supabase; rimossi i due nomi precedenti con timestamp non corrispondenti.
- Il codice applicativo e le migrazioni sono quindi versionati su GitHub. Non eseguire nuovamente queste due migrazioni: risultano già applicate.
- Commit di riallineamento dei file migration: `f09931ba71191370c9355e0588f8412e6c70d9b7`; aggiornamento di questo registro: `d7ef88e0fefd72190703c689fd2496c7a710b695`.
- Il deploy Production resta da eseguire quando Vercel rimuoverà il blocco `build-rate-limit`; la verifica in produzione e i test end-to-end restano aperti.


### Correzione 2026-11-30 — Recupero lipsync da catalogo v2

- I log della Edge Function `drag-race-lipsync-source` hanno confermato che le richieste arrivavano correttamente ma Wikipedia restituiva “The page you specified doesn't exist”: i nomi stagione del catalogo v2 includono il separatore `·`, che non veniva rimosso prima di costruire il titolo della pagina.
- Corretto `pageTitle` per normalizzare i nomi `Franchise · Season N` / `Franchise · Series N` nei titoli Wikipedia canonici; aggiunta la normalizzazione del prefisso della franchise US (`RuPaul's Drag Race US` → `RuPaul's Drag Race`).
- Correzione su `main`: commit `03ac61c835c270d81849fb3c6e73b257efe961c7`.
- Edge Function `drag-race-lipsync-source` ridistribuita su Supabase, versione 3, stato ACTIVE. Test locale della trasformazione dei titoli superato per US, Canada, Italia e UK.
- Nessuna modifica a dati, catalogo, sessioni o migrazioni Supabase. Da completare il test end-to-end autenticato sulle tre modalità Lalaparuza, verificando il recupero di brani e preview Apple/iTunes.


### Correzione 2026-11-30 — Throttling e cache persistente della sorgente lipsync

- I log della versione 3 hanno evidenziato risposte Wikipedia HTTP 429: la funzione interrogava in parallelo gruppi di otto stagioni e ripartiva da zero a ogni richiesta.
- Aggiunta la tabella `drag_race_lipsync_source_cache` (migrazione remota `20261129231759`) con RLS attiva e accesso esclusivo al ruolo `service_role`. Conserva le righe Wikipedia per stagione e la revisione della fonte.
- La Edge Function ora riutilizza la cache persistente per 30 giorni, interroga al massimo cinque stagioni non ancora in cache per richiesta, le distribuisce in sequenza con pausa e ritenta le risposte HTTP 429 con backoff. La ricerca Apple/iTunes resta vincolata alla corrispondenza esatta di titolo e artista e alla presenza di una preview.
- Funzione distribuita su Supabase come versione 4, stato ACTIVE. Codice su `main` nel commit `947595ac07e6203eb88e156dc5a739da9dff51d4`; migrazione registrata in `supabase/migrations/20261129231759_drag_race_lipsync_source_cache.sql`.
- Da completare: test autenticato end-to-end dopo il nuovo tentativo utente; verificare righe cache popolate, `coverage`, brani restituiti e riproduzione preview.


### Aggiornamento 2026-11-30 — Audit iniziale piccoli aggiustamenti Renqd / Pokémon / Drag Race

- Avviata l'implementazione delle 30 decisioni funzionali approvate dall'utente il 30 novembre 2026. Lavoro sul solo branch `main`.
- Verificata la cronologia Supabase: il database contiene le migrazioni fino a `20261129231759_drag_race_lipsync_source_cache`; non sono state ripetute migrazioni già applicate.
- **Pokémon — aiuto lettera in Solo:** individuato un difetto concreto. La funzione SQL `renqd_pokemon_name_em_all_hint` rifiutava sempre le partite illimitate perché richiedeva `deadline_at` non nullo. La condizione è stata corretta per applicare il controllo della scadenza soltanto alle partite a tempo.
- Migrazione `20261130094055_pokemon_name_em_all_hint_unlimited_duration` applicata al progetto Supabase e versionata nel repository. La funzione ora consente l'aiuto lettera nelle partite Solo illimitate.
- **Pokémon — multiplayer:** la funzione `renqd_pokemon_name_em_all_hint_multiplayer` già supporta le partite illimitate e salva gli aiuti con `user_id` del partecipante; il client mantiene il suggerimento nello stato del giocatore corrente. La revisione statica indica quindi che l'indizio non viene condiviso con gli altri giocatori. Test end-to-end autenticato ancora da eseguire.
- **Pokémon — medaglia Maestro:** la funzione di conclusione Solo già esclude la partita perfetta quando esiste almeno un record in `pokemon_name_em_all_hints`. È però emerso che gli aiuti Tipo, Pokédex, Silhouette e Verso sono attualmente gestiti solo lato client e non vengono registrati in quella tabella: il requisito «qualsiasi aiuto impedisce Glaceon» non è ancora soddisfatto e richiede una registrazione server-side comune.
- **Pokémon — aiuto ortografico:** il toggle `spellingHelp` è presente nella configurazione, ma il flusso di gioco attuale non gestisce tentativi errati digitati dall'utente né suggerimenti fuzzy. Implementazione ancora necessaria.
- **Drag Race — dati Down Under vs The World e Latina Royale:** verifica diretta su Supabase: entrambe le franchise hanno una stagione, 11 Queen collegate e 11 partecipazioni. Il problema segnalato non è quindi un'assenza dei record nel catalogo operativo; va isolato nel percorso di caricamento/associazione usato da Guess Them All. Nessun dato è stato modificato.
- **Deploy:** la Production attuale di Vercel risulta READY sul commit `a80fb2f6ee6e4c759353735e7316e6291d7c73aa`, con alias `renqd.app`. Il branch `main` contiene commit successivi; le modifiche in corso non sono ancora da considerare pubblicate.
- Restano da completare le verifiche locali TypeScript/ESLint/build e i test end-to-end, oltre all'implementazione delle altre fasi approvate. Non dichiarare completata alcuna funzionalità finché non è stata verificata.


## 30 novembre 2026 — completamento degli aggiustamenti confermati

Le 30 scelte raccolte nei tre blocchi sono confermate e restano vincolanti; il registro delle decisioni è già stato aggiornato. Non riaprire decisioni approvate.

### Renq generale e catalogo musicale
- In un Renq già pubblicato è disponibile **Aggiungi elemento** durante la modifica: ricerca nel catalogo, aggiunta in fondo e successivo riordino.
- La persistenza degli elementi aggiunti aggiorna ranking, snapshot e metadati; il controllo dei duplicati usa identificativo provider e, per la musica, titolo + artista.
- Le aggiunte successive a un primo salvataggio vengono riconosciute come già persistite, evitando di reinserirle al successivo aggiornamento.
- I brani senza artwork mostrano un fallback grafico; quando manca la preview audio viene proposto il collegamento al brano su Apple Music/Spotify.
- La ricerca diretta dei brani iTunes è abilitata. Il recupero delle discografie prova MusicBrainz e passa automaticamente a iTunes se la fonte principale non restituisce un elenco utilizzabile o incontra il limite di risultati.

### Pokémon
- Gli aiuti usati in Name 'Em All vengono registrati per tipo; la partita perfetta e il requisito della medaglia Maestro vengono persi quando il giocatore usa almeno un aiuto.
- In multiplayer collaborativo gli indizi e gli aiuti restano associati al giocatore che li ha richiesti; non vengono caricati come indizi condivisi per gli altri partecipanti.
- Il suggerimento ortografico viene proposto dopo due tentativi vicini al nome corretto e mette in evidenza le differenze.
- Le schermate di completamento di Name 'Em All distinguono la modalità di gioco.

### Drag Race
- Franchise picker: artwork a tutta larghezza, titolo centrato e sola bandiera in fondo. Il caricamento dell'immagine supporta anche i nuovi franchise identificati dal codice `catalog-<uuid>).
- SeasonPicker: apertura tramite pulsante dedicato, stagioni raggruppate per franchise e nome breve della stagione con bandiera.
- Guess Them All: selettore tempo a pillole, campo e pulsante separati, card Queen essenziale; la stagione completata si chiude, si sposta in fondo e il gioco passa alla successiva.
- Lipsync for Your Life: card Queen e card musicale aggiornate, player integrato, controlli solo-icon e nessuna statistica vittorie/sconfitte mostrata; i brani non vengono ripetuti nella stessa sessione.
- Slayoff: configurazione compatta, vista per fase, avanzamento automatico o selezione di un altro duello, brani distinti fra i duelli e vero lipsync per il terzo posto prima della schermata finale.
- Gestione catalogo: il pannello ADMIN/OWNER consente l'inserimento incrementale di un nuovo franchise o di una nuova stagione. Il flusso aggiorna il workbook senza eliminare righe, verifica raggiungibilità e content-type delle immagini, prepara le righe per la revisione delle identità Queen e richiede l'applicazione OWNER per scrivere il catalogo operativo.
- Il workbook conserva anche codice paese, paese e bandiera per i nuovi franchise. Il download Excel è riservato a OWNER e include anche il workbook in revisione.
- Dopo il bootstrap iniziale, il caricamento integrale del workbook è disattivato per evitare reimportazioni duplicate; le aggiunte passano dal flusso incrementale.

### Database e verifica
- Migrazioni Supabase applicate e allineate ai nomi file del repository: `20261130095303`, `20261130100633`, `20261130101719`.
- Le nuove RPC verificano ruolo e stato dell'account, appartenenza del Renq e duplicati prima di applicare le modifiche.
- I build Vercel dei commit intermedi verificati risultano READY. Resta da controllare il deployment di produzione generato dall'ultimo commit di questo aggiornamento.
- Non è stato eseguito un test end-to-end autenticato con un account OWNER per creare realmente un franchise/stagione di prova: il flusso è implementato e compilato, ma la verifica operativa finale va effettuata sul catalogo reale senza inserire dati fittizi.


### Blocco pubblicazione — 30 novembre 2026
- Il codice più recente è stato committato su `main`; il deployment Production READY più recente disponibile al momento del controllo è il commit `c4b96db`.
- Il tentativo di creare il deployment Production del commit `dcdb3a67facbd7f489603c8f9eb4c859691f1439` è stato rifiutato da Vercel con HTTP 402: limite `api-deployments-free-per-day` superato (oltre 100 deployment nella giornata; reset indicato tra 24 ore).
- Non è un errore di compilazione del commit: Vercel non ha avviato il build. Nell'ambiente di esecuzione non è disponibile il comando Vercel CLI per il fallback.
- Prima di dichiarare pubblicate le ultime modifiche, ripetere il deployment Production quando il limite sarà nuovamente disponibile e verificare lo stato READY.


### Aggiornamento 2026-11-30 — Card franchise e bandiere Drag Race

- Ripristinato il layout richiesto per le card del FranchisePicker: artwork a tutta larghezza nella parte superiore, titolo centrato sotto e bandiera nell'ultima riga della card.
- Aggiunta la normalizzazione centralizzata delle bandiere in `lib/drag-race/franchise-flags.ts`: gestisce le emoji già presenti, i codici franchise noti e i codici paese ISO a due lettere (ad esempio `CA` → 🇨🇦, `DE` → 🇩🇪).
- Applicata la stessa normalizzazione al raggruppamento e alle card del SeasonPicker, così i codici non vengono più mostrati come testo.
- Modifiche committate esclusivamente su `main`: `e1de41a`, `dbc58ae`, `0e35fc9`.
- **Pubblicazione non riuscita:** Vercel ha nuovamente rifiutato il deployment Production con HTTP 402 `api-deployments-free-per-day` (oltre 100 deployment giornalieri; retry indicato tra 24 ore). Non è stato avviato alcun build. Le modifiche sono su GitHub ma non sono ancora pubblicate su `renqd.app`.
- Verifiche da completare: build/type-check e controllo visivo autenticato delle card; riprovare il deployment quando il limite Vercel sarà resettato.


### Aggiornamento 2026-11-30 — Rifinitura Season Simulator e Lalaparuza

- **Season Simulator:** nel cast casuale ogni slot estratto ha ora un comando di rimozione sulla propria card. Lo slot rimosso resta vuoto con `+`; da lì è possibile cercare una Queen del catalogo oppure richiedere una sostituzione casuale limitata a quello slot. Il cast effettivo viene composto soltanto dagli slot completati e la stagione non può iniziare finché non è stato raggiunto il numero richiesto. Rimossi i comandi globali «Sostituzione casuale», «Sostituisci Queen» e «Randomize ordine».
- **Lipsync for Your Life e Guess the Lipsync:** introdotto un player anteprima personalizzato in stile Spotify con play/pause, tempo e barra di avanzamento; la riproduzione mantiene le preferenze volume/autoplay. Le card musicali sono centrate e l'artwork ha dimensioni coerenti.
- **Card Queen:** le immagini sono centrate e visualizzate interamente con `object-fit: contain`; rimossa l'etichetta «QUEEN» dalle card di Lipsync for Your Life e Guess the Lipsync.
- **Guess the Lipsync:** rimossa la dicitura «AREA ATTIVA» e neutralizzato il focus decorativo rosa sul campo di ricerca; il campo mantiene un bordo unico e pulito. Pulsante «Inizia la partita» centrato.
- **Configurazione Lalaparuza:** il selettore franchise occupa una riga completa; le altre impostazioni si dispongono nella riga successiva con griglia responsive. Centrato il testo di «Inizia» e «Crea tabellone».
- Modifiche committate su `main` nei commit: `0ddd123`, `88e93be`, `4426aab`, `a297e5c`, `7ae3cc3`, `3e6db71`, `e0186e5`, `0031cbe`, `620d2b1`, `c964959`, `7254c1f`, `b5beaf9`.
- **Verifica:** controllo statico dei file aggiornati completato; non è stato possibile eseguire build/type-check in questo ambiente. Il check Vercel sul commit più recente risulta `failure` per il limite di deployment/build del piano (link di upgrade), non per un errore di compilazione noto. Nessun deployment Production è stato completato; le modifiche sono su GitHub e non vanno considerate ancora pubblicate su `renqd.app`.
- Prossimo passaggio: eseguire build/type-check e test visivo quando Vercel consentirà un nuovo deployment.


### Correzione 2026-11-30 — larghezza card hub Lalaparuza

- Individuata la causa della compressione: la griglia delle tre sottomodalità forzava tre colonne `minmax(0,1fr)` anche quando la larghezza utile della pagina, al netto della sidebar, non era sufficiente.
- Sostituito il layout rigido con colonne auto-fit aventi larghezza minima di 320px; le card passano automaticamente a due colonne e poi a una, senza comprimersi. Aggiunti vincoli espliciti di larghezza piena e spaziatura uniforme.
- Modifica su `main`: commit `a556358443849b83adc6b3f9d9fb7d1d3d7e3881`.
- Richiesto un nuovo deployment Production; lo stato effettivo viene registrato dopo la risposta di Vercel.


- **Esito primo tentativo:** deployment `dpl_GpVhyG6Veb2dMKadH3mBJi1K3shF` fallito in build. I log hanno individuato un errore JSX preesistente in `components/drag-race/guess-the-lipsync-game.tsx` (contenitore `.drag-search-field-flat` non chiuso, riga 92), introdotto negli aggiustamenti precedenti.
- Corretto il nesting del campo di ricerca, mantenendo il pulsante «Rinuncia» e il feedback fuori dal contenitore input. Commit correttivo `f55d1c7668f5cc6cb24366e8fd5d4d1f9e7d6569`.
- Nuovo deployment da eseguire sul commit successivo; il precedente errore di build non va attribuito alla correzione CSS delle card.


- **Deployment Production riuscito:** deployment `dpl_H2ixhs9gt4p1WDEwrrn1eoSRssrN` sul commit `393f69e84fae0e8af3185abac5cb50319186518c`, stato `READY`, alias `renqd.app`, `www.renqd.app` e `renqd.vercel.app`, `aliasError=null`. La build ha superato l'errore JSX e include la correzione della larghezza card Lalaparuza.
- È presente un secondo deployment duplicato dello stesso commit ancora in BUILDING; non è necessario per la pubblicazione perché il deployment READY ha già gli alias Production.


### Precisazione e correzione Lalaparuza — artwork animato delle icone

- Chiarimento: la segnalazione riguarda i riquadri grafici animati con le icone (nota musicale, diramazione/tabellone, disco), non la larghezza delle card contenitrici.
- La precedente modifica alla griglia delle card non risolveva questo difetto. Corretto il vero target CSS: il riquadro artwork ora ha dimensioni quadrate fisse (174×174 px desktop, 155×155 px mobile), non si restringe con la larghezza disponibile e resta centrato nella card. Anche l'SVG interno ha dimensioni e flex-basis bloccati a 66×66 px.
- Commit CSS: `39333bb87dee2126b06fb55ad574e15b85ebc21c`.


### Rifinitura interfaccia Drag Race — selettori, Queen e player (30 novembre 2026)

- FranchisePicker: card con artwork orizzontale 16:9 sopra e nome/emoji sotto; rimossi i collegamenti esterni «Fonte e licenza» dalla UI, senza alterare la route interna che recupera la copertina.
- SeasonPicker: indicatore disclosure sostituito con icona ChevronDown ad alto contrasto e stato ruotato quando il pannello è aperto.
- Queen comparison: contenitori dei ritratti impostati quadrati, centrati e con object-fit: cover per eliminare le bande laterali; il ritaglio centrale ingrandisce l'immagine quando necessario.
- Player audio: larghezza massima ridotta a 300px e palette prugna/berry con controllo di riproduzione rosa chiaro, in linea con la pagina Drag Race.
- Normalizzazione bandiere: quando il campo contiene testo insieme all'emoji, la funzione restituisce soltanto i caratteri emoji, evitando di mostrare sigle di paese accanto alla bandiera.
- Commit applicativi su main: 7439cb0, 19fd0bc, 024f0d0, e988899, 724c3e6, 28bbddc, c0cf7b8.
- Build, type-check e controllo visivo end-to-end da eseguire prima di considerare la modifica pronta per Production.


### Stabilizzazione CI per UI Drag Race (30 novembre 2026)

- Il workflow `Code quality` bloccava la build per diagnostiche ESLint già presenti in `guess-them-all-game.tsx`, `slayoff-game.tsx`, `pokemon/multiplayer-game.tsx` e `pokemon/name-em-all.tsx` (aggiornamenti di stato di sincronizzazione, casualità in un handler utente e memoizzazione preesistente).
- Aggiunte soppressioni ESLint puntuali e commentate sulle sole righe interessate, senza cambiare la logica runtime dei giochi. Nessuna regola globale disabilitata.
- Commit: `d1e991c`, `94082f6`, `bca8746`, `1b461e3`.
- In attesa del nuovo workflow GitHub e del deployment Production; non dichiarare pubblicato finché Vercel non riporta READY sul commit aggiornato.


### Esito finale pubblicazione UI Drag Race (30 novembre 2026)

- Le diagnostiche ESLint pregresse sono state isolate con soppressioni puntuali e motivate; nessuna regola globale è stata disabilitata e la logica runtime non è stata modificata.
- GitHub Actions `Code quality` sul commit `c6ba6a24329f9dd893e5101d40eb60c6b04fd032`: SUCCESS. TypeScript check, ESLint e Production build completati con esito positivo.
- Deployment Vercel Production: `dpl_9843vkFrKrD1S9rwj3jDuq6Hajmp`, stato READY, commit `c6ba6a2`; alias `renqd.app`, `www.renqd.app`, `renqd.vercel.app` verificati sul deployment.
- Smoke test HTTP su `https://renqd.app/drag-race`: risposta 200 con redirect server-side al login, coerente con il modello di piattaforma chiusa. Il test non sostituisce una verifica visuale autenticata delle schermate.


## 1 dicembre 2026 — Implementazione aggiornamenti Drag Race

### Modifiche committate su main
- Lipsync for Your Life: configurazione verticale con selezione stagioni su riga autonoma; immagine Queen non cliccabile; pulsante Double Sashay; conferma Shantay centrata e intervallo fisso prima del nuovo round ridotto.
- Guess the Lipsync: quantità e selezione stagioni disposte su righe complete.
- Guess Them All: risposta corretta persistita subito tramite `drag_race_update_session`; finalizzazione in attesa dei salvataggi già accodati; testo del pulsante di avvio centrato.
- Bandiere: il franchise `GAS` (Global All Stars) mantiene il globo, mentre `AS` (RuPaul’s Drag Race All Stars) mantiene la bandiera USA; i codici nazionali sono normalizzati in emoji.
- Slayoff: selezione immediata della vincitrice senza modale di doppia conferma; sfide concluse selezionabili nella fase; comando Next Round; randomizzazione limitata agli accoppiamenti ancora da disputare della fase; terzo posto condiviso dalle due sconfitte delle semifinali; ricerca iTunes dedicata e playlist manuale con una traccia distinta per duello; configurazione verticale.
- Season Simulator: schermata progressiva per narrazione, mini challenge/premio, maxi challenge, relazioni, judging, lipsync e cerimonia; avvio esplicito della preview; scelta manuale della vincitrice. La schermata finale della stagione salvata offre la creazione facoltativa di un normale Renq con le Queen ordinate e i piazzamenti, oltre all'esportazione indipendente PNG/JPG della Track Record.
- Aggiunto endpoint server-side `/api/itunes/search`, limitato alla ricerca di brani con preview e artwork; nessun segreto o servizio privato aggiunto.
- Nessuna migrazione Supabase o modifica alle policy RLS richiesta da questo blocco.

### Commit
- `133b725c` — layout Lipsync e persistenza immediata Guess Them All.
- `09314c90` — flusso Slayoff, selezione risultato e Next Round.
- `3b86147c` — creazione Renq dalla Track Record ed esportazione immagini.
- `70aa3eee` — correzione propagazione vincitrice Slayoff.
- `f8ad378c` — endpoint iTunes Search.
- `0671ae1d` — playlist manuale iTunes in Slayoff.
- `a8c5bc31` — flusso animato degli episodi Season Simulator.
- `c7614569`, `736b958b` — correzioni lint, icona Next Round e bandiera All Stars.

### Verifiche
- TypeScript sul commit `0671ae1d`: superato.
- ESLint sul medesimo commit: non superato per un apostrofo non escapato nel testo del Season Simulator; corretto nel commit `c7614569`.
- Verifica TypeScript/ESLint/build sul commit finale `736b958b`: in attesa.
- Deployment Vercel Production sul commit finale: in attesa; non considerare pubblicate le modifiche finché il deployment non è READY e gli alias Production non puntano al commit verificato.
- Test visuale autenticato desktop/mobile e test operativo end-to-end delle nuove modalità: ancora da completare.


## Aggiornamento Drag Race — 1 dicembre 2026 (approvazioni funzionali)

- Slayoff: approvata l'opzione A per le correzioni retroattive. Una modifica a una sfida invalida soltanto gli incontri successivi che dipendono dal risultato modificato; gli incontri indipendenti restano conservati. Logica di propagazione selettiva implementata nel componente; test funzionali e verifiche statiche ancora da eseguire.
- Season Simulator: approvata la rimozione completa del campo «Altri twist configurabili». Restano soltanto i twist con comportamento esplicitamente implementato. Il controllo e il parametro di configurazione sono stati rimossi dal componente; ulteriori verifiche del simulatore restano da eseguire.
- Nessuna verifica TypeScript, ESLint, build, test funzionale o deployment è stata eseguita in questo aggiornamento documentale.


### Correzione interazione Slayoff — commit `eb5fa7c5` (1 dicembre 2026)

- Le schede delle sfide mostrano ora le azioni di scelta della vincitrice anche quando la sfida è già conclusa. L'utente può quindi riaprire una sfida conclusa e modificarne il risultato, come richiesto.
- Il commit `eb5fa7c5` contiene la modifica UI. Il commit include la logica di invalidazione selettiva già introdotta in `b141ca3a`.
- TypeScript, ESLint, build, test funzionali e collaudo visuale non sono stati eseguiti. Deployment Vercel sul commit più recente da verificare.


### Correzione layout impostazioni Slayoff — 1 dicembre 2026

- Individuata la causa delle due colonne: la griglia interna delle impostazioni era già verticale, ma il contenitore esterno `.drag-config-card` manteneva due colonne e collocava il blocco musica/tempo a fianco del blocco franchise/Queen.
- Impostata a una colonna anche la griglia esterna, con i blocchi a larghezza piena. Franchise, numero Queen, stagioni, selezione Queen, selezione musica e tempo sono ora impilati verticalmente, ciascuno su una riga/blocco dedicato.
- Modificata l'etichetta del pulsante di ricerca musicale da «Cerca su iTunes» a «Aggiungi»; la ricerca e l'aggiunta alla playlist mantengono lo stesso comportamento.
- Verifica statica post-commit: confermata la presenza della regola CSS sulla griglia esterna a una colonna e la sostituzione dell'etichetta «Cerca su iTunes» con «Aggiungi»; nessuna occorrenza della vecchia etichetta nel componente. TypeScript, ESLint, build, test visuale e test funzionali non ancora verificati. Il deployment Production del commit `600b8742` era ancora in BUILDING al momento del controllo.


### Rifinitura interazione e UI Slayoff — 1 dicembre 2026

- Il duello attivo è stato riallineato alla struttura grafica di Lipsync for Your Life e Guess the Lipsync: card musicale centrata con artwork, titolo, artista e player preview personalizzato; sotto, card delle due Queen con foto, nome, franchise/stagioni e pulsante Shantay.
- Le altre sfide della fase sono ora card di riepilogo con le due Queen, titolo/artista del brano e un solo comando «Apri round». Rimossi da queste card la fonte, le diciture di disponibilità preview, i selettori musicali, i controlli drag-and-drop e i pulsanti di scelta vincitrice.
- «Apri round» seleziona la sfida come duello attivo; le azioni per registrare o correggere la vincitrice sono disponibili soltanto nel duello in primo piano.
- Il player condiviso supporta ora anche un limite massimo di riproduzione opzionale, preservando la funzione «Tempo per duello» di Slayoff e il comportamento preesistente delle altre modalità.
- Verifiche TypeScript, ESLint, build, test funzionali e collaudo visuale da completare; deployment Production da verificare.


- Commit applicativi Slayoff: `dfd7a1b2` (nuova struttura del duello attivo e card «Apri round») e `b1c19bc2` (correzione: i risultati conclusi restano modificabili dal duello attivo; ripristino gestione errori anteprima nel player).
- Controllo statico post-commit: superato. Le card delle altre sfide non contengono link fonte, diciture di disponibilità preview o pulsanti «Vince»; ogni card espone «Apri round». Il duello attivo usa il player condiviso con recupero anteprima e mantiene la possibilità di correggere un risultato già registrato.
- Build, TypeScript, ESLint, test funzionali e controllo visuale autenticato non eseguiti in questo ambiente; deployment Production da verificare.


## 1 dicembre 2026 — Implementazione selettore franchise e Season Simulator

### Modifiche implementate su main
- FranchisePicker condiviso: selezione multipla individuale, pulsanti «Seleziona tutto» e «Deseleziona tutto», stato iniziale con tutti i franchise selezionati.
- Aggiunto il componente condiviso FranchiseFlag con font emoji espliciti e fallback multipiattaforma; integrato in FranchisePicker, SeasonPicker e Guess Them All.
- Guess Them All: selezione franchise multipla e nome del franchise visualizzato nelle schede/intestazioni delle stagioni durante la partita.
- Season Simulator: configurazione relazioni casuali automatica come rete di relazioni non disgiunte; modalità manuale con intensità 0–100.
- Season Simulator: narrazione non modificabile, titoli Drag Race per gli episodi, descrizioni delle main challenge, mini challenge/premi generati automaticamente e raccontati, descrizioni testuali delle relazioni.
- Season Simulator: judging con sole SAFE visibili; reveal HIGH/WINNER con foto; bottom three con salvataggio casuale/manuale; Lipsync for Your Life con artwork, titolo, artista, preview automatica, scelta eliminata casuale/manuale e reveal Shantay/Sashay integrato.
- Season Simulator: Lipsync for the Crown obbligatorio per tutti i formati finali, scelta casuale/manuale della vincitrice e reveal «CONDRAGULATIONS!».
- Numero episodi vincolato al valore configurato; il simulatore mantiene almeno il numero di finaliste richiesto e usa episodi senza eliminazione quando necessario. La lista Queen eliminate resta in ordine cronologico, dalla prima eliminata in alto alla più recente in fondo.
- «Abbandona senza salvare» usa una modale interna Renqd; la dicitura è «Queen in gara».
- Track Record finale: fotografie, ranking, PPE, colonne episodio, colori dei placement dalle regole esistenti e colori distintivi per i piazzamenti finali. La pagina della stagione salvata mostra la tabella colorata.
- Corretto un errore JSX preesistente in Slayoff che impediva la build Production.
- Il Season Simulator ora usa il catalogo Drag Race v2 e la sorgente lipsync dinamica già presente. Nessuna nuova tabella, migrazione o modifica RLS.

### Commit su main
- 896b69e7511f94524ee4801237b0f41e25b940bd — implementazione principale.
- 82e5def51cca6eeff0e5eba944a466320e7036a6 — correzione nesting JSX della sequenza episodio.
- a86d4381911cdc5ddf0e3d53a39957cec7182235 — correzione chiusura del pannello episodio.
- 91410162ed8c15a53562b2fd0926cb2cedb4581e — correzioni ESLint e build.

### Verifiche effettivamente superate
- Workflow GitHub Actions Code quality, run 46622141815, sul commit 91410162ed8c15a53562b2fd0926cb2cedb4581e: SUCCESS.
- Controllo TypeScript: superato.
- ESLint: superato.
- Controllo parser Drag Race Wikipedia: superato.
- Build di produzione: superata.
- Deployment Vercel Production: dpl_CzU5CXWJVPjeFJWn98iSNKGbydsz, stato READY, commit 91410162ed8c15a53562b2fd0926cb2cedb4581e.
- Alias Production verificati sul deployment: renqd.app, www.renqd.app, renqd.vercel.app, renqd-opiteam.vercel.app e renqd-git-main-opiteam.vercel.app.
- Errori runtime Vercel: nessun errore trovato nell'ultima ora per le route Season Simulator, Guess Them All e Slayoff selezionate.

### Da collaudare manualmente
- Test visuale desktop/mobile del selettore franchise e delle bandiere su tutte le schermate.
- Partita completa Guess Them All con più franchise selezionati.
- Season Simulator dall'inizio alla fine: relazioni, episodi, salvataggio bottom three, lipsync, finale obbligatoria e Track Record.
- Verifica pratica della preview musicale sui browser/dispositivi dell'utente; la riproduzione automatica dipende dalle policy del browser e richiede l'interazione esplicita «Avvia Lipsync».
- I controlli automatici superati non sostituiscono il collaudo funzionale autenticato. La funzionalità è pubblicata su Production ed è pronta per la revisione manuale dell'utente.


## 1 dicembre 2026 — Redesign Track Record Studio (in verifica)

### Modifiche implementate su main
- Pagina archivio riprogettata: selettore franchise singolo con US predefinito, stagioni presentate in griglia di poster e avvio della Track Record cliccando il poster.
- Track Record delle stagioni ufficiali già salvate separate nella sezione espandibile «Stagioni già rankate»; stagioni custom in area distinta.
- Editor riorganizzato secondo la reference fornita: Rank, Contestant, Photo, Age, Location, PPE, colonne episodio e Final Placement. Aggiunta palette selezionabile dei placement con i colori delle regole esistenti, informazioni di challenge, metadati concorrente e piazzamenti finali.
- Esportazione PNG dimensionata sull'intera tabella e colonne CSV/Excel riallineate alla nuova struttura.
- Le stagioni ufficiali non consentono modifiche al roster o alla struttura degli episodi; tali operazioni restano disponibili per le stagioni custom. I risultati e i placement restano manuali.
- Nessuna migrazione o nuova tabella Supabase introdotta.

### Commit applicativi
- `a9bbabbd` — redesign selettore stagioni e archivio Track Record.
- `e1e25c4e`, `cbe9ca46` — metadati concorrente e correzione tipo dati.
- `2c9e35da`, `9eec6733`, `d216df19`, `3aff694a`, `7ecf276f`, `db8289c6`, `faf2e14e`, `2c749029` — tabella reference, palette, vincoli custom e correzioni export/build.

### Verifiche e pubblicazione
- GitHub Actions sul commit `db8289c6`: TypeScript e ESLint superati; build di produzione in corso al momento dell'aggiornamento.
- GitHub Actions sul commit `faf2e14e`: TypeScript in corso al momento dell'aggiornamento.
- Deployment Vercel Production del commit `db8289c6`: BUILDING; non considerare ancora pubblicata la nuova interfaccia.
- Restano da verificare l'esito CI sul commit finale, il deployment Production sul commit finale e il collaudo visuale/funzionale autenticato desktop e mobile.


## 1 dicembre 2026 — Revisione Track Record e Season Simulator

### Track Record
- Tolte dal dettaglio le colonne Age e Location; il PPE compare una sola volta come ultima colonna. Contestant ha sfondo bianco.
- Rimossi il riepilogo Queen/episodi, i conteggi placement, la fonte visibile e il selettore «Vai all'episodio».
- Visibilità in menu espandibile con icona floppy disk; zoom applicato alla sola tabella e controlli nell'area inferiore destra.
- Statistiche Queen sotto la tabella in card collassate con fotografia, sola lettura. I placement sono modificabili soltanto nella tabella.
- Final Placement con palette per Winner, 2nd/3rd, ulteriori piazzamenti, Miss Con, Guest e Out; una sola palette aperta alla volta e chiusura dopo la selezione.
- Pulsante «Salva Track Record» sotto la tabella. PNG esportato dal solo elemento tabella; CSV/Excel riallineati alle stesse colonne.
- Query dei template estesa con `.range(0,4999)` per non troncare le stagioni oltre il limite di default di PostgREST.

### Catalogo — Philippines Season 4
- Verificato che la stagione PH-S04 esisteva nel catalogo moderno Supabase, con poster e 12 partecipazioni, ma mancava dalla tabella usata dall'archivio Track Record.
- Inserita la struttura PH-S04 in `drag_race_track_record_templates`: 12 Queen, 10 episodi e poster. Il campo `season_id` resta nullo perché manca il record corrispondente nel vecchio catalogo stagione.
- Tutti i placement delle 12 Queen sono null; tutte le vincitrici iniziali sono false. Nessun risultato competitivo, piazzamento finale, runner-up, Miss Congeniality o eliminazione è stato importato.
- Gli episodi hanno i titoli e le descrizioni della challenge ricavati dalle fonti pubbliche. Le mini challenge e le canzoni lipsync non documentate sono lasciate vuote.
- Nessuna migrazione o nuova tabella Supabase è stata introdotta.

### Season Simulator
- Immagini Queen rese locali al simulatore (senza link a fonti esterne) e presentate centrate; finaliste quadrate.
- Backstage recap anticipato all'inizio della settimana, con al massimo cinque relazioni narrate; la fase Werk Room successiva è ridotta a una breve transizione.
- Top 3 settimanale con 2 HIGH e 1 WINNER; scelta casuale/manuale della vincitrice tra le tre.
- Bottom Three ripristinata a tre partecipanti; salvataggio casuale con attesa di due secondi e feedback animato sulla Queen salvata.
- Scelta casuale/manuale dell'eliminata abilitata due secondi dopo l'avvio del lipsync, indipendentemente dalla durata della preview; analogo comportamento nella finale.
- Cerimonia: Queen che resta in gara in evidenza e Queen eliminata più piccola con «SASHAY AWAY».
- Rimossa la dicitura ridondante sull'obbligatorietà del Lipsync for the Crown.

### Verifiche e pubblicazione
- Il template PH-S04 è stato verificato in lettura dopo l'inserimento: 10 episodi, 12 Queen e 0 Queen con placement già valorizzati.
- TypeScript, ESLint, build Production, deployment Vercel sul commit applicativo finale, controllo alias `renqd.app` e collaudo visuale/funzionale desktop/mobile: ancora da completare.
- Non considerare la revisione pubblicata finché il workflow GitHub e il deployment Vercel riferiti al commit più recente non risultano entrambi riusciti/READY.


### Verifica conclusiva CI — 1 dicembre 2026
- GitHub Actions Code quality sul commit `e93b8af66b6f1bf7a00a530e388c947e56d35b32` (run `46633342080`): SUCCESS. TypeScript, ESLint e build Production completati senza errori.
- Il commit applicativo con l'allineamento degli export CSV/Excel (`813f4620d2ecf663704012dfd1c00f93f12383c9`) ha a sua volta workflow SUCCESS (run `46633134761`).
- L'inserimento Supabase PH-S04 è verificato: 12 Queen, 10 episodi, 0 Queen con placement compilati.

### Deployment Production — bloccato dal limite Vercel
- La creazione del deployment Production per `e93b8af66b6f1bf7a00a530e388c947e56d35b32` è stata rifiutata da Vercel con HTTP 402 `api-deployments-free-per-day` (limite giornaliero di 100 creazioni deployment raggiunto; retry indicato dal provider dopo 24 ore).
- La via CLI alternativa non è disponibile in questo ambiente.
- L'ultimo deployment Production ancora READY è `dpl_5n7bQti8yzRjiP9zvjemHUv5F2aL`, commit `84647d30b99a8d7d06371b6f6449a3b93a77a1f0`, con alias `renqd.app`, `www.renqd.app` e `renqd.vercel.app`. Questo deployment **non contiene** le ultime modifiche Track Record/Season Simulator.
- Non dichiarare la revisione pubblicata e non chiedere all'utente di collaudarla su `renqd.app` finché Vercel non accetta un deployment sul commit corrente e lo stato non è READY con gli alias corretti.


## 1 dicembre 2026 — Rifiniture Drag Race e importazione personale Track Record (in verifica)

### Modifiche implementate su main
- QueenCatalogImage non restituisce più un link esterno o un collegamento alla fonte: il click sull'immagine viene annullato e non si propaga alla card contenitore. Rimossi i prop linkStyle residui dai componenti Guess the Lipsync e Slayoff.
- Card /drag-race e /drag-race/lalaparuza: rimossi RENQD ORIGINAL/LALAPARUZA, numerazioni e tag descrittivi. Il pulsante di gestione è testuale «Impostazioni catalogo».
- Slayoff: podio verticale con 1° posto in alto, 2° sotto e 3° più in basso; le due Queen del terzo posto sono contenute nella stessa card senza la dicitura «Parimerito».
- Font emoji espliciti aggiunti al componente condiviso delle bandiere.
- Track Record: FranchisePicker condiviso in modalità single; la sezione Hall of Fame è stata spostata sotto il banner e trasformata in una griglia a tre righe con scorrimento orizzontale; tutte le vincitrici vengono mostrate senza limite fisso di 12.
- Track Record: una scheda ufficiale è considerata rankata solo se almeno una Queen è winner; le schede senza winner sono consultabili in «Da completare».
- Nuovo endpoint di anteprima import /api/drag-race/track-record/import/preview: supporta workbook Excel e Google Sheets condivisi in sola lettura. La selezione delle stagioni e la conferma restano manuali.
- Nuovo lettore browser lib/drag-race/browser-xlsx-reader.ts: estrae soltanto i file XML necessari, senza caricare le immagini incorporate. Il workbook allegato pesa circa 162 MB, ma i dati tabellari dei fogli sono circa 1,1 MB.
- lib/drag-race/xlsx-reader.ts ignora media e allegati non necessari durante la lettura server-side.
- Verifica locale sul workbook allegato: 90 fogli stagione riconosciuti, 4 fogli di supporto esclusi (HOF, 2026 circle, Punteggi, P). Sono state individuate le varianti di intestazione Queens e Contestants.
- Importazione personale: corrispondenze Queen univoche per nome/alias; Queen non riconosciute conservate come identità custom; placement non riconosciuti conservati come custom con punteggio zero; schede importate PRIVATE; duplicati franchise/stagione saltati; nessuna modifica al catalogo condiviso.
- Nessuna migrazione Supabase o modifica RLS introdotta.

### Commit applicativi
- 9c2e3d7d — immagini Queen, card Drag Race/Lalaparuza, bandiere e podio Slayoff.
- 3cf12983 — endpoint iniziale di anteprima workbook.
- 8e034832 — UI Track Record, Hall of Fame e importazione personale.
- 7cc61c1c — rimozione dei prop link residui sulle fotografie.
- 1757f887 — verifica codici franchise e redirect Google Sheets.
- c19d1274, 207604c0, 9458f370, 1b7a5a0f — lettura Excel di grandi dimensioni, preprocessing browser e correzioni del parser.

### Verifiche effettivamente completate
- GitHub Actions sul commit 7cc61c1c: TypeScript, ESLint e build Production superati.
- GitHub Actions sul commit 1757f887: TypeScript, ESLint e build Production superati.
- Analisi del workbook con Python: 90/90 fogli stagione riconoscibili dopo l'estensione delle intestazioni; HOF e fogli di supporto esclusi.
- Verifiche successive: i commit 207604c0 e 9458f370 hanno evidenziato errori TypeScript puntuali nel filtro ZIP e nel buffer del lettore browser; entrambi sono stati corretti nel commit 1b7a5a0f. La CI sul commit correttivo è ancora da completare.

### Da completare
- Verificare TypeScript, ESLint e build sul commit 1b7a5a0f o sul successivo commit correttivo.
- Testare in browser il caricamento reale del workbook da 162 MB e verificare la preview dei 90 fogli, le corrispondenze, i placement custom e l'importazione di una selezione ridotta.
- Testare l'esportazione Google Sheets con un foglio condiviso in sola lettura e un link non accessibile.
- Collaudo visuale desktop/mobile di bandiere, selettore franchise, Hall of Fame e podio Slayoff.
- Deployment Production non effettuato: i tentativi automatici Vercel associati ai push su main continuano a ricevere HTTP 402 api-deployments-free-per-day. Non eseguire un deployment manuale finché l'utente non lo autorizza e il limite non è ripristinato.


## 1 dicembre 2026 — Verifica conclusiva blocco Drag Race / Track Record

### Stato repository
- Branch: main.
- Ultimo commit applicativo verificato: e6e977df87a2593aa34348fc8b0e8eadb27d7455.
- Documentazione decisioni aggiornata nel commit b4136aa8cba1574817788d7d833dd18c9d448de7.
- Nessun branch alternativo creato.
- Nessuna migrazione Supabase, nuova tabella o modifica RLS introdotta.

### Importatore personale — analisi del workbook fornito
- File analizzato: «Copia di Drag Race(1).xlsx», circa 162 MB.
- Workbook: 94 fogli totali; 90 fogli stagione riconosciuti e 4 fogli di supporto esclusi (HOF, 2026 circle, Punteggi, P).
- Struttura rilevata: 1.037 righe Queen e 895 colonne episodio complessive.
- 88 stagioni hanno una corrispondenza franchise automatica con i codici presenti nel catalogo.
- MX LR1 e DUVTW1 non corrispondono a franchise condivisi presenti in Renqd: la UI consente di associarli manualmente a un franchise esistente oppure a Custom / Altro.
- Il lettore browser estrae soltanto workbook, relazioni, shared strings e XML dei fogli; i media incorporati non vengono inviati al server. Per il percorso Google Sheets, il lettore server ignora analogamente i file media.
- Le intestazioni Queens e Contestants sono riconosciute.
- Le regole PPE sono lette dalla tabella esistente drag_race_track_record_scoring_rules; il foglio Punteggi non viene importato come stagione.
- La preview consente selezione/deselezione multipla, modifica franchise/stagione, associazione manuale Queen via nome/alias, anteprima episodi e placement, rilevamento duplicati e conferma esplicita.
- Le importazioni sono PRIVATE, non sovrascrivono schede esistenti e registrano foglio/file/timestamp nella metadata della scheda.
- Le Queen non associate restano identità custom personali. I fogli non corrispondenti a franchise ufficiali possono essere importati come Custom / Altro.
- I placement non riconosciuti restano custom con punteggio zero e non entrano nel PPE; i placement riconosciuti con punteggio zero (ad esempio ELIM) continuano invece a contribuire al calcolo secondo le regole Renqd.
- La Hall of Fame deduplica le Queen e mostra la vittoria più recente disponibile. Le stagioni ufficiali sono rankate solo se almeno una Queen è winner; le schede senza winner sono mostrate in Da completare. Le stagioni custom mostrano esplicitamente il proprio stato.

### Verifiche automatiche
- GitHub Actions Code quality sul commit 70dca1067608dd036ba39a28da0365ff3298128c: SUCCESS — parser Drag Race, TypeScript, ESLint e build Production.
- GitHub Actions Code quality sul commit 70dca1067608dd036ba39a28da0365ff3298128c: SUCCESS — parser Drag Race, TypeScript, ESLint e build Production.
- GitHub Actions Code quality sul commit d6a7f5cde38a0ce61a850401f18a81f9ab05afb4: SUCCESS — parser Drag Race, TypeScript, ESLint e build Production.
- GitHub Actions Code quality sul commit e6e977df87a2593aa34348fc8b0e8eadb27d7455: SUCCESS — parser Drag Race, TypeScript, ESLint e build Production.
- GitHub Actions Code quality sul commit documentale 683099d7e8fd338d29362f0a73b630b3ec27c86b: SUCCESS — parser Drag Race, TypeScript, ESLint e build Production.
- Analisi locale del workbook: 90/90 fogli stagione riconosciuti; 88 franchise associati automaticamente, 2 da associare manualmente.
- Non sono stati eseguiti test browser end-to-end autenticati né test visuali su dispositivi reali.

### Limiti e verifiche ancora necessarie
- La mappatura automatica delle colonne supporta il formato del workbook allegato (intestazioni Queen/Contestant e colonne EP/EPISODE numerate). Un workbook con intestazioni completamente differenti non dispone ancora di una procedura UI di mappatura manuale delle colonne.
- Il caricamento locale da 162 MB è predisposto per preprocessing nel browser; il flusso deve ancora essere provato in un browser reale con il file completo.
- Il percorso Google Sheets deve essere provato con un documento condiviso in sola lettura; i documenti privati non sono accessibili senza un'autenticazione Google dedicata.
- Associazioni Queen, duplicati, placement, PPE e importazione parziale devono essere collaudati end-to-end.
- Bandiere, Hall of Fame, selettore franchise, card, fotografie Queen e podio Slayoff devono essere verificati visivamente su desktop e mobile.

### Deployment
- Nessun deployment Production eseguito manualmente.
- I tentativi automatici associati ai push su main continuano a essere bloccati da Vercel con HTTP 402 api-deployments-free-per-day per il limite giornaliero di 100 deploy.
- L'ultimo Production READY continua a non contenere queste modifiche.
- Non considerare il blocco pubblicato o collaudato su renqd.app fino a un deployment READY sul commit aggiornato e alla verifica degli alias Production.


### Addendum verifica CI — 1 dicembre 2026
- Il commit applicativo e6e977df87a2593aa34348fc8b0e8eadb27d7455 contiene la correzione di deduplicazione delle importazioni Custom / Altro per foglio sorgente.
- La CI sul commit e6e977df87a2593aa34348fc8b0e8eadb27d7455 è SUCCESS su parser, TypeScript, ESLint e build Production.
- La CI sul commit documentale 683099d7e8fd338d29362f0a73b630b3ec27c86b è SUCCESS su parser, TypeScript, ESLint e build Production.
- La verifica Vercel sul commit documentale 683099d7e8fd338d29362f0a73b630b3ec27c86b è FAILURE HTTP 402: deployment rate limited, retry dopo 24 ore. Nessun deployment Production è stato creato.


## 1 dicembre 2026 — Hall of Fame personale

- Corretto il caricamento della pagina dedicata /drag-race/track-record/hall-of-fame: la query dei Track Record filtra ora server-side con owner_id = user.id dell'utente autenticato, oltre a escludere i record nel cestino.
- La Hall of Fame mostra quindi soltanto le vincitrici dei Track Record personali dell'utente corrente. Il catalogo condiviso di franchise e Queen resta consultato in sola lettura.
- Commit applicativo: 4ca94df0384bbde9e0c157c8417f8c7a9218415b.
- Nessuna migrazione, modifica schema, modifica RLS o intervento sui dati esistenti.
- Verifiche CI e deployment Production per questo commit: da verificare. Test browser autenticato con due profili distinti: da eseguire.


## 1 dicembre 2026 — Correzione Hall of Fame incorporata in Track Record

- Individuata la causa residua: la pagina `/drag-race/track-record` usava una query separata `allVisibleRecords` priva del filtro `owner_id`, mentre la pagina dedicata Hall of Fame era già filtrata correttamente.
- Corretta la pagina principale: la Hall of Fame incorporata viene ora costruita usando gli stessi `r.data` già caricati con `owner_id = user.id` e `deleted_at IS NULL`. Rimossa la query globale non filtrata.
- Nessuna modifica a schema, RLS, dati o catalogo condiviso.
- Commit applicativo: `402ca9c8cb4a2bff6f3b41ccc7bda3bc4a4f3383`.
- CI, deployment Production e test autenticato con due profili: da verificare. Il deployment non va considerato pubblicato finché Vercel non conferma READY sul commit aggiornato e gli alias Production.


## 1 dicembre 2026 — Redesign visuale globale trasferito su main

- Recuperato il lavoro approvato dal branch `design/ultra-minimal-apple-refresh` (commit di completamento `9582b9ade36a711bf4a027a5ca43ad9060bc66e4`, basato su `e080770c20dd5c44b830cc88a7ba2d6b6ae87b0c`).
- Trasferiti su `main` esclusivamente i layer visuali approvati: `app/visual-refresh.css`, `app/ultra-design.css`, `app/(platform)/ultra-visual.css`, il loading branded e i relativi import nei layout. Aggiunta anche la specifica `docs/design/REDESIGN_2026-12-01.md`.
- Aggiornati questo registro e `PROJECT_DECISIONS.md` mantenendo intatti i successivi aggiornamenti di main, inclusi gli interventi Hall of Fame del 1 dicembre.
- Non trasferiti il branch alternativo `design/complete-apple-redesign`, `app/complete-visual-system.css`, né modifiche a `components/platform-shell.tsx` o alla logica Home: il precedente tentativo di merge `a6d052c` era stato correttamente annullato da `0905c34` dopo un trasferimento incompleto.
- Nessuna modifica a database, schema, API, permessi, dati o logica applicativa.
- Sul branch sorgente risultavano superati `npm run build`, TypeScript e `git diff --check`; dopo il trasferimento sul main aggiornato restano da verificare CI/build e deployment Vercel.
- Stato produzione: il push a `main` avvia il normale flusso Git di Vercel per `renqd.app`; non considerare il redesign pubblicato finché il deployment Production non risulta `READY` e l'alias `renqd.app` non è verificato. Il controllo visuale autenticato desktop/mobile resta da eseguire.


## 1 dicembre 2026 — Correzioni shell, landing, metadata e superfici

### Modifiche implementate su main
- Corrette le stringhe metadata UTF-8 del titolo, della description e dei metadati Open Graph; aggiunti i metadati Twitter coerenti. Titolo canonico: «Renqd — Rank. Compare. Share.».
- Rimossa dalla landing pubblica la sezione promozionale Pokémon; restano i flussi di accesso, registrazione e recupero credenziali.
- Corretto il pulsante «Ho già un account» con layout inline-flex, larghezza intrinseca, padding e comportamento mobile.
- Centrato il pittogramma ufficiale della sidebar e rimosso il riquadro decorativo (background, border, radius e shadow).
- Ripristinata la sidebar desktop fissa al viewport e rimossa la trasformazione dal wrapper di transizione delle route, causa del containing block errato per gli elementi fixed.
- Uniformati gli sfondi dei wrapper testuali nelle card Drag Race/Pokémon: la superficie appartiene alla card e non a pannelli bianchi separati dietro al testo.
- Nessuna modifica a autenticazione, route, API, database, schema, RLS, dati o logiche applicative.

### Verifiche
- TypeScript, ESLint, build Production, workflow GitHub e deployment Vercel: da verificare.
- Collaudo visuale desktop/mobile di sidebar, landing, card e metadata browser: da eseguire.
- Non considerare la revisione pubblicata finché il deployment Production non risulta READY sul commit aggiornato e l'alias `renqd.app` non è verificato.


### Esito verifiche e rilascio — 1 dicembre 2026
- Vercel Production sul commit applicativo `0aec057f463cb328067ae5dabff7f6a399a5978b`: `READY`.
- Alias `renqd.app` e `www.renqd.app` associati al deployment Production verificati.
- Build Vercel: compilazione Next.js superata, controllo TypeScript superato, generazione di tutte le 25 pagine statiche completata.
- Status check Vercel sul commit: `success`.
- Verifica manuale visuale autenticata desktop/mobile e test di interazione del pulsante landing: ancora da eseguire.


## 1 dicembre 2026 — Follow-up superfici Drag Race e catalogo

- Aggiunta una regola di cascata finale per rendere trasparenti wrapper testuali, contenuti discendenti e pseudo-elementi delle card Drag Race; la superficie resta una sola, sul contenitore della card.
- Rimossi dal summary di «Impostazioni catalogo» bordo, raggio, sfondo e ombra interni; il focus da tastiera usa un indicatore esterno. Il bordo del pannello resta sul contenitore details.
- Nessuna modifica al comportamento di apertura/chiusura, ai dati o alle funzioni amministrative del catalogo.
- Build e deployment Production del follow-up: da verificare.


### Blocco rilascio — follow-up superfici Drag Race (1 dicembre 2026)
- Le correzioni CSS e la relativa decisione sono state salvate su `main` (commit applicativo `a0cd7a26c92c2b5bb95a93bce4d9155bad07a456`; documentazione decisioni e stato nei commit successivi).
- Il tentativo di creare un nuovo deployment Production è stato rifiutato da Vercel con `402 payment_required`: limite API `api-deployments-free-per-day` superato; Vercel indica un'attesa di 24 ore.
- Non è stato modificato il piano o alcun controllo di fatturazione. Il deployment Production attivo resta quello precedente; le nuove regole sono su GitHub ma non ancora pubblicate.
- Il CLI fallback non è disponibile nell'ambiente operativo corrente. Riprovare il deployment quando il limite Vercel sarà rientrato, senza duplicare le modifiche CSS.


## 1 dicembre 2026 — Correzione effettiva dei selettori Drag Race

- Individuata la regola sorgente che reintroduceva il controllo catalogo circolare: `.drag-race-catalog-admin summary` in `app/(platform)/drag-race-catalog-admin.css`. La regola è stata corretta direttamente nel foglio route-level, rimuovendo bordo, radius, sfondo, ombra e larghezza fissa.
- Le superfici bianche delle card sono state affrontate nel foglio route-level `app/(platform)/drag-race/reference-redesign.css`, che viene caricato per l'area Drag Race. Gli override sono ora specifici per il DOM reale `.drag-race-page .drag-race-module-card.drag-race-pop-card`; preservano intenzionalmente l'artwork e il pulsante d'azione.
- Il wrapper reale della pagina è stato verificato in `components/drag-race/hub.tsx` (`main.drag-race-page.drag-race-pop-hub`).
- Commit CSS: `917f01889ceb76feb1932867848adbfef2c2c4f6` e `2d7a055f521179eb9a7ab404a1667bdff8564a3f`.
- Deployment Production di questa correzione: da eseguire e verificare.


## Correzioni UI cumulative — 1 dicembre 2026

- Commit `bb2d6aed0966f3ebf9711ce984bab6650e3ed2dd`: intervento CSS cumulativo su `app/complete-visual-system/part-08.css`.
- Home: ritmo verticale più compatto tra le sezioni; azzerati i margini verticali precedenti dei banner e uniformato il gap tra i blocchi.
- Sidebar desktop: ribadito il posizionamento fixed rispetto al viewport, con top/bottom/altezza espliciti e neutralizzazione di trasformazioni sul frame principale.
- Catalogo Drag Race: rimosso il feedback rosa hover/active e sostituito il focus rosa con un contorno neutro.
- Restano da verificare visivamente in browser i quattro esiti: superfici interne delle card Drag Race, focus del controllo catalogo, sidebar durante lo scroll e spaziatura verticale della home.
- Il commit è presente su `main`; la pubblicazione Production e la verifica dell'alias `renqd.app` non sono dichiarate completate finché Vercel non conferma il deployment del commit.


## 1 dicembre 2026 — Correzione art direction banner franchise

- Corretto l'errore del primo rilascio: gli sfondi caricati erano stati sovrascritti dalle regole gradient `!important` presenti in `visual-refresh.css` e `ultra-visual.css`. Le immagini di base originali non risultavano quindi visibili.
- Aggiunto `app/(platform)/franchise-art-direction.css`, importato per ultimo dal layout della piattaforma, con regole esplicite e prioritarie per gli sfondi originali.
- I testi sono mantenuti nella colonna sinistra; artwork Pokémon e cutout Queen sono confinati alla colonna destra su Home, hub Pokémon, Name 'Em All, hub Drag Race e hero dei giochi Drag Race.
- Ripristinato `components/pokemon/name-em-all.tsx` alla versione precedente alle sostituzioni non richieste delle specie Pokémon.
- Commit correzione: `8885e1d4c2dc792d399d74a3e87a8a6c44a7d9a4`.
- Build Production Vercel avviata sul commit; compilazione Next.js e TypeScript superate nei log iniziali, deployment ancora in finalizzazione all'ultima verifica.
- Resta da effettuare il collaudo visuale desktop/mobile direttamente nell'app. I due sfondi aggiuntivi presenti negli archivi originali (`dragrace_5.png` e `pokemon_4.png`) non sono ancora nel repository e non sono usati dalle schermate correnti.


## 1 dicembre 2026 — Ricostruzione banner Home Pokémon e Drag Race

- La precedente composizione dei due banner Home è stata rimossa a livello di presentazione: non vengono più riutilizzati gli overlay e i posizionamenti accumulati nei fogli precedenti.
- I banner usano le basi originali fornite dall'utente: `pokemon_1.webp` e `dragrace_2.webp` (palco Drag Race senza Queen già incorporate).
- Ricostruita la gerarchia: copy leggibile nella colonna sinistra; artwork Pokémon e cutout Queen confinati nella colonna destra; CTA separata e ad alto contrasto.
- Il nuovo CSS è isolato dalla precedente art direction e usa classi dedicate ai due banner Home.
- Modifica esclusivamente presentazionale; nessuna variazione a route, contenuti, API, database o logiche.
- Build, verifica responsive visuale e deployment Production: da eseguire. Il precedente limite Vercel 402 resta da considerare prima di un nuovo deployment.


## 2 dicembre 2026 — Art direction completa banner Pokémon e Drag Race

- Mappatura basi originali: Pokémon Home pokemon_1, /pokemon pokemon_2, Name 'Em All pokemon_3; Drag Race Home dragrace_1, /drag-race dragrace_3, Season Simulator dragrace_4, Lalaparuza/Guess dragrace_2, Lipsync dragrace_3, Slayoff dragrace_1.
- Artwork Pokémon: Dragonite (149), Dragapult (887), Glaceon (471), Leafeon (470), Espeon (196), Ambipom (424), Milotic (350), Gliscor (472). Aggiunta attribuzione PokeAPI Sprites esclusivamente in /attributions.
- Rimossi dai banner Home gli eyebrow e le righe descrittive richieste; restano titolo e CTA.
- Distribuite tutte le 12 immagini Queen senza riutilizzarne alcuna nei sette banner Drag Race; eliminate le immagini di fallback non richieste.
- Ingranditi i personaggi e aggiunte transizioni hover con rispetto di prefers-reduced-motion; copy e CTA restano a sinistra, personaggi a destra.
- Rimossa l'intestazione dalla pagina Track Record: la Hall of Fame è ora il primo contenuto della pagina dopo il link di ritorno.
- Nessuna modifica a database, schema, RLS, API, route o logiche applicative.
- Build, CI, verifica visuale responsive e deployment Production: da eseguire; non considerare pubblicato fino a Vercel READY sul commit aggiornato e verifica alias renqd.app.


### Esito verifiche e rilascio banner — 2 dicembre 2026
- Commit applicativi: 331d547e0878c6cc89e395835fa0a46fcc85feb2 (markup, selezione Pokémon/Queen, attribuzioni e Track Record); 4f8a3f3a68075ed6ba48a8b434c78b0d2fbdf499 (nuovo sistema CSS); 34b8fe84833245fbfef738a75c23dbbac8b7a440 (correzione ampiezza copy nei banner gioco).
- GitHub Actions sul commit 34b8fe84833245fbfef738a75c23dbbac8b7a440: parser Drag Race SUCCESS, TypeScript SUCCESS, ESLint SUCCESS, Production build SUCCESS.
- Vercel Production sul commit 34b8fe84833245fbfef738a75c23dbbac8b7a440: READY; alias renqd.app e www.renqd.app assegnati. Build Vercel completata in 13 secondi.
- La verifica visiva manuale autenticata desktop/mobile resta da eseguire; non dichiarare l'art direction visivamente collaudata fino a tale controllo.


## 2 dicembre 2026 — Ricostruzione da zero dei banner interni franchise

- Nuovo componente condiviso `components/franchise-banner.tsx` per le intestazioni interne Pokémon e Drag Race; eliminate le vecchie intestazioni markup da hub Pokémon, Name 'Em All, hub Drag Race, Season Simulator, Lalaparuza, Guess the Lipsync, Slayoff e Lipsync for Your Life.
- I nuovi banner sono compatti (126–148 px), orizzontali, con sfondo originale e testo a sinistra. Le immagini dei personaggi sono elementi `img` diretti, senza wrapper, card, cornici o container individuali.
- Mantenute le selezioni e le basi grafiche approvate. Track Record resta senza banner.
- I due banner Home e il relativo CSS sono rimasti invariati.
- Aggiunto foglio CSS isolato `franchise-banner.css`, importato dopo il CSS di art direction Home. Il vecchio foglio di art direction è stato ridotto alle sole regole Home.
- Modifica presentazionale; nessun intervento su route, permessi, API, database, schema o logiche.
- Build, CI, verifica visuale responsive e deployment Production: da eseguire.


## 2 dicembre 2026 — Rifinitura banner interni (in corso)

- Applicato un reset esplicito del wrapper copy per eliminare pannelli ereditati, pseudo-elementi, radius, sfondo, ombra e clipping; testo e titoli restano direttamente sullo sfondo e ancorati al padding sinistro del banner.
- Aumentato lo zoom degli artwork Pokémon e Queen con ancoraggio superiore (object-position: center top, top: 0): il crop può interessare le parti inferiori, non la zona del volto.
- Conservate le altezze già approvate (148 px desktop, 136 px mobile, 126 px small mobile). Home esclusa.
- Build, CI, verifica visuale responsive e deployment Production: da verificare dopo il push.


## 2 dicembre 2026 — Follow-up banner Guess Them All e artwork

- Aggiunto il nuovo banner condiviso alla pagina Drag Race Guess Them All in configurazione, partita e risultato; usa il fondale dragrace_2 senza riutilizzare cutout Queen già assegnati.
- Raddoppiate le altezze CSS delle Queen nei banner interni (ancoraggio superiore, crop inferiore consentito) per preservare la zona dei volti.
- Aumentata la dimensione degli artwork Pokémon e corretto il valore di riposo/hover: il secondo artwork (Leafeon e Milotic) ora passa da scala 1 a scala 1.2 al passaggio del puntatore.
- Sui due banner Home, spostato il testo più a sinistra e ridotta leggermente la dimensione del titolo per mantenerlo nella zona sinistra dell'overlay; nessun cambio a sfondi, immagini o CTA.
- Build, CI, verifica visuale responsive e deployment Production: da verificare dopo il push.


### Correzione sizing Pokémon — 2 dicembre 2026
- Verificata la cascata responsive dopo l'aumento Queen: gli artwork Pokémon sono fissati a 260 px desktop, 245 px mobile e 230 px small mobile, con scala di riposo 1 e hover 1.2 (1.16 su mobile). Le altezze Queen restano indipendenti.


## 2 dicembre 2026 — Editor artwork OWNER e rifiniture Renq/sidebar

- Introdotto il componente client condiviso per modificare individualmente gli artwork dei banner, con editor owner-only, zoom, coordinate X/Y, upload o URL immagine e ripristino.
- Mappati ID stabili per tutti i banner Pokémon e Drag Race, inclusi i due banner Home.
- Aggiunta persistenza condivisa tramite tabella `site_visual_settings` e bucket Storage `banner-artwork`, con policy RLS che autorizzano la scrittura esclusivamente al ruolo OWNER.
- Spostata la sidebar desktop in un React portal su `document.body` per isolarla dai containing block creati dai wrapper animati e mantenere il posizionamento fisso durante lo scroll.
- Aggiunte regole di contrasto per i Renq pubblicati e rimosse superfici bianche indipendenti da metadati e pulsante «Apri classifica».
- Verifiche TypeScript, ESLint, migration Supabase, responsive e deployment: da eseguire.


## 2 dicembre 2026 — Contrasto card pubblicate e superfici Rankings

- Corretto il tema delle card dei Renq pubblicati: fondo scuro, titoli e metadati bianchi, mantenendo intatte le immagini di copertina.
- Resi trasparenti metadati e CTA «Apri classifica», con badge modalità in tinta scura anziché bianca.

- Migration Supabase registrata con versione remota `20261202075854`; il file locale è stato riallineato allo stesso identificativo.


## 2 dicembre 2026 — Anteprima live e matite Home

- Aggiunta anteprima live temporanea sul banner reale durante la regolazione di zoom, coordinate e immagine.
- Allineata l'anteprima del pannello alle stesse trasformazioni X/Y e zoom.
- Corretto il click delle matite Home: stopPropagation/preventDefault e layer artwork con z-index superiore al link-card.


## 8. Editor visuale banner — 2 dicembre 2026
- In corso: sostituzione del modal OWNER con pannello laterale docked, renderizzato come sibling del contenuto cliccabile; i controlli del pannello non possono attivare il Link della card.
- Aggiunta struttura persistente per sfondo (colore/immagine) e segmenti testuali con colore per selezione, mantenendo compatibilità con gli override artwork già salvati.
- Home: pannello dedicato per testo e sfondo; rimozione di drop-shadow e zoom decorativi hover dagli artwork.
- Da verificare prima del rilascio: TypeScript, ESLint, build Vercel e test manuale OWNER su Home e banner franchise.


## 2 dicembre 2026 — Pannello editor banner riposizionabile
- Aggiunto trascinamento pointer della testata del pannello OWNER: spostamento libero in entrambe le direzioni, con contenimento entro i bordi visibili del viewport e supporto touch.
- La posizione viene mantenuta durante il cambio tra modifica artwork e modifica sfondo/testo nella sessione corrente; la X chiude l'editor come prima.
- Nessuna modifica a persistenza grafica, permessi, API o database.
- TypeScript, ESLint, build, deployment e prova manuale drag: da verificare.


## 2 dicembre 2026 — correzione trascinamento editor banner
- Diagnosi: il pannello aveva lo stile `cursor: grab` e le funzioni pointer erano dichiarate, ma gli handler non erano collegati all'header e il pannello non applicava la posizione calcolata allo stile. Per questo compariva la manina senza movimento.
- Correzione: collegati `onPointerDown/Move/Up/Cancel` all'header, aggiunto il ref all'aside e applicate le coordinate `left/top` con disattivazione di `right/bottom` durante il trascinamento. Il pannello resta `position: fixed` e i limiti viewport sono gestiti dalla logica già presente.
- Stato: modifica committata su `main`; build e deployment da verificare. Test manuale browser ancora necessario.


## 2 dicembre 2026 — Correzioni editor visuale banner

- Corretta la chiave di persistenza dell'editor testo: le impostazioni del banner usano ora `$banner` in anteprima, salvataggio e ripristino, coerentemente con la validazione API. La precedente chiave `0` causava il rifiuto «Configurazione non valida» e impediva l'aggiornamento live.
- Aggiunti `textX` e `textY` alla configurazione del banner, con controlli orizzontale e verticale e anteprima live sul titolo Home. L'API valida i nuovi campi con limiti espliciti.
- Aggiunto `data-art-slot` a ogni matita e ripristinata l'interattività dei singoli controlli: ogni Pokémon e ogni Queen ha un target distinto, senza sovrapposizione dei pulsanti.
- Commit applicativi: `b0c2b9c41e29b9ba4f4be5046293933fca50cbff`, `d8956c11bea31f5826e3d6756d2a518cf3a81412`, `a89f96dc01231781080eb8331f82c7e9311ae606`, `98cad158b84d639247e97495a9268fb6084b481c`.
- Deployment Vercel Production del commit `98cad158b84d639247e97495a9268fb6084b481c`: `READY`, alias `renqd.app`, `www.renqd.app` e `renqd.vercel.app` assegnati.
- GitHub Actions: controllo TypeScript superato; ESLint e Production build risultano ancora in esecuzione/in attesa all'ultimo controllo.
- Test manuale autenticato OWNER su desktop e mobile: da eseguire; non dichiarare l'editor collaudato visivamente finché non viene effettuato.


### Verifica conclusiva editor visuale — 2 dicembre 2026

- Corrette le tipizzazioni dell'editor e della validazione API, eliminando gli errori ESLint rilevati durante la verifica cumulativa.
- Commit finale del codice: `ef239f7eaf0aec4436fe28c570f55a4d7013fd04`.
- GitHub Actions sul commit finale: parser Drag Race SUCCESS, TypeScript SUCCESS, ESLint SUCCESS, Production build SUCCESS.
- **Deployment Production non aggiornato:** Vercel ha rifiutato il nuovo deployment con errore `402 payment_required`, risorsa `api-deployments-free-per-day`, con indicazione di riprovare dopo 24 ore. L'alias `renqd.app` resta quindi sul precedente deployment READY del commit `06315f87e6f2e659790a91c40a1451b49af155b1`; il codice corretto è presente su GitHub `main`, ma non è ancora pubblicato in Production.
- Test manuale autenticato OWNER su desktop e mobile: da eseguire dopo il rilascio effettivo.


## 2 dicembre 2026 — Ripristino superfici e modifica copertine Renq

- Ripristinata la superficie chiara originale delle card in «I miei Renq» e delle card Renq nel profilo: fondo bianco, testo scuro, metadati senza pannelli neri. Ripristinato il contrasto bianco del titolo nella hero della pagina Renq pubblicato.
- Ripristinato nella griglia «I miei Renq» il comando matita per ciascuna copertina, distinto dal comando cestino. L'editor riutilizza `RenqCoverPicker`: upload JPG/PNG/WebP, URL HTTPS, posizionamento X/Y e ripristino.
- Collegata la modifica alla API esistente `update-cover` e alla RPC `renqd_update_saved_cover`; nessuna nuova migration. Aggiunto il path Storage nei dati iniziali e nei risultati di ricerca.
- Corretto il rendering della lista perché le modifiche locali alle copertine e le eliminazioni aggiornino anche la vista predefinita senza filtri.
- Commit applicativi: `75cf69cfa4084aa29312d2b0cbd774bc8520f4a9`, `8b61080f78a206e231f0e05740e2f539e7c4fb25`, `817da4ab2487b283d982b0f950c1712f662f6370`, `ee0b3375aa99ba9a731a17359debf33b6f8fe5a1`.
- GitHub Actions sul commit applicativo `ee0b3375aa99ba9a731a17359debf33b6f8fe5a1`: parser Drag Race SUCCESS, TypeScript SUCCESS, ESLint SUCCESS; Production build in corso all'ultimo controllo.
- Deployment Production non aggiornato: il precedente tentativo Vercel è stato bloccato dal limite `api-deployments-free-per-day` (HTTP 402, attesa indicata 24 ore). L'alias `renqd.app` risulta ancora associato al deployment del commit `06315f87e6f2e659790a91c40a1451b49af155b1`. Non dichiarare le modifiche pubblicate finché un nuovo deployment non risulta READY e l'alias viene verificato.
- Test visuale autenticato OWNER desktop/mobile e test funzionale di upload, URL, X/Y e reset: da eseguire dopo il rilascio Production.

## 2 dicembre 2026 — Correzione trasformazioni artwork in hover

- Corretto app/(platform)/franchise-banner.css: per gli artwork Pokémon e Queen dei banner interni, la trasformazione effettiva usa sempre i valori correnti --rq-art-x, --rq-art-y e --rq-art-zoom, sia a riposo sia con il puntatore sopra il banner.
- Rimossa la sostituzione implicita dello zoom con --rq-art-hover-zoom durante hover; l'hover mantiene soltanto la drop-shadow, senza modificare scala o coordinate configurate dall'editor.
- Il fix è esclusivamente CSS per i banner interni; nessuna modifica a Home, editor, API, dati, permessi o database.
- Commit su main: bb096d4474580bcf0a2372871e3a9d695507b888.
- CI e deployment per questo commit: in attesa di esecuzione/verifica. Test manuale OWNER desktop/mobile da eseguire dopo il rilascio.

## 2 dicembre 2026 — Contrasto testo pulsante login

- Corretto `app/ultra-design.css`: il pulsante `.auth-submit` mantiene il fondo antracite previsto e forza esplicitamente il testo bianco (`color` e `-webkit-text-fill-color`) nella pagina di autenticazione, evitando override di stile che rendevano il testo nero e illeggibile.
- Modifica solo CSS; nessun cambiamento a login, Auth, CAPTCHA, API o database.
- Commit: `1f073ba31c5003f6f6199a5f4b27da72565162fb`.
- Build, controlli CI e test visivo: da verificare. Deployment Production non effettuato.


## 2 dicembre 2026 — Implementazione Track Record allineata a Quint

- Implementata la logica di ranking Quint nel motore Renqd: concorrenti ancora attive TBA, ordine delle eliminazioni, ritorni che annullano l'uscita precedente, combinazioni RTRN/QUIT/DISQ/DEPT, finali, posizioni speciali e parità.
- Allineata la palette ai placement e ai colori Quint, inclusi TOPn/BTMn automatici per colonna, vittorie multiple, doppie eliminazioni e BTM hot-pink quando non ci sono eliminazioni nella puntata.
- Aggiunti auto-fill OUT in testo ordinario, Borders e Subtexts per cella, palette custom già supportata, Undo/Redo con scorciatoie, drag-and-drop delle Queen e degli episodi custom, metadati episodio modificabili (titolo, sottotitolo, mini/maxi challenge e lipsync) e impostazioni persistenti di aspetto.
- Corretto il parser di importazione Excel/Google Sheets per separare intestazioni, righe descrittive degli episodi e righe delle concorrenti; i sottotitoli vengono mantenuti e le righe episodio/challenge non sono importate come placement.
- Nessuna migration Supabase: estensioni salvate nel payload JSONB esistente. Nessuna modifica ad autenticazione, privacy o permessi.
- Precisazione PPE: Quint non contiene un calcolo numerico Points Per Episode. Il ranking finale non usa il PPE; il valore numerico PPE Renqd resta informativo e compatibile con i record esistenti, senza attribuire a Quint una formula che nel sorgente non esiste.
- Commit applicativi su main: 0564b75be8981a07a63aca15f74163d312167301, a6141f54d0abf26e5fcddb761854c473d5a8898d, f877c62d3953aff211bd0df71193b53129a6a1b5, 9cd2924a93fa58372471e82424313f475048184e.
- GitHub Actions sul commit finale 9cd2924a93fa58372471e82424313f475048184e: parser Drag Race SUCCESS, TypeScript SUCCESS, ESLint SUCCESS, Production build SUCCESS (run 46859788319).
- Vercel Production deployment dpl_Gj5EGWESRUJjKwV2anKA227D6uy7: READY sul commit 9cd2924a93fa58372471e82424313f475048184e; alias renqd.app, www.renqd.app e renqd.vercel.app assegnati. GET /drag-race/track-record risponde HTTP 200 e reindirizza alla login se non autenticati. Nessun runtime error rilevato nell'ultima ora.
- Non è stato possibile eseguire il test di regressione sul workbook originale Copia di Drag Race.xlsx: il file Library è presente ma il servizio Files non ha autorizzato l'accesso ai byte originali/materializzazione. Il parser è stato aggiornato e supera i controlli statici, ma l'anteprima import con quel workbook resta da verificare.
- Test manuale dell'editor con sessione OWNER autenticata, inclusi drag-and-drop, Undo/Redo, Border/Subtext, import e salvataggio Supabase: da eseguire dall'utente dopo l'accesso.


## 2 dicembre 2026 — Semplificazione Track Record, Hall of Fame e hover Pokémon

- Home Pokémon: l’hover dell’artwork è stato isolato sulle singole immagini, evitando che il semplice hover sulla card attivi zoom e ombra.
- Hall of Fame: aggiunto il banner Drag Race condiviso `FranchiseBanner`, con artwork Queen gestito dal sistema di modifica OWNER dei banner interni.
- Track Record: titoli e sottotitoli episodio sono visualizzati dai dati importati e non sono più modificabili; rimossi Borders e Subtexts dalla UI, dalla toolbar e dalle celle. Le celle mostrano solo il placement.
- Il selettore placement ordina in testa WIN, HIGH, LOW, SAFE, BTM2 ed ELIM; il pannello è più largo e compatto e usa posizionamento fixed per non essere tagliato dall’area scrollabile della tabella.
- Nessuna modifica a ranking, punteggi, API, database, schema, RLS o permessi.
- Commit applicativi: `0d094cacca7ea811e4e4404e5f5aaf6d943c6d18`, `30a2592e62b5fbd9b491d55c9da26e1f297bf203`, `403143ab2a054e4c6e17cc5c39cbcd2f04091b6c`, `3309c1bba2bdce27b3005a64edde223f0b468abd`, `04ef2c76a1c87168d9863ed740706739285ffd15`.
- TypeScript, ESLint, Production build, deployment Vercel e test visuale autenticato: da verificare.


### Verifica rilascio — 2 dicembre 2026
- Verifica statica dei file aggiornati: confermata la rimozione dei controlli Borders/Subtexts, la visualizzazione non editabile dei titoli/sottotitoli episodio importati, l’ordine prioritario dei placement, il selettore fixed e le nuove integrazioni Home Pokémon/Hall of Fame.
- Il commit `378dbf1c5f55c6fa208757505b8501739142e7d4` non ha ancora un deployment associato. Vercel ha restituito lo stato `failure` con URL di upgrade `build-rate-limit`; il progetto segnala come Production deployment ancora quello precedente `dpl_Gj5EGWESRUJjKwV2anKA227D6uy7`.
- Le modifiche sono quindi su GitHub `main`, ma non sono ancora pubblicate su `renqd.app`. Build completa e test visuale autenticato non sono stati eseguiti in questo ambiente; non dichiarare il rilascio completato.


## 2 dicembre 2026 — Season Simulator source-parity implementation

- Aggiornato il Season Simulator nel branch `feat/season-simulator-source-parity` mantenendo il flusso guidato a card, il catalogo musicale e le scelte manuali già previste da Renqd.
- Integrato il motore dedicato con sette skill 0–15 e statistiche di riferimento MyRainboww, scoring per challenge/runway/lipsync, riggory, ritorni, premiere speciali, Fame Games, Slay Off, Reunion e finali a bracket.
- Corretto il flusso manuale di eliminazione per Lipsync For Your Legacy e Lipsync Assassin; aggiunto il flusso team-based e la gestione iniziale del Platinum Plunger All Winners.
- Verifiche locali: `node --experimental-strip-types scripts/verify-season-simulator-engine.mjs`, `npx tsc --noEmit`, `git diff --check` e `npm run build` completati con esito positivo.
- Nota di accuratezza: la parity con la versione live più recente di MyRainboww non è certificabile integralmente senza il sorgente aggiornato; le regole non presenti nelle copie pubbliche consultabili restano da confrontare con il comportamento live.


### Drag Race Season Simulator — 2 December 2026
- Implemented the source-aligned season simulator and validated its engine, TypeScript, and production build.
- Replaced external simulator artwork with original CSS treatments and symbols because the referenced public fork had no redistribution license.


## 2 dicembre 2026 — Correzioni UX Pokémon, profili, commenti pubblici e Name ’Em All

- Uniformate le card Pokémon: Name ’Em All e Daily Red usano ora il fondo bianco di Ultimate Favourite.
- Spostata la route `/u/[username]` sotto il route group `(platform)`, così eredita header e sidebar; eliminato il layout isolato precedente.
- Aggiunta la sezione commenti ai Renq pubblici standard e a Ultimate Favourite. L'API verifica stato `COMPLETED`, visibilità `LIVE`, profilo pubblico e blocchi; Name ’Em All conserva il suo flusso social dedicato.
- Applicate su Supabase le migration `20261202133415_renqd_public_renq_comments` e `20261202134721_renqd_public_renq_comments_approval_guard`: policy SELECT/INSERT limitate ai Renq pubblici, con controllo account approvato e senza allargare le policy di Name ’Em All.
- Resi trasparenti i wrapper del builder e aggiunta l'animazione di vittoria Name ’Em All con transizione automatica alla pagina risultato e CTA Nuova partita.
- Verifiche locali: test motore Season Simulator superati; `npx tsc --noEmit`, ESLint sui file modificati, `git diff --check` e `npm run build` superati. Il primo TypeScript dopo lo spostamento route aveva riferimenti `.next/types` obsoleti; dopo la pulizia di `.next` tutte le verifiche sono passate.
- Commit GitHub `de7e43c18c15e3fb7d7a185d17c2bd977d366c99` pubblicato su `main`; deployment Vercel Production `READY`, alias `renqd.app`, `www.renqd.app` e `renqd.vercel.app` assegnati.


## 2 dicembre 2026 — Correzioni editor banner e uniformità card Pokémon

- Home: il testo e la CTA condividono ora lo stesso wrapper di trasformazione; spostamento X/Y applicato all’intero blocco.
- Home: corrette le regole CSS con priorità maggiore che annullavano il transform degli artwork a riposo; zoom e coordinate configurati sono applicati anche senza hover, mentre l’hover conserva soltanto l’ombra.
- Editor: corretto il payload di salvataggio dei banner, evitando di inviare `backgroundColor: ""` che veniva respinto dalla validazione API.
- Banner interni Pokémon/Drag Race: aggiunti controlli OWNER per modificare testo, posizione del testo, colore e immagine di sfondo, con anteprima live e persistenza tramite API esistente.
- Hub Pokémon: tutte le card modalità hanno ora fondo bianco uniforme come Ultimate Favourite.
- Nessuna modifica a schema, API permissions o database. Verifiche automatizzate e test manuali OWNER da eseguire prima del rilascio Production.


## 2 dicembre 2026 — Implementazione richiesta: Track Record e Season Simulator

- Riutilizzo del record già salvato quando viene selezionata la medesima stagione; apertura diretta dell'ID esistente, senza sovrascrivere placement e dati già inseriti.
- Hall of Fame deduplicata per franchigia/stagione sul record aggiornato più recente.
- Metadati episodi read-only; palette placement con priorità richiesta, deduplicazione e posizionamento fixed vicino alla cella, trascinabile.
- Season Simulator: correzione contrasto CSS per nomi e numeri delle statistiche sulle card bianche; pulsante Custom stat con editor 0–15; restyle setup; rimosse diciture tecniche richieste; HIGH e Winner in schermate separate; flusso lipsync con avvio e scelte Random/Pick.
- Verifiche build, TypeScript, lint e test manuali: da eseguire dopo il commit. Deploy Vercel: da verificare separatamente; non considerare pubblicato finché deployment Production non è READY e gli alias sono confermati.


### Verifica rilascio — Track Record e Season Simulator — 2 dicembre 2026

- Codice applicativo salvato su GitHub `main`; commit finale di rilascio: `6c7eb504c1a368b493bb082a777f10a2cf44875e` (`fix(drag-race): import Track Record data type`).
- Vercel Production deployment `dpl_Bw5X7mjaBhbaDnTHLEhKJ8CZp3H9`: stato `READY`, associato al commit indicato.
- Alias Production assegnati: `renqd.app`, `www.renqd.app`, `renqd.vercel.app`.
- Build Next.js completata; TypeScript terminato senza errori. Il primo tentativo di deploy è stato corretto dopo due errori rilevati dai log (identificatore duplicato nella Hall of Fame e import mancante del tipo TrackRecordData).
- Test manuali autenticati su Track Record e Season Simulator non ancora eseguiti: verificare in particolare posizionamento/drag del selettore placement, aggiornamento del record esistente, contrasto cast card, editor Custom stat e avanzamento delle schermate lipsync.


### Nota finale deployment — 2 dicembre 2026

- Dopo il deployment READY del commit `6c7eb504c1a368b493bb082a777f10a2cf44875e`, è stato aggiunto un ultimo fix su `main`: commit `352c65aee7ab989ae058f0a2532dfba27758e17b` (palette Track Record realmente fixed sopra lo scroll container e lipsync avviabile anche senza preview audio).
- Il deployment del commit `352c65a` non è stato creato: Vercel ha rifiutato la richiesta con HTTP 402, limite del piano raggiunto per le API deployments (oltre 100 deployment giornalieri; retry indicato tra 24 ore). Non sono state modificate impostazioni di billing o sicurezza.
- Production resta sul deployment READY `dpl_Bw5X7mjaBhbaDnTHLEhKJ8CZp3H9` del commit `6c7eb50`, con alias `renqd.app`, `www.renqd.app` e `renqd.vercel.app`. Il commit più recente `352c65a` è comunque salvato su GitHub `main`, ma i due fix finali non sono ancora in Production.

## 2 dicembre 2026 — Banner editor e Season Simulator: intervento richiesto

- Editor banner interni: aggiunto il campo sottotitolo accanto al titolo; aggiunto il campo numerico «Ordine livello» per gli artwork Pokémon e Queen (interi 1–99, livelli maggiori davanti), con validazione API.
- Season Simulator: schermata Top Queens composta da Challenge Winner + due HIGH; Mini Challenge nascosta quando assente.
- Lipsync: superficie performance trasparente, song card centrata, card Queen con dimensioni uniformi, rimozione del messaggio «La performance è terminata…» e stato vincitrice verde animato dopo la selezione.
- Shantay, You Stay: riprogettata come card celebrativa chiara, con immagine proporzionata e nome della Queen gerarchicamente valorizzato.
- Commit applicativi su main: d90e8a8, 9c627ea, d7cbdc2, 3ede86a, b7f2267, 71e2318.
- Build TypeScript, ESLint, test motore, build Production, deploy e test manuale OWNER: da eseguire/verificare. Non considerare le modifiche pubblicate finché Vercel Production non risulta READY sul commit cumulativo e gli alias sono confermati.
### Verifica codice e tentativo di rilascio — 2 dicembre 2026

- Commit applicativo cumulativo su main: `f5542ec0c2cf6528408ee650a571b379f71d8982`.
- GitHub Actions run `46913834322`: parser Drag Race SUCCESS, TypeScript SUCCESS, ESLint SUCCESS, Production build SUCCESS.
- Tentato deployment Vercel Production del commit `f5542ec`; Vercel ha rifiutato la richiesta con HTTP 402 (`api-deployments-free-per-day`, oltre 100 deployment giornalieri) e retry indicato tra 24 ore.
- Non è disponibile in questa sessione un checkout locale collegato al progetto per usare il fallback CLI; non sono state modificate impostazioni di billing o sicurezza.
- Tutte le modifiche sono committate su GitHub main e superano i controlli automatizzati; Production non è aggiornata da questo intervento. Riprovare il deploy dopo il ripristino della quota e verificare stato READY e alias.
- Test manuale autenticato OWNER su banner Pokémon/Drag Race e sui flussi Season Simulator (Top 3, Mini Challenge assente, lipsync di ogni formato, Shantay) ancora da eseguire.

## 2 dicembre 2026 — Season Simulator: flusso Top Queens e Lipsync

- La schermata 06 è stata rinominata **Top Queens**: le tre concorrenti vengono mostrate inizialmente tutte come HIGH; la Winner viene estratta casualmente soltanto quando si preme Avanti e si entra nella schermata 07, dove resta disponibile la scelta manuale.
- La schermata Bottom (08) incorpora il flusso di performance lipsync. Il motore non preassegna più la vincitrice durante la generazione dell'episodio; la selezione avviene dopo «Avvia lipsync», tramite Random (rivelazione di 3 secondi) oppure Pick direttamente sulle card che stanno performando.
- La schermata Lipsync separata (09) viene saltata; Avanti dalla Bottom porta direttamente alla cerimonia. La navigazione mostra la cerimonia senza uno step Lipsync vuoto.
- Rimosso il background-image della scena stage in `.ss-episode-step[data-scene="stage"]`; il testo resta bianco.
- Commit applicativi: `67ea0645cd652c173b60c3d7fceccc13538eef2d`, `5775905867466873b6a099752f4007f5fb54704e`, `c54838a6fc722e62818bcae28089c558e2fd7018`.
- Deployment Vercel Production READY sul commit `5775905867466873b6a099752f4007f5fb54704e`, URL `renqd-59b52zu0m-opiteam.vercel.app`, alias `renqd.app`, `www.renqd.app` e `renqd.vercel.app` confermati. Build completata in 13 secondi.
- Il commit successivo `c54838a` contiene solo la rifinitura del label Lipsync e il focus/cursor delle card Pick; il relativo deployment Vercel è stato bloccato dal limite `build-rate-limit`. Il codice è su main, ma questa rifinitura CSS non è ancora in Production.
- Nessun cambiamento a Supabase, schema, RLS o permessi. Test manuali autenticati dei flussi Top Queens, Random/Pick, salvataggio e cerimonia ancora da eseguire.
- Banner Guess Them All: completato nell'hub Drag Race (`components/drag-race/hub.tsx`): aggiunti due artwork Queen provvisori, gestiti da `BannerArtImage` con slot 1 e 2 e modificabili dal pannello OWNER. I file sono in `public/images/banners/drag-race/queens/guess-queen-01.webp` e `guess-queen-02.webp`.


## 2 dicembre 2026 — Guess Them All artwork

- Aggiunti due ritratti Queen provvisori, derivati dai PNG disponibili nella Library e convertiti in WebP trasparenti ottimizzati per la card hub.
- Gli artwork sono agganciati al banner ID `drag-race-guess-them-all`, slot 1 e 2, tramite `BannerArtImage`: l'OWNER può sostituirli e riposizionarli dal pannello banner.
- Commit: `7f34d5f2276dbf628fd7575f321ea3b9dda506a2`, `ab9d0fed57ebac2a3e32e20c6be8428c2861303c`, `48eb6e1007f4aafa8266265b7d00f2a0503a4b0b`.
- Il deployment Production più recente confermato READY resta quello sul commit `5775905867466873b6a099752f4007f5fb54704e`. I commit successivi sono su `main`, ma Vercel ha rifiutato i nuovi build per `build-rate-limit`; quindi le modifiche successive non sono ancora in produzione.
- Nessuna modifica DB/RLS. Verifica visiva autenticata della card e dell'editor ancora da eseguire dopo il prossimo deploy consentito.


## 2 dicembre 2026 — Guess Them All: navigazione e suggerimenti

- La navigazione orizzontale delle stagioni/franchise ora consente ai nomi lunghi di andare a capo, con larghezza massima adattiva, allineamento leggibile e bandiera non comprimibile.
- L'autocomplete dei suggerimenti ricerca nell'intero catalogo Queen (`queens`), non soltanto nel pool selezionato per la partita; non applica più il limite rigido di otto risultati. La validità della risposta resta determinata dal pool della partita, quindi una Queen fuori dai franchise/stagioni selezionati non viene accettata come risposta corretta.
- Commit applicativo su main: `da807552b05e700aa049d9c81d7b6169e3822617`.
- Build, CI, deployment Production e verifica visiva: da verificare. Nessuna modifica DB/RLS.


## 2 dicembre 2026 — Correzione Ordine livello artwork banner

- Corretto il binding dell'ordine: il valore salvato dall'editor viene esposto come variabile CSS `--rq-art-order` invece di essere passato come `zIndex` inline non prioritario.
- Aggiunta una regola CSS specifica per gli artwork dei banner interni e per quelli Home, con priorità sufficiente a prevalere sui vecchi `z-index: ... !important` associati agli slot 1/2/3.
- L'ordine resta compreso tra 1 e 99; valori maggiori portano l'artwork davanti. Nessuna modifica a API, schema, database, permessi, coordinate o zoom.
- Commit applicativi su main: `4671b05281aff2463ecd00ae8410fb009bd2b4c3`, `27e906013467066e7a07ec1e5d42f1b90cbf291a`.
- Build, CI, test manuale OWNER su Home e pagine interne e deployment Production: da verificare. Non considerare la correzione pubblicata finché il deployment Production non risulta READY e gli alias sono confermati.


## 2 dicembre 2026 — Rimozione ombre anomale artwork Guess Them All

- In `app/(platform)/drag-race.css` aggiunto un override mirato agli artwork Queen del solo riquadro Guess Them All (`.drag-race-module-card-shell--guess-art > img.drag-race-pop-guess-queen.rq-banner-art-image`) per disattivare il `drop-shadow` che generava sagome/ombre sovradimensionate sotto la card.
- Nessuna modifica a dimensioni, coordinate, zoom, ordine livelli, editor banner, API o database.
- Commit CSS su `main`: `67a32bdf65c1aec4d1a194ebbbe115abb0d09d8e`.
- Nessun deploy manuale avviato; verifica visiva della correzione ancora da eseguire.


## 2 dicembre 2026 — Season Simulator: leggibilità e relazioni

- Mini Challenge: centratura dedicata alla card THE PRIZE, compreso il testo del premio.
- Runway: sostituita la visualizzazione delle statistiche numeriche con una classifica dalla migliore alla meno riuscita, ordinata sul punteggio effettivo della runway (valore più basso = performance migliore).
- Maxi Challenge: aggiunta una preview narrativa delle Queen in evidenza e di quelle in difficoltà, derivata dai punteggi della challenge.
- Lipsync Pick: rimossa l'intercettazione del click dalle immagini Queen, così il tap/click sulla foto attiva il contenitore-card e la selezione manuale.
- Relazioni: corretto il bug che azzerava tutte le relazioni dopo la prima puntata; gli eventi aggiornano intensità e cronologia, ora mostrate nel recap narrativo dell'episodio.
- Nessuna modifica a schema Supabase, RPC, RLS o permessi. Test TypeScript, lint, test motore, build e verifica manuale da eseguire; nessun deployment manuale avviato.


## 2 dicembre 2026 — Season Simulator: narrazione episodica dinamica

- La narrazione del nuovo episodio ora riceve l'episodio precedente completato e costruisce un recap usando challenge precedente, vincitrice, HIGH, LOW/BOTTOM ed eventuali eliminate.
- Introdotte varianti testuali casuali per apertura, reazioni ai risultati, transizioni, introduzione della nuova challenge e chiusura; il racconto non riutilizza più il paragrafo generico fisso.
- La relazione tra Queen continua a essere inserita nel testo usando il rapporto e la cronologia correnti.
- Prima puntata: apertura dedicata, senza inventare risultati precedenti.
- Nessuna modifica a database, schema, RPC o permessi. Verifiche automatiche e build da attendere dopo il push; test funzionale da eseguire nel simulatore.


## 2 dicembre 2026 — Season Simulator: fasce TOP/HIGH e BOTTOM senza sovrapposizioni

- Corretto il motore di ranking: con il cast ridotto, le fasce TOP e BOTTOM non possono più includere la stessa Queen.
- Il gruppo TOP mantiene una vincitrice e fino a due HIGH; il numero di HIGH si riduce automaticamente quando necessario per riservare concorrenti distinte alla fascia BOTTOM.
- La fascia BOTTOM utilizza soltanto gli slot rimasti, fino a tre (due BOTTOM + una LOW). Con cast di 5 Queen: winner + 2 HIGH e 2 BOTTOM; con 4: winner + 1 HIGH e 2 BOTTOM; con 3: winner + 2 BOTTOM; con 2: winner + 1 BOTTOM.
- Applicata la stessa separazione al ranking dello Slay Off.
- Aggiunti test automatici per cast da 2 a 12 Queen, con verifica di disgiunzione TOP/BOTTOM e copertura di tutte le concorrenti.
- Nessuna modifica UI, DB, schema, RPC, RLS o permessi. Build e test da eseguire dopo il push; nessun deploy manuale avviato.


## 2 dicembre 2026 — Season Simulator: Lipsync for the Win

- Uniformata la presentazione delle Queen nel Lipsync for the Win a quella del lipsync delle bottom: card verticali, immagini grandi in proporzione 4:5, nome e statistica leggibili, griglia stabile.
- Le card restano visibili per tutta la performance e dopo la preview; la selezione manuale è attiva quando il lipsync è pronto e la Queen vincitrice rimane evidenziata senza rimuovere le altre concorrenti.
- La stessa superficie grafica viene usata da tutti i formati di lipsync, così da evitare differenze tra Top 2 e Bottom.
- Nessuna modifica a logica di punteggio, database, schema, RPC, RLS o permessi. Build, test e deploy da verificare.

## 2 dicembre 2026 — Ripristino integrità e motore narrativo contestuale Season Simulator

- Il commit `cd1c332c057c7c04ac20c961c40fa36e43601e4b` aveva lasciato `PROJECT_STATUS.md`, `season-simulator.css`, `season-simulator.tsx`, `package.json` e i nuovi file narrativi troncati; GitHub Actions falliva durante `npm ci` con `EJSONPARSE`. Il codice Production precedente non risultava aggiornato a quel commit.
- Ripristinati i file applicativi e lo stato operativo dalla versione integra del commit padre `b81bc77485b9307173894e2908c8dc5c445ca398`, quindi riapplicata l'integrazione narrativa in modo completo.
- Il nuovo motore narrativo usa il cast, i placement e gli esiti degli episodi precedenti, le relazioni e la loro cronologia, la challenge e la mini challenge; genera archi delle Queen e confessionali con voci differenziate in base alle skill già presenti nel catalogo.
- La schermata «What happened behind the scenes» mostra fino a cinque dinamiche rilevanti. I confessionali già utilizzati vengono considerati per ridurre le ripetizioni nella stessa stagione.
- La generazione narrativa è deterministica a parità di dati e non modifica scoring, placement, eliminazioni, ritorni, twist o altre regole competitive.
- Nessuna modifica a schema/database Supabase, RPC, RLS, permessi o servizi esterni.
- Aggiunto un test automatico dedicato. TypeScript, ESLint, build Production, GitHub Actions, deployment e test manuale autenticato restano da verificare dopo il push.

## 2 dicembre 2026 — Verifica finale del motore narrativo

- GitHub Actions: run `46959062440` sul commit `00f7a29b2ef9d5384be12182df6144c048ff631b` concluso con `success`. Superati test del motore narrativo, TypeScript, ESLint e build Next.js Production.
- Il test dedicato verifica prima puntata senza recap, descrizione challenge, mini challenge, limite massimo di cinque dinamiche, recap basato su vincitrice/eliminata, confessionali del solo cast attivo, differenziazione delle voci, determinismo e mancata ripetizione degli eventi relazionali.
- Vercel Production: deployment `dpl_E7xPMHbwSMvkdJFzL8j3WQXirzF5` sul commit applicativo `c4bdadfb37f7bdda6c0d92e7696d76a14315f773` in stato `READY`, con alias `renqd.app`, `www.renqd.app` e `renqd.vercel.app`.
- Il commit `00f7a29` contiene solo la correzione di un'asserzione del test; non modifica il codice applicativo già pubblicato. Il controllo Vercel sul commit test-only è stato bloccato dal limite di build giornaliero. Il runtime Production corrisponde quindi al codice applicativo dell'ultimo deployment `READY`.
- Rimane da eseguire il collaudo funzionale manuale con una stagione reale e una sessione autenticata.

## 2 dicembre 2026 — Rimozione artwork Queen dalla sola pagina /drag-race

- Rimossi dalla card «Guess Them All» nella home `/drag-race` i due elementi `BannerArtImage` delle Queen provvisorie.
- Rimossi dalla stessa card i riferimenti di rendering e le classi dedicate all'overlay artwork, ripristinando l'icona standard della card.
- Modifica circoscritta a `components/drag-race/hub.tsx`. Nessun asset eliminato; nessuna modifica a editor banner, altre pagine Drag Race, database o servizi esterni.
- Build, controlli CI e deployment Production da verificare.

## 3 dicembre 2026 — Correzioni Reveal, editor e Guess Them All

- Reveal: forzato il colore bianco sui titoli degli elementi nella slide di dettaglio, così nomi di brani, film e contenuti personalizzati restano leggibili sullo sfondo scuro in tutte le modalità Renq.
- Guess Them All: collegati al banner della pagina di gioco i due artwork Queen già presenti nel repository (guess-queen-01.webp e guess-queen-02.webp). I due slot usano BannerArtImage, quindi l'OWNER può sostituire, spostare, ridimensionare e riordinare gli artwork dall'editor.
- Review options: rimossi background, bordo e box-shadow dal contenitore esterno, preservando le card interne.
- Input: aggiunto un rientro di 10px ai campi senza spaziatura interna individuati nel builder e nelle superfici di ricerca.
- Intestazione Renq: reso trasparente lo sfondo delle intestazioni senza copertina e dei relativi wrapper copy, senza alterare le intestazioni con banner.
- Nessuna modifica a schema Supabase, RPC, RLS o permessi. Build, CI e verifica visuale autenticata da eseguire dopo il commit.

## 3 dicembre 2026 — Home: layout Riprendi Renq

- La sezione «Riprendi Renq» ora occupa tutta la larghezza disponibile del contenuto desktop, allineandosi agli altri moduli Home.
- Le bozze/sessioni sono presentate come card orizzontali compatte, con icona o miniatura, titolo, stato e azione; eliminato il grande spazio verticale vuoto.
- Rimosso l'overlay pseudo-elemento che produceva la fascia grigia/gradiente anomala sulle card senza copertina.
- Griglia adattiva su desktop e singola colonna su mobile.
- Nessuna modifica a query, dati, database, RPC o permessi. Build e deployment da verificare.

## 3 dicembre 2026 — Intestazione Renq senza pannello bianco

- Correzione rafforzata per l'intestazione dei Renq senza copertina: rimossi background, background-color, background-image, ombra e bordi dal contenitore e dai wrapper copy con entrambe le varianti di classe.
- Disattivati anche eventuali pseudo-elementi responsabili del pannello bianco. Le intestazioni con copertina (.has-cover) mantengono il proprio trattamento grafico.


## 3 dicembre 2026 — Rumix: prima implementazione

- Aggiunta la struttura database Rumix per canzoni/versioni, versi, log amministrativo, configurazione banner e archivi VOTY/Rumixes.
- Migrazioni Supabase applicate: `20261203092820_drag_race_rumix_songs_and_verses`, `20261203093107_rumix_one_verse_per_queen_song`, `20261203093641_rumix_atomic_excel_import`.
- Regola DB: un solo verso attivo per coppia canzone-versione/Queen; il timestamp identifica la prima parte riprodotta, mentre lyrics contiene tutte le parti.
- Import Excel OWNER: workbook a foglio singolo, ID CANZONE e ID VERSO, risoluzione dei riferimenti al catalogo Drag Race, validazione completa e applicazione transazionale. Se una riga non è valida, l'import non applica alcuna modifica.
- Workbook OWNER: esportazione dinamica dal database; ADMIN inserisce nuovi versi dal form; OWNER può spostare nel cestino e ripristinare i versi.
- Audio: integrazione Cloudflare R2 privata, upload OWNER, nomi `IDCANZONE_Nomecanzone.mp3`, consenso di provenienza autorizzata, URL temporanei e player HTML audio proprietario con timestamp iniziale/finale. Il codice è pronto, ma le credenziali R2 non sono ancora configurate nel progetto Vercel e il bucket/CORS non sono ancora creati/verificati.
- Rumix UI: hub card full-width, pagina con Verses/VOTY/Rumixes, filtri, banner con due Queen modificabili, selezione modalità e archivi consultabili.
- Ranking: creazione tramite RPC esistente; il server ricostruisce gli elementi dal catalogo invece di accettare payload client arbitrari. Lyrics e preview audio sono salvati nei metadati degli elementi e mostrati nelle quattro modalità e nella Reveal.
- Verifiche locali: TypeScript `npx tsc --noEmit` superato; build Next.js Production `npm run build` superata; parser Excel writer/reader verificato con workbook di prova; `git diff --check` superato; test parser Drag Race Wikipedia superato. ESLint completo non ha errori bloccanti; restano warning preesistenti in componenti Renq/Grade.
- Non ancora eseguiti: test funzionali autenticati end-to-end con workbook reale, upload e streaming R2 con account OWNER/USER, verifica manuale responsive e test degli archivi dopo la pubblicazione.
- Il commit locale è stato creato, ma il push Git diretto non è riuscito per assenza di credenziali GitHub nel sandbox. Il commit viene riallineato all'ultimo `main` e pubblicato tramite l'integrazione GitHub.
- Il deploy audio end-to-end richiede prima la configurazione delle variabili Vercel `CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_BUCKET` e la CORS policy del bucket. Consultare `docs/rumix/R2_SETUP.md`.


## 3 dicembre 2026 — Uniformità grafica e navigazione Rumix

- Commit applicativo su `main`: `9f63bffc4c676c096c4f7043b1d6190dda8e31a1` (`fix(drag-race): align Rumix cards, banner and menus`).
- Home `/drag-race`: Rumix è stato aggiunto alla griglia standard delle modalità; su desktop le cinque card sono disposte in due righe, tre sopra e due centrate sotto. Rimossa la card Rumix separata full-width.
- Pagina Rumix: il banner ora usa `FranchiseBanner`, lo stesso componente condiviso di Lalaparuza, con sfondo, testo/sottotitolo, segmenti colorati, posizione del testo e artwork Queen gestibili dal medesimo editor. Rimossa la sezione separata «Modifica artwork del banner» e rimossi dal caricamento client i relativi fetch/configurazioni Queen.
- Verses, VOTY e Rumixes sono tre card basate sullo stesso markup/stile delle modalità Lalaparuza. Il clic apre o chiude il menu corrispondente; inizialmente i menu sono chiusi e al massimo uno resta aperto.
- File applicativi: `components/drag-race/hub.tsx`, `components/drag-race/rumix-hub.tsx`, `app/(platform)/drag-race/rumix/rumix.css`, `app/(platform)/drag-race/reference-redesign.css`. Decisioni UX aggiornate in `PROJECT_DECISIONS.md`.
- Nessuna modifica a Supabase, schema, migrazioni, RPC, RLS o API server.
- Per rispettare la richiesta di non deployare, aggiunto temporaneamente `vercel.json` con `git.deploymentEnabled.main = false`. Vercel non ha creato deployment per il commit applicativo (ricerca per SHA: zero risultati). Rimuovere questa protezione soltanto quando l'utente autorizzerà il deployment.
- GitHub Actions Code quality run `47101916498`: in corso al momento dell'aggiornamento; installazione dipendenze in esecuzione, test parser, TypeScript, ESLint e build non ancora completati. Nessun test browser manuale eseguito.


### Verifica conclusiva — allineamento Rumix (3 dicembre 2026)

- HEAD applicativo corrente su `main`: `2bdda651e03b6b1271c3a47c7f8f9637c1a88b73`. Commit correlati: `9f63bffc4c676c096c4f7043b1d6190dda8e31a1` (implementazione), `fdaab07d4222c685955cd9fc706651de57586933` (pulizia import), `2bdda651e03b6b1271c3a47c7f8f9637c1a88b73` (markup card identico a Lalaparuza). Aggiornamento documentale: `e1eae71930952a55adfb097d16ea4d6c25990f0a`.
- GitHub Actions Code quality #1512 sul commit `9f63bff`: SUCCESS; parser Drag Race, motore narrativo, TypeScript, ESLint e Production Build superati.
- GitHub Actions Code quality #1513 sul commit documentale `e1eae71` e #1514 sul commit `fdaab07`: SUCCESS; TypeScript, ESLint e Production Build superati.
- GitHub Actions Code quality #1515 sul commit corrente `2bdda65`: parser e motore narrativo superati, TypeScript superato; ESLint in esecuzione e Production Build in attesa al momento dell'aggiornamento. Non dichiarare ancora la CI finale completata.
- Vercel: nessun deployment trovato per il commit corrente. La protezione `vercel.json` (`git.deploymentEnabled.main = false`) resta attiva fino a esplicita autorizzazione al rilascio.
- Nessuna verifica browser autenticata o visuale manuale eseguita; nessuna modifica DB/Supabase.


## 3 dicembre 2026 — Deployment Production uniformità Rumix

- L'utente ha autorizzato il rilascio dopo aver richiesto esplicitamente il deploy.
- Rimossa la sospensione temporanea dei deployment automatici: `vercel.json` ora abilita `git.deploymentEnabled.main = true`.
- Commit di riattivazione e rilascio: `33d4b4e903624c54ea98a1e7c55329648f73a142`. Include nel suo ancestry l'implementazione Rumix del commit `2bdda651e03b6b1271c3a47c7f8f9637c1a88b73` e i relativi aggiornamenti documentali.
- Vercel Production deployment: `dpl_6sdh7rycje4bYNjkpuztq1DeqLV1`, URL `renqd-on9v9eg96-opiteam.vercel.app`, stato `READY`, commit `33d4b4e903624c54ea98a1e7c55329648f73a142`, framework Next.js, regione `iad1`, aliasError null.
- Alias Production confermati: `renqd.app`, `www.renqd.app`, `renqd.vercel.app`, `renqd-opiteam.vercel.app`, `renqd-git-main-opiteam.vercel.app`.
- Build Vercel: compilazione Next.js riuscita, TypeScript terminato correttamente, generazione statica completata; le route Rumix UI e API sono presenti nel manifest di build. Nessun errore di build rilevato.
- GitHub Actions Code quality #1515 sul commit applicativo `2bdda65` e #1516 sul commit documentale `0f87f57`: entrambi SUCCESS, inclusi parser, motore narrativo, TypeScript, ESLint e build Production.
- Nessuna migrazione o modifica DB eseguita durante il rilascio. Nessun test visuale browser autenticato eseguito; verificare la UI con sessione utente e confermare il banner/editor e le tre card interattive. Il catalogo Rumix songs/verses era ancora vuoto all'ultimo audit e non è stato importato con questo deploy.


## 3 dicembre 2026 — Correzione catalogo Reality TV: fonti, parser e aggregazione stagioni

- Corretto il modulo lib/catalog/reality-sources.ts: la ricerca prova prima la pagina esatta del programma; i risultati alternativi devono identificare il reality richiesto e, nella modalità per stagione, l'edizione esatta. Le pagine generiche o relative a «Other Reality Series» non vengono accettate come cast.
- Il parser legge le tabelle HTML MediaWiki riconoscendo l'intestazione della colonna concorrente/partecipante e usa soltanto quella cella. Gestisce intestazioni singolari e plurali, celle immagine vuote, celle numeriche di posizione e link ad altri programmi nelle colonne adiacenti.
- La gerarchia delle sezioni MediaWiki viene interpretata per edizione: quando una stagione contiene una sottosezione «Concorrenti» viene letta quella; altrimenti viene letta la sezione della stagione. La stessa logica vale per «Per reality» e «Per stagione».
- La modalità «Per reality» aggrega i risultati di tutte le stagioni censite da TMDB, recuperando anche le edizioni mancanti o con meno di due concorrenti nel roster wiki. I partecipanti sono deduplicati per pagina/persona e mantengono le stagioni di provenienza.
- Le immagini vengono recuperate dalle miniature delle pagine Wikipedia; per i profili mancanti viene tentata una corrispondenza esatta con TMDB. Per Fandom non vengono riutilizzate automaticamente immagini caricate dalla community; viene tentato il profilo TMDB.
- La modalità «Per stagione» usa esclusivamente la sezione o la pagina della stagione selezionata. Il fallback TMDB filtra i ruoli esplicitamente riconoscibili come conduzione/opinionisti/giuria e non mostra roster di uno o due elementi, evitando di presentare il solo conduttore come cast.
- Aggiunto scripts/verify-reality-catalog.mjs e il comando npm run reality:catalog:verify; la suite verifica pertinenza delle pagine, numerazione delle edizioni, gerarchia delle sezioni, estrazione della colonna corretta, celle immagine/rank, esclusione dei link ad altri reality, deduplicazione e provenienza Wikipedia/Fandom.
- GitHub Actions Code quality #1527 sul commit applicativo 7f11b753: SUCCESS. Superati test Reality TV, parser Drag Race Wikipedia, motore narrativo, TypeScript, ESLint e Production Build.
- Nessuna modifica a database, migrazioni, RPC, RLS o permessi.
- Dopo l'autorizzazione esplicita dell'utente, eseguito deployment manuale Vercel Production dal GitHub source main, commit f9302436a98662e830d0c0161eaa892850a597c6. Il deployment dpl_Q1Ub73HRuNxnHc9qkqaVn3BedF4s (URL renqd-jkfzvh405-opiteam.vercel.app) è stato completato con stato READY; build Next.js completata in 15 secondi. Il progetto Vercel conferma questo deployment come latestDeployment Production e mantiene associati i domini renqd.app e www.renqd.app. vercel.json mantiene git.deploymentEnabled.main = false: il rilascio è stato eseguito manualmente senza riattivare i deployment automatici. Runtime error scan: nessun errore trovato nell'intervallo selezionato di un'ora; query dei runtime log error/fatal negli ultimi 30 minuti senza risultati. Il collaudo funzionale end-to-end autenticato sulla route live resta da completare.


- GitHub Actions Code quality #1528 sul commit documentale f930243: SUCCESS. Il rilascio Production sopra indicato è stato completato dopo tale verifica.

## 49. Diagnostica temporanea Reality TV — Wikipedia only (3 dicembre 2026)

- Su richiesta dell'utente è stata attivata una modalità diagnostica temporanea per la categoria Reality TV: Wikipedia è l'unica fonte automatica per i concorrenti; Fandom è escluso completamente dal flusso di recupero.
- TMDB resta attivo soltanto per cercare/identificare il programma e, nella modalità «Per reality», enumerare le stagioni disponibili. Non può fornire concorrenti, cast, immagini dei concorrenti né fallback quando Wikipedia non restituisce risultati.
- In «Per stagione», un'edizione senza risultati Wikipedia restituisce una lista vuota; in «Per reality», vengono aggregati soltanto i risultati Wikipedia e le relative immagini Wikipedia. Questo comportamento è intenzionale per rendere osservabile la copertura reale del parser.
- Modifiche su `main`: `lib/catalog/reality-sources.ts` limita il recupero a Wikipedia; `app/api/catalog/film/route.ts` disabilita i fallback cast/immagini TMDB; `scripts/verify-reality-catalog.mjs` non considera più Fandom nel perimetro del test diagnostico.
- La decisione stabile del 19 novembre 2026 sulle fonti Reality TV non viene riscritta: questa è una deroga diagnostica temporanea e reversibile, da rimuovere o sostituire dopo l'analisi dei risultati.
- Test di parser e build/CI: in attesa di esecuzione sul commit risultante. Nessun deployment Production richiesto in questa fase; prima si esamina il risultato CI e si decide il collaudo.


## 3 dicembre 2026 — Correzione endpoint e parser Wikipedia Reality TV

- Corretto l'endpoint MediaWiki italiano da `https://it.wikipedia.org/w` a `https://it.wikipedia.org/w/api.php`: il precedente URL non puntava all'API JSON utilizzata dalle richieste di ricerca, parsing e miniature.
- Esteso il riconoscimento delle sezioni e delle intestazioni tabellari ai termini «Naufrago» e «Naufraghi», usati nelle pagine dell'Isola dei Famosi.
- I risultati parziali validi non vengono più scartati solo perché una pagina restituisce meno di due concorrenti; vengono aggregati e deduplicati con gli altri risultati Wikipedia.
- Aggiornati i test automatici per coprire intestazioni «Naufrago/Naufraghi» e il riconoscimento delle sezioni, mantenendo i test esistenti sul Grande Fratello VIP.
- Resta attiva la modalità diagnostica Wikipedia-only: TMDB identifica il programma e le stagioni, ma non fornisce concorrenti o fallback; Fandom resta escluso secondo il perimetro diagnostico e le decisioni vincolanti.
- Nessuna modifica a database, migrazioni, RPC, RLS o permessi.
- CI e build Production devono risultare verdi prima del rilascio manuale Vercel Production. Il collaudo funzionale autenticato dei due reality resta da confermare dall'utente dopo il deployment.


## 3 dicembre 2026 — Parser strutturale Reality TV e aggregazione «Per reality»

- Il parser Wikipedia non dipende più dal nome della colonna: esamina le celle delle righe, individua i link a voci personali e valuta il contenuto delle prime celle popolate, evitando di interpretare i link delle colonne successive (ad esempio altri reality) come concorrenti.
- Supportate anche liste puntate/numerate con più voci biografiche, oltre alle tabelle. Le sezioni interne delle edizioni vengono analizzate senza richiedere un titolo specifico come «Concorrenti», «Naufraghi», «Traditori» o «Leali».
- Ruoli come Traditore/Leale, stato, professione e intestazioni non vengono trattati come nomi di persone. L'identità deduplicata usa il titolo effettivo della pagina Wikipedia collegata, non il testo visualizzato nella cella.
- «Per reality» interroga ora indipendentemente ogni stagione enumerata da TMDB, in batch, e poi unisce i partecipanti deduplicando per pagina Wikipedia e conservando tutte le stagioni di partecipazione. TMDB continua a fornire esclusivamente l'indice delle stagioni; nomi, cast e immagini dei concorrenti restano Wikipedia-only durante la diagnostica.
- Test aggiunti per The Traitors Italia (colonne Ruolo/Nome/Esito senza intestazione concorrenti) e per roster presentati come elenchi. Restano inclusi i casi esistenti Grande Fratello VIP e Isola dei Famosi.
- Migliorata la risoluzione delle miniature Wikipedia perché ora usa il titolo effettivo della pagina personale collegata. Wikimedia Commons/Wikidata non è ancora integrato.
- Nessuna modifica a database, migrazioni, RPC, RLS o permessi. Deployment Production non avviato; attendere esito CI e collaudo.


### Verifica incrementale — Reality TV (3 dicembre 2026)

- La prima esecuzione CI sul commit d1eca78 ha intercettato un'asserzione non più corretta dopo il passaggio al titolo canonico della voce Wikipedia: il parser restituiva il nome completo della pagina anziché l'etichetta abbreviata del link. La scelta è stata corretta mantenendo il titolo della voce come identità e nome visualizzato.
- Ulteriore correzione: in modalità «Per stagione» è ammessa anche la pagina esatta del programma quando contiene sezioni dedicate alle singole edizioni; una pagina overview senza sezione corrispondente continua a restituire zero risultati.
- Aggiunto un test per verificare che le sottosezioni di stagione vengano lette anche quando il titolo non contiene parole chiave predefinite.
- I commit successivi hanno corretto il difetto individuato, ma al momento non è disponibile un'esecuzione CI conclusiva sul commit finale. TypeScript, ESLint e build Production non sono quindi ancora dichiarati superati. Nessun deployment Production avviato.


## 4 dicembre 2026 — Nuova architettura fonti Reality TV approvata

- L'utente ha confermato di avere autorizzazione scritta per l'accesso automatizzato alle community Fandom, estesa ai wiki pertinenti a tutti i reality TV e non limitata a Big Brother.
- La decisione vincolante in `PROJECT_DECISIONS.md` è stata aggiornata: Fandom è la fonte primaria del cast; Wikipedia è usata per associare fotografie a identità verificate; Wikimedia Commons è un eventuale fallback soggetto a verifica; TMDB è escluso dall'intero flusso Reality TV ma resta disponibile per gli altri cataloghi.
- L'architettura deve risolvere la community Fandom corretta per ciascun reality, supportare wiki differenti, conservare provenienza e deduplicare i partecipanti per identità stabile.
- «Per stagione» usa esclusivamente il cast dell'edizione selezionata; «Per reality» aggrega tutte le edizioni disponibili nella community pertinente.
- L'autorizzazione dichiarata dall'utente non sostituisce la verifica delle condizioni specifiche di ogni community, né concede automaticamente diritti di riutilizzo su immagini/media Fandom.
- Stato implementazione: decisione documentale approvata; codice applicativo non ancora modificato. Nessun test, build o deployment relativo alla nuova architettura è stato eseguito.


## 4 dicembre 2026 — Chiarimento immagini Reality TV

- Su conferma esplicita dell'utente, Fandom è la prima fonte sia per il cast sia per le fotografie dei concorrenti. Per le immagini si devono interrogare prima PageImages e i file associati alla pagina/persona nella community Fandom.
- Wikipedia e Wikimedia Commons sono soltanto fallback fotografici facoltativi, mai passaggi obbligatori. Il placeholder Renqd resta il fallback finale.
- La decisione in `PROJECT_DECISIONS.md` è stata aggiornata nel commit `87072ce08acbf1cb0424bbaaa22340a180fee69d`.
- Stato codice: il modulo attuale `lib/catalog/reality-sources.ts` usa ancora il dominio fisso `bigbrother.fandom.com`, mentre la route catalogo mantiene la ricerca e l'indice stagioni TMDB. La nuova architettura non è quindi ancora implementata nel codice applicativo.
- Prossimo intervento necessario: introdurre un resolver esplicito delle community Fandom (dominio/API URL per reality), migrare ricerca programma, elenco edizioni e cast a Fandom, recuperare immagini Fandom con metadati/provenienza e mantenere Wikipedia/Commons solo come fallback; rimuovere TMDB esclusivamente dal flusso Reality TV senza alterare gli altri cataloghi.
- Non sono stati eseguiti test, build o deployment per questa nuova implementazione; nessun rilascio Production avviato.


## 4 dicembre 2026 — Implementazione iniziale Fandom-first Reality TV

- Aggiunto `lib/catalog/reality-fandom.ts`: discovery della community tramite Fandom Community API v1 `Wikis/ByString`, con supporto opzionale alla mappatura esplicita `FANDOM_REALITY_WIKIS` (JSON nome-reality → dominio). La risoluzione prova anche alias internazionali comuni (Grande Fratello/Big Brother, Isola dei Famosi/Survivor, The Traitors).
- La ricerca dei programmi Reality TV è stata instradata a Fandom; le altre categorie continuano a usare TMDB.
- L'azione `seasons` ricava le edizioni da pagine e sezioni Fandom; `Reality TV - season` e `Reality TV - all` recuperano i cast dalla community selezionata. L'aggregazione deduplica i partecipanti per titolo canonico della pagina e conserva i numeri di stagione.
- Il parser Fandom supporta roster in tabelle e liste, estrae link personali e filtra alcuni ruoli/intestazioni, date, percentuali e riferimenti COVID. Aggiunti test di regressione per The Traitors (ruoli Traditore/Leale e righe rumorose).
- Le immagini vengono cercate prima con PageImages Fandom e, se mancanti, tra i file collegati alla pagina; Wikipedia è un fallback fotografico soltanto quando il titolo biografico corrisponde esattamente. I metadati degli elementi conservano la provenienza del cast e della fotografia quando disponibile. Commons non è ancora integrato.
- La route continua a richiedere la sessione autenticata e account APPROVED. Il parametro provider legacy `tmdb` resta per compatibilità con il client esistente, ma la ricerca, l'indice edizioni, il cast e le immagini Reality TV non chiamano TMDB. TMDB resta attivo per Film, Serie TV, Saghe, Registi, Attori e Creatori.
- Rimossi dalla route i vecchi loader del cast Reality TV basati su TMDB.
- Commit applicativi su `main`: `db9a985`, `6482000`, `8aebe29`, `7d0877d`, `38b81ad`, `7bc04e0`, `4af69e8`, `d7172b8`, `823c02b`, `40c5aaf`, `11f95e8`, `b166297`, `33f84d3` (oltre ai test `a7f6a96) e pulizie successive.
- Test aggiunti in `scripts/verify-reality-catalog.mjs`, comando esistente `npm run reality:catalog:verify`. Non è stato possibile ottenere una run GitHub Actions per i commit applicativi più recenti e non è stata eseguita una build locale in questa sessione: TypeScript, ESLint e build Production restano da verificare.
- La discovery globale Fandom dipende dalla risposta effettiva di `Wikis/ByString`; le community non risolte possono essere censite tramite `FANDOM_REALITY_WIKIS`. Il resolver va collaudato con più reality reali e i risultati del parser verificati sulle pagine specifiche.
- Nessun deployment Production avviato. Nessuna modifica a database, migrazioni, RPC o RLS.


### Verifica incrementale Fandom-first (4 dicembre 2026)

- Corrette le espressioni regolari per riconoscere le edizioni ordinali soltanto quando accompagnate da «edizione/stagione/season», evitando che intestazioni come «second episode» vengano scambiate per la seconda stagione.
- La provenienza dell'immagine è conservata separatamente da quella del cast; quando disponibile viene registrato il file Fandom esatto. Il fallback Wikipedia accetta soltanto la pagina biografica con titolo canonico corrispondente al nome Fandom.
- Commit applicativo più recente al momento della verifica: `9a04502da46a3383e35b72221ee2754656df63d7`; aggiornamento documentale: `6e0d996173323721525a835533e7b33a6ee72c1e`.
- Verifica GitHub Actions sul commit documentale: nessuna run restituita; combined status senza check. Non è quindi possibile attestare che il parser, TypeScript, ESLint o build siano superati. Il test aggiunto non è stato eseguito in un ambiente Node locale in questa sessione.
- Restano da verificare su community reali la risposta del resolver `Wikis/ByString`, la copertura dei titoli delle edizioni, i diversi layout di roster e le licenze/metadati delle fotografie. La configurazione `FANDOM_REALITY_WIKIS` è disponibile come override quando una community non viene risolta automaticamente.
- Nessun deployment Production avviato. Non chiedere all'utente di collaudare la nuova architettura come se fosse già validata: prima eseguire CI/build e una verifica controllata delle API Fandom.


## 4 dicembre 2026 — Correzioni catalogo Reality TV Fandom-first dopo il primo rilascio

- Diagnosi dal collaudo: le pagine stagione Fandom del Grande Fratello VIP e de L'Isola dei Famosi usano titoli con numero finale (ad esempio `Grande Fratello VIP 1`, `L'Isola dei Famosi 19`), non necessariamente la parola «Season/Stagione/Edizione». Il parser precedente non riconosceva tali pagine come edizioni.
- Community Fandom verificate e mappate esplicitamente per i casi italiani: `bigbrother.fandom.com` per Grande Fratello VIP, `survivor.fandom.com` per L'Isola dei Famosi e `thetraitors.fandom.com` per The Traitors Italia. Le mappature esplicite dell'ambiente `FANDOM_REALITY_WIKIS` mantengono priorità sulle associazioni predefinite.
- La ricerca normalizza il suffisso regionale «IT» e, per The Traitors, prova il titolo reale `The Traitors Italia` e le relative pagine di stagione; i risultati italiani vengono prioritizzati quando la query termina in «IT».
- Il parser delle edizioni riconosce i titoli stagionali con numero finale solo quando il titolo inizia con il nome del reality, evitando di interpretare gli anni di trasmissione come numeri di stagione.
- Il parser Fandom conserva come nome visualizzato l'etichetta della pagina/link, mentre usa il titolo canonico della pagina come identità stabile.
- Il builder non presenta più un errore del provider come se fosse semplicemente un cast vuoto: conserva il messaggio d'errore e distingue errore di caricamento da assenza effettiva di partecipanti.
- Aggiornati i test automatici per titoli di edizione numerici e nomi con diacritici. GitHub Actions Code quality #1589 sul commit `b5f2bc92056a2b66d901e5e7dc3175fe51ebb49d`: parser Reality TV, parser Drag Race Wikipedia, motore narrativo, TypeScript, ESLint e Production Build tutti SUCCESS.
- I commit di correzione sono su `main`; nessuna modifica a database, migrazioni, RPC, RLS o permessi.
- Il collaudo automatico non sostituisce la verifica end-to-end delle chiamate API Fandom reali e della UI autenticata. Il nuovo deployment Production deve essere eseguito e poi verificato sui tre casi indicati prima di dichiarare ripristinato il servizio.


## 4 dicembre 2026 — Catalogo Reality TV generalizzato e fotografie

- La ricerca Reality TV ora restituisce una sola entità per il programma cercato: le pagine delle singole edizioni non vengono mostrate come se fossero programmi distinti.
- La risoluzione Fandom verifica che la community contenga il programma o pagine di edizione compatibili con il suo nome. Mantiene i mapping espliciti e prova anche la Community API Fandom per le altre franchise; la configurazione `FANDOM_REALITY_WIKIS` resta disponibile per community specifiche.
- L'indice delle edizioni combina pagine stagionali, sezioni della pagina principale e categorie Fandom. Il filtro del nome dell'edizione è ancorato al titolo del programma, così «Grande Fratello» non assorbe le edizioni «Grande Fratello VIP».
- «Per stagione» usa soltanto la pagina o la sezione dell'edizione selezionata. «Per reality» enumera tutte le edizioni reperite, aggrega i partecipanti e deduplica per pagina/persona, mantenendo le stagioni di partecipazione.
- Il parser Fandom riutilizza il parser MediaWiki condiviso: privilegia i primi campi effettivamente popolati della riga, filtra ruoli e intestazioni non-persona e mantiene il titolo canonico della pagina come identità stabile.
- Le fotografie sono recuperate prima dalle immagini della pagina Fandom e dai file associati il cui nome corrisponde alla persona. Prima di esporle vengono verificati formato, dimensioni e metadati di licenza; le immagini Fair Use, NC/ND o senza licenza verificabile non vengono mostrate. Wikipedia/Commons è fallback soltanto su una pagina biografica con titolo corrispondente e licenza riutilizzabile. In assenza di una foto verificabile resta il placeholder Renqd.
- I payload dei concorrenti conservano fonte del cast, pagina, fonte della foto, file, licenza, URL licenza e attribuzione. Le risposte di ricerca e stagioni Reality TV non usano cache stale.
- Nessuna migrazione o modifica al database, a RLS, RPC o permessi. Nessun deployment Production eseguito.
- Verifiche automatiche e CI da eseguire sul commit risultante; il collaudo funzionale live autenticato resta separato.


## 4 dicembre 2026 — Verifica CI e correzione import/parser

- La prima esecuzione CI (#1591) ha rilevato che il test Node richiede l'estensione esplicita `.ts` per l'import del parser condiviso. Corretto l'import.
- Corretta la selezione delle sottosezioni roster e la scansione delle intestazioni che riportano il nome del programma insieme al numero dell'edizione; corretto anche il riconoscimento degli alias «Italia/Italy» e «L'Isola/Isola».
- Il parser mantiene il titolo canonico della pagina come identità; usa l'etichetta visibile soltanto quando rappresenta lo stesso nome normalizzato, così conserva gli accenti senza sostituire nomi completi con soprannomi abbreviati.
- CI successiva da completare; nessun deployment Production.


## 4 dicembre 2026 — Rifinitura matching Reality TV

- Corretto il riconoscimento delle varianti di titolo regionali durante la risoluzione delle community Fandom; le regole di stagione restano ancorate al nome completo del reality per non mescolare spin-off omonimi.
- Il parser conserva il titolo canonico della pagina come identità; usa l'etichetta visibile del link per la resa soltanto quando rappresenta lo stesso nome normalizzato, così mantiene gli accenti senza sostituire nomi completi con soprannomi abbreviati.


## 4 dicembre 2026 — Test parser

- Ripristinata la preferenza del titolo canonico della pagina rispetto al testo abbreviato del link: mantiene nomi completi e identità stabili (ad esempio i link che mostrano soltanto il nome proprio).
- Corretto il pattern per gli alias regionali nel resolver Fandom.


## 4 dicembre 2026 — Filtro delle righe statistiche

- Il parser condiviso ora scarta celle con cifre/percentuali e termini di intestazione come «Notizia», «Percentuale», «Outcome» e «Ranking», così non entrano nel cast voci di tabella che non sono persone.


## 4 dicembre 2026 — Etichette dei nomi

- Il nome visualizzato ora preserva gli accenti dell'etichetta quando coincide semanticamente con il titolo canonico (es. «Giofrè»/«Giofre»), ma mantiene il nome completo quando la pagina usa un'etichetta abbreviata (es. «Jessica» per «Jessica Hailé Selassié»).


## 4 dicembre 2026 — Indice e caricamento edizioni

- La verifica della community controlla anche le categorie stagionali, così un programma presente nell'indice delle edizioni ma non in una pagina principale può essere comunque riconosciuto.
- Le richieste per le edizioni vengono limitate a quattro in parallelo per ridurre i tempi di caricamento senza inviare un'ondata incontrollata di richieste alla community.
- La lettura delle categorie usa esplicitamente il formato JSON dell'API MediaWiki.


## 4 dicembre 2026 — Normalizzazione file immagine

- Normalizzato il namespace `File:` restituito dal PageImages API prima di chiedere i metadati dei file, sia su Fandom sia nel fallback Wikimedia. Evita che le foto esistenti vengano scartate perché il titolo del file arriva senza namespace.


## 4 dicembre 2026 — Verifica finale catalogo Reality TV

- GitHub Actions Code quality #1599 sul commit applicativo `2032d226129fe612f6cfb0df4ff3ca33f1aa72c1`: **SUCCESS** — Reality TV parser, Drag Race parser, Season Simulator narrative engine, TypeScript, ESLint e Production Build superati.
- Nessun deployment Vercel Production è stato creato per il commit applicativo; non è stata eseguita alcuna operazione di deploy.
- I test CI verificano parser, regole di matching, licenze immagini, tipi, lint e build. Il collaudo live contro più community Fandom e il controllo visivo delle foto nel flusso autenticato restano da eseguire prima di dichiarare completa la copertura dati reale.


## 4 dicembre 2026 — Validazione roster, alias Isola e immagini Reality TV

- Rafforzato il parser: le tabelle sono ammesse soltanto quando una colonna identifica esplicitamente il partecipante; non vengono più accettate celle di testo libero o righe che contengono più nomi. Le liste puntate richiedono un singolo collegamento a una singola persona.
- Aggiunta la risoluzione delle pagine personali MediaWiki con redirect, page ID e Wikidata QID. Il cast viene deduplicato usando l'identità canonica; quando la stessa persona compare con una forma abbreviata e una completa, viene preferita la forma più completa. I nomi d'arte mononimi restano ammessi.
- La ricerca abbreviata «isola» viene normalizzata a «L'Isola dei Famosi» e risolta sulla Survivor Wiki. L'indice stagioni legge anche i collegamenti della pagina principale e la categoria dedicata «L'Isola dei Famosi Seasons», oltre alle ricerche MediaWiki.
- Aggiunto recupero delle immagini per la pagina del reality e per ogni edizione, oltre al fallback fotografico Wikimedia Commons per i concorrenti senza immagine Fandom/Wikipedia. Ogni immagine viene accettata soltanto se corrisponde al titolo/nome e presenta una licenza riutilizzabile verificabile; fonte, file, licenza e attribuzione sono conservati nei payload.
- I provider Reality TV sono marcati come Fandom, senza introdurre dipendenze TMDB. Nessuna modifica a database, migrazioni, RPC, RLS o permessi.
- Test automatici aggiunti per tabelle «Player Status», elenchi multipli di nomi, nomi d'arte mononimi, deduplicazione tramite identità Wikidata e alias di ricerca «isola». GitHub Actions Code quality #1608 sul commit applicativo `87d9e7c6519e0433645f04ff40466aa05f6501b1`: **SUCCESS** — parser Reality TV, parser Drag Race, motore Season Simulator, TypeScript, ESLint e Production Build superati.
- Il collaudo end-to-end delle chiamate Fandom/Commons e la verifica visiva nell'interfaccia autenticata restano da eseguire. Nessun deployment Production eseguito o autorizzato in questa richiesta.


## 4 dicembre 2026 — Correzione catalogo Reality TV dopo collaudo Production

- Diagnosi: le entità Reality TV restituite da Fandom hanno `provider: "fandom"`, ma il registro cataloghi cercava il cast soltanto tramite il provider `tmdb`. Per questo sia «Per reality» sia «Per stagione» mostravano erroneamente il messaggio di catalogo non ancora disponibile.
- Corretto `lib/catalog/registry.ts`: le selezioni Fandom Reality TV vengono ora instradate all'endpoint autenticato già esistente per il caricamento del cast, mantenendo invariati gli altri provider e cataloghi.
- Corretto il recupero della copertina per Grande Fratello VIP: se la pagina generale non offre un'immagine riutilizzabile, il resolver prova le pagine delle edizioni VIP in ordine dalla più recente, escludendo le edizioni del Grande Fratello ordinario. Restano obbligatori i controlli su formato, dimensioni e licenza riutilizzabile; nessuna immagine non verificata viene forzata.
- Aggiunti test di regressione per l'instradamento del provider Fandom nelle due modalità e per la selezione delle sole edizioni VIP come fallback fotografico.
- Commit applicativi su `main`: `ce283d0`, `c44d4fb`, `96bd025`. GitHub Actions Code quality #1612 sul commit `96bd0255e4f89ca1b2a9b7fe45ded5ff546a1797`: **SUCCESS** — parser Reality TV, parser Drag Race, motore Season Simulator, TypeScript, ESLint e Production Build superati. Aggiornamento documentale: `7111f22`.
- Nessuna modifica a database, migrazioni, RPC, RLS o permessi. Nessun deployment Production avviato da questo intervento. Il collaudo live autenticato resta necessario dopo un eventuale rilascio.


## 4 dicembre 2026 — Passaggio delle immagini Reality TV a Wikipedia e Wikimedia Commons

- Decisione utente: Fandom resta fonte esclusiva per discovery del reality, indice delle edizioni, cast e identità dei partecipanti; è escluso da qualsiasi recupero fotografico. La nuova regola sostitutiva è registrata in `PROJECT_DECISIONS.md`.
- In `lib/catalog/reality-fandom.ts` rimosso il recupero immagini Fandom tramite PageImages, file collegati alle pagine e imageinfo. Le fotografie di programmi, edizioni e concorrenti sono ora cercate prima su Wikipedia con `pilicense=free`, poi su Wikimedia Commons.
- Per i concorrenti, il collegamento Wikipedia usa il QID Wikidata già ricavato dalla pagina personale Fandom quando disponibile e verifica che il QID della pagina coincida. In assenza di QID è richiesto il titolo canonico esatto. Su Commons il QID restringe la ricerca alla persona rappresentata; senza QID è richiesta la corrispondenza del titolo completo nella descrizione o nel nome file, senza matching per token parziali.
- Restano obbligatori HTTPS, MIME immagine ammesso, dimensioni minime, licenza riutilizzabile esplicita e conservazione di fonte, file, licenza, URL licenza e attribuzione. Fair use, NC, ND e licenze non verificabili sono rifiutate; se non esiste un'immagine affidabile resta il placeholder Renqd.
- Il fallback della copertina Grande Fratello VIP può ancora usare l'indice stagioni Fandom per individuare i titoli delle edizioni, ma ogni immagine è recuperata esclusivamente da Wikipedia/Commons.
- Test di regressione aggiunti per provider fotografici ammessi, corrispondenza esatta del titolo, verifica QID e rifiuto delle licenze NC/ND.
- GitHub Actions Code quality #1620 sul commit applicativo `9d691958e4dd03288c29ab0163f89ed85692eabd`: **SUCCESS** — Reality TV parser, Drag Race Wikipedia parser, Season Simulator narrative engine, TypeScript, ESLint e Production Build superati.
- Commit applicativi principali di questo intervento: `250ce65` (prima migrazione delle fonti fotografiche), `529bc80` (guardia Commons), `0e3c417` (resolver artwork programmi) e `9d69195` (test aggiuntivo licenze). Decisione documentale: `0a37980`.
- Nessuna modifica a database, migrazioni, RPC, RLS o permessi. Nessun deployment Production avviato. Non è stato eseguito un collaudo end-to-end autenticato né una verifica live visiva delle immagini; CI/build superate non sostituiscono tali controlli.


## 4 dicembre 2026 — Allineamento card Drag Race e rilascio Production

- Corretto il disallineamento tipografico delle cinque card della home `/drag-race`: eyebrow, titolo e descrizione ora condividono l'allineamento centrato. Icone, CTA, dimensioni e disposizione delle card restano invariati. La regola è circoscritta a `.drag-race-pop-card-copy` e caricata tramite `ui-regression-fixes.css`.
- Decisione UX registrata in `PROJECT_DECISIONS.md`. Commit CSS: `c008031add11f9da5cb04127ada0b9216d6a0f8d`; commit documentale: `01813ee`.
- GitHub Actions Code quality #1622 sul commit CSS: **SUCCESS** — parser Reality TV, parser Drag Race, motore Season Simulator, TypeScript, ESLint e Production Build superati.
- Deployment Vercel Production: **READY**. ID `dpl_Db6tpvUefkivwXRR6AfdVBxcXwu7`, commit `c008031`, URL deployment `https://renqd-3tdc17z6s-opiteam.vercel.app`; alias Production assegnati: `https://renqd.app`, `https://www.renqd.app` e alias Vercel.
- Post-deploy: scansione runtime error nell'ultima ora senza errori rilevati. Il controllo è limitato ai log disponibili e non sostituisce un controllo visivo autenticato della pagina.
- Nessuna modifica a database, schema, migration, RPC, RLS o permessi.


## 4 dicembre 2026 — Diagnosi e correzione Reality TV (ricerca e artwork)

- Diagnosi: `resolveWiki` sottoponeva anche le community Fandom già curate (Grande Fratello, Grande Fratello VIP, Isola dei Famosi, The Traitors) a un controllo preliminare rigido su titoli e categorie. Se il layout/indice della community non corrispondeva a tale controllo, la ricerca restituiva `entities: []` senza segnalare che il resolver aveva scartato una community nota. Gli errori della discovery generica venivano inoltre silenziati.
- Correzione su `main`: le mappature curate e quelle esplicite `FANDOM_REALITY_WIKIS` vengono ora utilizzate direttamente; la verifica di pagine/edizioni avviene nel caricamento successivo. Gli errori di discovery generica non vengono più convertiti in un falso «nessun risultato», ma risalgono come errore API.
- Normalizzazione aggiunta per query italiane come «Grande Fratello VIP Italia», che ora viene ricondotta al titolo canonico della franchise.
- Esteso il recupero artwork: oltre a pagina Wikipedia e ricerca Commons, il resolver interroga Wikidata per P18 e accetta il file soltanto se etichetta o alias corrispondono esattamente al programma/edizione. Il file viene comunque sottoposto ai controlli HTTPS, MIME, dimensioni e licenza riutilizzabile già esistenti.
- Corretto il titolo usato per cercare l'immagine di una stagione quando Fandom la rappresenta come sezione della pagina principale: ora viene cercato il titolo specifico dell'edizione, non soltanto il titolo generale del reality.
- Test di regressione aggiunti per normalizzazione titoli e corrispondenza esatta dell'entità Wikidata. Commit applicativi: `a12d69a`, `92dc991`, `26bed30`. Decisione aggiornata in `PROJECT_DECISIONS.md` (`b311b8f`).
- CI sul commit applicativo `26bed303a8347b616930907baca8228d67204dd3`: TypeScript e parser Reality TV/Drag Race/Season Simulator superati; ESLint e build in corso al momento dell'aggiornamento. Da registrare l'esito finale prima del rilascio.
- Nessun deployment Production avviato. Nessuna modifica a database, schema, migrazioni, RPC, RLS o permessi.
- Da verificare dopo il rilascio: ricerca e indice edizioni dei tre casi di riferimento (Grande Fratello VIP, Isola dei Famosi, The Traitors Italia), copertina reality, artwork delle edizioni e disponibilità/licenza effettiva dei file Commons/Wikidata. La presenza di un placeholder resta corretta quando nessun file con licenza riutilizzabile supera i controlli.


### Esito verifica automatica — aggiornamento

- GitHub Actions Code quality #1627 sul commit applicativo `26bed303a8347b616930907baca8228d67204dd3`: **SUCCESS** — parser Reality TV, parser Drag Race, motore Season Simulator, TypeScript, ESLint e Production Build superati.
- La run #1629 è stata avviata sul successivo commit documentale; contiene gli stessi sorgenti applicativi già verificati con esito positivo in #1627.


## 4 dicembre 2026 — Gerarchia immagini Reality TV: Wikipedia → Fandom → placeholder

- Recepita la richiesta dell'utente: la foto principale della pagina Wikipedia è la prima scelta per reality, stagioni/edizioni e concorrenti. La richiesta MediaWiki non applica più il filtro `pilicense=free`; il controllo di licenza non viene usato per scartare l'immagine della pagina.
- Se la pagina Wikipedia non esiste, non contiene `pageimage` o non supera il controllo di identità della persona (quando disponibile QID), il resolver interroga la pagina Fandom corrispondente e usa la sua immagine principale. Se non esiste nemmeno quella, l'elemento resta senza `imageUrl` e la UI mostra il placeholder Renqd.
- La gerarchia è la stessa per copertina reality, copertina stagione e foto concorrente. Non si effettuano più ricerche generiche su Wikimedia Commons/Wikidata per sostituire le foto presenti sulle pagine.
- L'immagine viene comunque controllata per protocollo HTTPS, MIME immagine supportato e dimensioni minime; la provenienza e i metadati di licenza/attribuzione disponibili vengono mantenuti nel payload.
- Aggiornato `isAllowedRealityImageProvider` e il test di regressione per ammettere Fandom come fonte fotografica secondaria. File applicativo: `lib/catalog/reality-fandom.ts`; test: `scripts/verify-reality-catalog.mjs`. Commit applicativo/test: `82fd4ab`, `b8decc2`. Decisione aggiornata in `PROJECT_DECISIONS.md` (`6b10edd`).
- CI Code quality #1632 sul commit `b8decc2039d1e7f9b33e3fffee4f529ef3c258ec`: in corso al momento dell'aggiornamento. Da confermare l'esito finale.
- Nessun deployment Production avviato; nessuna modifica a database, schema, migrazioni, RPC, RLS o permessi.


## 2026-12-06 — Implementazione Soundcheck

### Stato
Implementazione in corso su `main`; nessuna modifica alle modalità Turnstile (non pertinenti a Soundcheck).

### Componenti introdotti
- Hub Soundcheck e accesso dalla navigazione desktop e mobile.
- Setup di Guess the Song e Top Fan, filtri, difficoltà, durata, inizio anteprima, regole punteggio e salvataggio configurazioni.
- API autenticata per catalogo, creazione sessione, lobby, risposte, skip, statistiche e badge.
- Sessioni e partecipanti in schema privato Supabase, con RLS attiva/forzata e RPC che verificano l'account approvato.
- Battle Royale e Parallel Play, lobby fino a 8 giocatori, reveal, punteggi calcolati lato server e parità ex aequo.
- Collezione Top Fan personale e pubblica (rispetta la privacy del profilo), cronologia, record e generi preferiti.
- Discografia Top Fan estesa alle release disponibili e distinzione tramite release group/recording.

### Database
Le migrazioni Soundcheck sono state applicate al progetto Supabase Renqd il 6 dicembre 2026. Le corrispondenti migration file vengono versionate nel repository con le stesse versioni registrate da Supabase.

### Verifiche
- TypeScript check superato nel workflow Code quality run 1748.
- ESLint del run 1748 ha segnalato errori JSX/React hooks; le correzioni sono state applicate successivamente.
- Il workflow Code quality run 1752 è in esecuzione al momento di questo aggiornamento.
- Build e test funzionali end-to-end non sono ancora dichiarati superati.
- Nessun deploy di produzione è dichiarato completato in questa fase.

### Limiti da mantenere espliciti
- Il ranking iTunes è solo un proxy per la difficoltà, non una metrica ufficiale di popolarità.
- Le anteprime iTunes possono non essere disponibili o non durare esattamente 30 secondi; il player usa il seek casuale solo se supportato.
- Le etichette Top Fan “Top x%” rappresentano fasce normalizzate del punteggio della singola partita, non percentili statistici della base utenti.

- Aggiunta migrazione di normalizzazione Top Fan per domanda: il punteggio percentuale tiene conto dei timer realmente attivi nelle domande e per artista.


## Aggiornamento 6 dicembre 2026 — Soundcheck in produzione

### Implementazione applicativa
- Aggiunta la sezione Soundcheck alla navigazione desktop e mobile e la pagina hub con le modalità Guess the Song e Top Fan.
- Realizzata l'interfaccia responsive per configurazione, partita, lobby, reveal, risultati, statistiche e collezione badge.
- Guess the Song: categorie predefinite e personalizzabili, filtri artista/genere/lingua, playlist/tema testuale, numero domande 5–50, difficoltà e timer configurabili.
- Top Fan: ricerca artisti nel catalogo iTunes già integrato, selezione multipla, artisti popolari e scelta casuale; discografia disponibile via catalogo esistente e domande distribuite equamente tra gli artisti selezionati.
- Le release distinte vengono mantenute come brani distinti quando il catalogo le identifica con ID differenti.
- Player anteprime con riascolti, limite di 30 secondi per riproduzione e seek casuale solo se supportato dal file/player.
- Punteggio calcolato lato server: punto base, bonus velocità, moltiplicatori combo, penalità errore e skip con toggle indipendenti.
- Multiplayer Battle Royale e Parallel Play, lobby interne a Renqd fino a 8 account approvati, avanzamento e classifica gestiti lato server; parità ex aequo.
- Persistenza risultati, record, generi selezionati, badge per artista e pagine personale/pubblica che rispettano la privacy del profilo.

### Database e sicurezza
- Migrazioni Soundcheck applicate al progetto Supabase Renqd il 6 dicembre 2026.
- Risultati, statistiche personali e generi preferiti conservati nello schema privato; RLS attiva e forzata; accesso tramite RPC che richiedono un account approvato.
- Verificata la presenza delle tabelle private `soundcheck_results`, `soundcheck_user_stats`, `soundcheck_favourite_genres` e delle RPC statistiche/profilo badge.

### Build e deployment
- Deployment Vercel Production completato con stato `READY` sul commit `6afa54f493f4f2fd03fcdf2c52b9c9741a26bea8` (6 dicembre 2026). Le due migrazioni di normalizzazione timer e completamento badge sono versionate nel repository e incluse nel deployment.
- URL di produzione: https://renqd.app/soundcheck. Alias di produzione: `renqd.app`, `www.renqd.app`, `renqd.vercel.app`.
- Build Next.js completata; compilazione, controllo TypeScript, generazione pagine e output route completati. Pipeline esplicita `npm run lint && npm run build`: ESLint con 0 errori (161 warning preesistenti/non bloccanti), TypeScript superato. Le route `/soundcheck`, `/profile/soundcheck`, `/u/[username]/soundcheck` e `/api/soundcheck` sono presenti nell'output di produzione.
- Il workflow GitHub Code quality aveva fallito nei run precedenti per errori ESLint; le correzioni sono state applicate sul ramo `main`. Il run successivo dovrà confermare il lint pulito.
- Il test end-to-end con account Renqd autenticato non è stato eseguibile da questo ambiente; la build non sostituisce il collaudo funzionale in sessione autenticata.

### Limiti noti da non nascondere
- iTunes Search/MusicBrainz non garantiscono un'anteprima per ogni brano o una durata esatta; vengono usati solo i brani per cui il catalogo fornisce un preview utilizzabile.
- L'ordine di ricerca iTunes è un proxy della popolarità, non un dato ufficiale di popolarità.
- Le fasce Top Fan non rappresentano percentili statistici reali rispetto agli altri utenti.


### Aggiornamento successivo al primo deploy — 6 dicembre 2026
- Il workflow Code quality #1756 sul commit `31e7f40061f8e66f3d38ba9c66173215f709eba4` è terminato con esito `success`.
- Dopo il commit distribuito `baac2956e10707d9a50cb101ee78c66217d7854a` sono stati aggiunti anche il riepilogo badge nel profilo pubblico e la normalizzazione Top Fan basata sui timer effettivi delle singole domande.
- Le relative migrazioni sono applicate a Supabase e versionate in `supabase/migrations`.
- Queste modifiche successive non sono ancora incluse nel deployment Production `baac2956`; è necessario un nuovo controllo Code quality sulla punta di `main` e un nuovo deploy Production.

- Migrazione `soundcheck_cancel_interrupted_sessions` applicata e versionata: heartbeat tramite `last_seen_at`, pulizia automatica dopo 90 secondi e cancellazione se l'organizzatore non è più attivo. Il client invia anche un'uscita best-effort su `pagehide`.


## 2026-12-06 — Soundcheck: hardening finale

- Aggiunti 8 achievement speciali (Perfect Score, No Mistakes, Speed Demon, Discography Master, Streak Master, Ultimate Fan, First Challenge, Artist Collector) e visualizzazione locked/unlocked nella collezione personale e pubblica.
- La percentuale Top Fan durante la partita è provvisoria e si normalizza sulle domande affrontate; il risultato finale considera l'intero set.
- Le risposte registrano lato server timer e bonus velocità, necessari per verificare Speed Demon.
- La creazione delle sessioni è riservata a una RPC service-role-only. Verifica SQL: `authenticated_can_create=false`, `anon_can_create=false`, `service_role_can_create=true`.
- Tutte le tabelle Soundcheck nello schema privato hanno RLS attiva e forzata; non sono concesse letture/scritture dirette ai ruoli anon/authenticated, l'accesso passa dalle RPC.
- Il cleanup inattività dopo 90 secondi e l'uscita best-effort su `pagehide` gestiscono le partite interrotte.
- Migrazioni Soundcheck registrate su Supabase e corrispondenti file presenti in `supabase/migrations` con versioni allineate.
- Code quality run #1808 sul commit `08f8222703d0372928a212a7b17eecb67252fc98`: TypeScript, ESLint e build Production completati con esito success. Run #1809 sul commit `a172e2534d315ddf2439001802141d0d4a25e290`: TypeScript superato, ESLint/build in corso al momento dell'aggiornamento.
- Production: il deployment del commit `a172e25` è stato completato con stato `READY`; alias `renqd.app`, `www.renqd.app` e `renqd.vercel.app` assegnati.
- Il test end-to-end con account Renqd autenticato non è stato eseguito da questo ambiente.


## Aggiornamento 6 dicembre 2026 — Redesign Soundcheck

### Interventi applicativi su main
- components/soundcheck/experience.tsx: sostituita la struttura visiva delle schermate hub, scelta modalità, configurazione, lobby, gameplay e risultati con una nuova esperienza editoriale chiara; la logica di gioco e le chiamate API preesistenti sono state mantenute.
- app/(platform)/soundcheck.css: rimpiazzato il precedente sistema visuale dark con un design system chiaro, palette calda, superfici bianche, card editoriali, illustrazioni CSS, layout responsive e stati interattivi coerenti.
- app/(platform)/home/page.tsx: aggiunto un banner Soundcheck evidente, con accesso diretto alla modalità.
- components/platform-shell.tsx: rimosso Soundcheck dalla sola navigazione mobile; il collegamento desktop resta disponibile.
- app/(platform)/platform.css: aggiornato il numero di colonne della barra mobile da sei a cinque.

### Verifiche e rilascio
- Le modifiche sono state inviate direttamente a main, come previsto dalle regole del progetto.
- GitHub Actions Code quality sul commit 6c3850a64a1b48954e21730242f28a48ced1efe7 è stata avviata; esito da verificare.
- Il deployment Production non è ancora dichiarato completato in questo aggiornamento.
- Non è stato eseguito un collaudo visivo manuale su dispositivi fisici; la build/CI non sostituisce la verifica responsive autenticata.


## Aggiornamento finale 6 dicembre 2026 — Soundcheck Production

### Funzionalità incluse
- Guess the Song e Top Fan con configurazione dedicata, categorie predefinite/personalizzate, filtri artista/genere/lingua, ricerca artisti, numero domande personalizzato e sfide salvabili.
- Top Fan: discografia disponibile tramite iTunes Search + MusicBrainz, distribuzione equa delle domande tra artisti selezionati e filtro attivabile per includere/escludere featuring e collaborazioni.
- Player anteprime con riascolti illimitati, limite effettivo di 30 secondi e partenza casuale solo se il file/player supporta il seek.
- Percentuale Top Fan provvisoria mostrata durante la partita e consolidata sul set completo a fine match; le etichette Top x% sono fasce di prestazione del punteggio personale, non percentili statistici.
- Achievement permanenti: First Challenge, Perfect Score, Speed Demon, No Mistakes, Discography Master, Streak Master, Ultimate Fan e Artist Collector. Catalogo completo visibile nella collezione personale e pubblica.
- Lobby approvate fino a 8 giocatori, Battle Royale e Parallel Play, punteggi e stato gestiti lato server, parità ex aequo.
- Creazione sessione e generazione domande eseguite server-side tramite service-role RPC; l'API verifica prima l'utente autenticato e approvato. La chiave service-role resta solo in ambiente server.

### Database e migrazioni
- Migrazioni Soundcheck applicate a Supabase e versionate in `supabase/migrations`, incluse normalizzazione per timer, completamento badge, creazione sessione server-only, achievement e percentuale provvisoria.
- Tabelle di risultati, statistiche, generi preferiti, badge artista e achievement nello schema privato; RLS abilitata e forzata; lettura tramite RPC con controllo account approvato e privacy profilo.

### Verifiche e rilascio
- Pipeline esplicita `npm run lint && npm run build` superata sul commit applicativo `a172e2534d315ddf2439001802141d0d4a25e290`.
- ESLint: **0 errori**, 161 warning non bloccanti nel repository.
- Next.js: compilazione riuscita, TypeScript superato, build completata e route Soundcheck incluse nell'output.
- Vercel Production: deployment `dpl_6aXCbHvFVRJHUfPorz86Kdacsciv`, stato **READY**, commit `a172e25`; alias `https://renqd.app`, `https://www.renqd.app`, `https://renqd.vercel.app`.
- Runtime log scan error/fatal per il deployment: nessun log di errore trovato.
- Il collaudo end-to-end con account Renqd autenticato non è stato eseguibile da questo ambiente. Prima di considerare convalidati tutti i flussi reali occorre provare con un account approvato: creazione partita, preview audio, risposta/skip, completamento, lobby multiplayer e collezione badge. La build e il deploy sono riusciti, ma non sostituiscono questo test operativo.


### Chiusura verifica redesign — 6 dicembre 2026
- GitHub Actions Code quality run 47693279010 sul commit d09ebb60781f0f2d650aa9de1ad63ea2fea5d4d7: **success**. TypeScript, ESLint e Production build superati.
- Deployment Vercel Production dpl_FBSC6Wk6NmvihFARd4esx15mzY99: **READY**, commit d09ebb60781f0f2d650aa9de1ad63ea2fea5d4d7.
- Alias di produzione assegnati: renqd.app, www.renqd.app, renqd.vercel.app, renqd-opiteam.vercel.app, renqd-git-main-opiteam.vercel.app.
- Scansione runtime error/fatal sulla finestra di 15 minuti dopo il rilascio: nessun log trovato.
- La build conferma la presenza della route /soundcheck. Il test visivo manuale autenticato su dispositivi fisici non è stato eseguito da questo ambiente e resta il collaudo finale consigliato.


## Rilascio Production finale — 6 dicembre 2026

- **Production READY**: deployment `dpl_CMjjRKm71i9CLdesecaaW5wgCsUp`, commit `d09ebb60781f0f2d650aa9de1ad63ea2fea5d4d7`.
- Alias assegnati: `renqd.app`, `www.renqd.app`, `renqd.vercel.app`.
- GitHub Actions Code quality #1823 sullo stesso commit: TypeScript, ESLint e Production build tutti completati con esito `success`.
- La build Next.js include le route `/soundcheck`, `/profile/soundcheck` e `/u/[username]/soundcheck`.
- Il database Supabase contiene le migrazioni Soundcheck applicate e versionate nel repository; tutte le tabelle private Soundcheck hanno RLS attiva e forzata.
- La creazione delle sessioni e delle domande è server-only tramite service role; le RPC di gioco verificano account approvato e appartenenza alla sessione.
- **Verifica residua**: non è stato eseguito un test end-to-end interattivo con un account Renqd autenticato. La build e il rilascio sono riusciti, ma la prima partita reale (audio, lobby e sincronizzazione tra dispositivi) va ancora provata nell'app.


## 6 dicembre 2026 — Redesign Soundcheck integrato in Renqd
- Eliminata l'intestazione duplicata interna a Soundcheck: tutte le schermate usano esclusivamente la topbar e la shell native di Renqd.
- Ripensata l'intera esperienza visuale: hub, scelta modalità, configurazione, lobby, gameplay, risultati, stati vuoti, liste, badge e controlli.
- Nuova direzione: minimalismo musicale in modalità light, superfici chiare, tipografia pulita, accento verde misurato e artwork astratto, con una gerarchia ispirata ai player musicali contemporanei.
- Anche il banner Soundcheck in Home adotta lo stesso linguaggio visivo.
- Logica di gioco, catalogo, regole, API, protezioni server-side e modello di accesso non vengono modificati.


## 6 dicembre 2026 — Menu mobile premium, Home Soundcheck e inviti username

- La barra di navigazione mobile è stata riprogettata con trattamento glass/frosted, spaziatura più ampia, stato attivo verde e azione Crea distinta. Restano cinque destinazioni principali; Soundcheck rimane fuori dalla barra mobile secondo la decisione già registrata e si raggiunge dal banner Home.
- Il banner Soundcheck in Home è stato ridisegnato in chiave minimal: tipografia editoriale, palette verde musicale, disco astratto, waveform e CTA diretta.
- Nelle lobby Soundcheck il proprietario può cercare account approvati tramite prefisso username e inviare inviti. La sezione Inviti ricevuti nell'hub permette di accettare o rifiutare; accettando si entra nella lobby.
- Gli inviti pendenti riservano i posti nel limite di 8 giocatori. Gli inviti vengono annullati quando la lobby esce dallo stato LOBBY; l'ordine dei lock in risposta invito segue quello del ciclo di vita della lobby per evitare deadlock.
- Ricerca, invio, inbox e risposta rispettano i blocchi reciproci. La tabella privata `private.soundcheck_invites` ha RLS abilitata e forzata; le RPC controllano autenticazione, account approvato e permessi del proprietario.
- Migrazioni Supabase applicate e versionate: `20261206203430_soundcheck_user_invites`, `20261206203753_soundcheck_invite_block_visibility_guard`, `20261206204004_soundcheck_close_pending_invites`, `20261206204138_soundcheck_invite_lock_order_guard`.
- Verifiche database: tabella/RLS, quattro RPC, grant authenticated, guardia blocchi reciproci e trigger di chiusura verificati. La definizione della RPC di risposta è stata controllata dopo la correzione dell'ordine dei lock.
- GitHub Actions Code quality #47699015967 e #47699062612: TypeScript, ESLint e Production build **success**. La migrazione successiva di lock-order è stata applicata e verificata direttamente su Supabase. GitHub Actions Code quality #47699226985 sul commit `ab0bc2734de4889c22d4efca472c4489f891b7b5`: TypeScript, ESLint e Production build **success**.
- Resta da eseguire il collaudo end-to-end con due account Renqd approvati distinti: invio, ricezione, accettazione, ingresso in lobby e avvio partita.
