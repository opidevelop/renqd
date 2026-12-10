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
3. I ruoli e i privilegi devono essere verificati sul server. L'interfaccia può riflettere i permessi, ma non costituisce il controllo di sicurezza.
4. Le chiavi segrete e le credenziali private non devono essere incluse nel repository o nel bundle client.
5. Le tabelle che contengono dati riservati devono avere policy e privilegi coerenti con il modello di accesso; ogni nuova tabella deve essere valutata per RLS e accesso tramite API/RPC.
6. Le operazioni privilegiate e le modifiche sensibili devono essere tracciabili quando previsto dal modello amministrativo.

## 4. Integrità e ciclo di vita dei dati

1. Le modifiche allo schema Supabase devono essere rappresentate da migrazioni versionate in `supabase/migrations`.
2. Le operazioni che aggiornano più entità correlate devono essere atomiche quando la coerenza dei dati lo richiede.
3. Le cancellazioni, i ripristini e le modifiche irreversibili devono distinguere chiaramente tra operazioni recuperabili e definitive.
4. Lo storico dei dati deve essere preservato quando richiesto dalla funzionalità e non deve essere eliminato come effetto collaterale di normali aggiornamenti.
5. Prima di operazioni distruttive o di modifiche al database live occorre verificare dipendenze, permessi, migrazioni e impatto sui dati.

## 5. Qualità dell'interfaccia

1. La UI deve usare i token, i componenti e le convenzioni condivise del design system Renqd.
2. Le regole CSS globali devono essere limitate agli elementi realmente globali; gli stili specifici di card, pagine o funzionalità devono essere circoscritti ai rispettivi componenti.
3. Colori, superfici, tipografia, spaziature, stati interattivi e feedback devono risultare coerenti tra le aree.
4. Ogni modifica alla shell o ai fogli di stile condivisi richiede una verifica delle aree potenzialmente coinvolte.
5. Accessibilità, stati di caricamento, errori, stati vuoti e preferenze di movimento devono essere considerati parte dell'interfaccia, non rifiniture facoltative.

## 6. Regole di sviluppo e rilascio

1. Prima di modificare una funzionalità, verificare il codice e la configurazione esistenti: non dedurre lo stato dalla sola UI o da documentazione storica.
2. Distinguere sempre tra codice implementato, migrazione applicata, controlli automatici superati, deployment completato e test funzionale eseguito.
3. Non dichiarare una funzionalità completata sulla sola base della compilazione.
4. Le modifiche correlate vanno raggruppate e verificate come insieme, evitando rilasci frammentati non necessari.
5. Tutto lo sviluppo ordinario avviene direttamente sul branch `main`. È vietato creare o utilizzare branch aggiuntivi per sviluppare, provare o preparare modifiche. Non aprire pull request come passaggio ordinario del flusso.
6. Dopo l'implementazione e le verifiche, le modifiche approvate vanno salvate con commit e push su `main`, così da mantenere il lavoro versionato anche prima del deployment in produzione.
7. Il push su `main` non equivale all'autorizzazione al rilascio. Il deployment in produzione deve essere avviato soltanto dopo una conferma esplicita dell'utente, anche quando il push può attivare automaticamente pipeline o deployment Vercel: in tal caso occorre verificare e rispettare le protezioni/configurazioni disponibili, senza aggirarle.
8. Il flusso operativo vincolante è: (a) ricezione delle richieste; (b) analisi, progettazione e validazione con l'utente; (c) implementazione autonoma e raggruppata di tutte le modifiche validate, evitando interruzioni o richieste di conferma durante l'elaborazione salvo blocchi reali o decisioni mancanti; (d) controlli e verifica del diff; (e) commit e push su `main`; (f) comunicazione all'utente dell'esito e della prontezza per il deployment; (g) deployment in produzione solo dopo esplicita autorizzazione dell'utente.
9. L'obiettivo è ridurre i deployment non necessari raggruppando le modifiche correlate, senza sacrificare verifiche, sicurezza o possibilità di rollback.
10. **Ambiente di deployment predefinito:** quando l'utente chiede un "deploy" senza specificare l'ambiente, intende sempre il deployment in **produzione**. Non interpretare mai la parola "deploy" come richiesta di Preview.
11. **Preview solo su richiesta esplicita:** è vietato avviare, creare o distribuire deployment Preview, staging o ambienti equivalenti, salvo richiesta esplicita dell'utente per quello specifico ambiente. Non usare Preview come passaggio automatico o preliminare al deploy in produzione.
12. Non effettuare reset, clean, force-push o sovrascritture distruttive senza autorizzazione esplicita.
11. Le informazioni non verificate devono essere indicate come tali, con la verifica necessaria per chiuderle.



## 8. Navigazione mobile — 9 dicembre 2026

- **Ambito:** shell globale della piattaforma, esclusivamente viewport mobile (fino a 680px).
- **Decisione:** la navigazione mobile standard è composta da cinque controlli icon-only e in questo ordine: Home (`/home`), Scopri (`/explore`), selettore centrale dei mondi, Attività (`/inbox`), Profilo (`/profile`). Le icone non hanno etichette visibili; mantengono nomi accessibili tramite `aria-label` e titolo.
- **Selettore mondi:** il pulsante centrale con icona `+` apre e chiude un pannello visivamente integrato nella stessa dock e sovrapposto alla dock stessa. Il pannello mostra esclusivamente icone e nomi delle destinazioni, senza intestazioni o descrizioni. Offre Crea un Renq (`/create`), Pokémon (`/pokemon`), Drag Race (`/drag-race`) e Soundcheck (`/soundcheck`). Il `+` ruota con feedback di apertura; selezionare una destinazione chiude il pannello.
- **Perimetro delle rotte:** nuove pagine e nuove funzionalità non entrano automaticamente nella barra mobile. L'unica eccezione è la creazione di un nuovo mondo, che deve essere aggiunto al selettore centrale mediante aggiornamento esplicito di `worldNav`. Le pagine secondarie dei mondi non diventano voci autonome.
- **Posizionamento:** la dock è fissa al fondo della viewport, centrata, con rispetto della safe area; il livello visivo è superiore al contenuto applicativo e ai componenti flottanti ordinari. Il contenuto della pagina mantiene spazio inferiore per non essere coperto.
- **Feedback:** destinazione attiva evidenziata da una superficie morbida; pressione con scala breve; icone con micro-spostamento; apertura del selettore con transizione di elevazione/opacità; il pulsante centrale ruota di 45°. Le animazioni rispettano `prefers-reduced-motion`.
- **Coerenza visiva:** dock e pannello del selettore condividono una superficie bianca piena e lo stesso trattamento dei bordi; l'indicatore della destinazione attiva usa un solo accento arancione tenue. Le reference fornite il 9 dicembre 2026 definiscono la composizione e il trattamento dei controlli, non la palette.
- **Accessibilità:** ogni pulsante è raggiungibile da tastiera, ha nome accessibile, stato `aria-expanded`/`aria-current` e il selettore è chiudibile con Escape e click esterno.
- **Regola di manutenzione:** la navigazione mobile è centralizzata in `PlatformShell`; evitare nuovi menu paralleli o selettori CSS sovrapposti. La sidebar desktop resta indipendente.
- **Sostituzione:** questa decisione sostituisce le precedenti regole e le implementazioni del menu mobile a cinque/six voci con etichette testuali e pulsante Crea che naviga direttamente. Eventuali voci storiche non documentate non devono essere ricreate.

## 9. Gestione delle decisioni

Ogni nuova decisione registrata deve riportare:
- data di approvazione;
- ambito interessato;
- formulazione normativa chiara (cosa è richiesto o vietato);
- eventuali dipendenze o eccezioni;
- riferimento alla decisione precedente, se la sostituisce.

Non inserire qui cronologie di commit, risultati di build, elenchi di bug aperti o descrizioni dettagliate delle singole feature: appartengono a `PROJECT_STATUS.md` o alla documentazione tecnica dedicata.


## 10. Semantica di pubblicazione Renq — 10 dicembre 2026

- **Ambito:** creazione, condivisione, pagine pubbliche, raccolte, commenti, discovery, feed e attività dei Renq standard.
- `rankings.visibility` determina la presentazione dei risultati (`LIVE` oppure `REVEAL`); non rappresenta da solo il permesso di accesso pubblico.
- `settings.access` è il controllo esplicito pubblico/privato. Un Renq standard completato in modalità `LIVE` o `REVEAL` è condivisibile se l'accesso è pubblico, il profilo proprietario è pubblico e il contenuto non è nascosto o eliminato.
- Le sessioni multiplayer sono sempre private e con presentazione `REVEAL`, indipendentemente dai valori richiesti dal client.
- **Eccezione:** Pokémon Name 'Em All conserva il proprio contratto `LIVE`/`REVEAL`; `REVEAL` resta privato e non viene incluso nella pubblicazione sociale pubblica.
- Le API, le policy RLS e le funzioni SQL di discovery, feed e registrazione attività devono applicare la stessa distinzione. Le nuove scritture devono rifiutare valori non ammessi invece di interpretarli implicitamente come pubblici.

## 11. Se c'è un errore durante il push su GitHub:
La soluzione da riutilizzare per i prossimi lavori è questa: quando il push Git tradizionale si blocca, userò direttamente le API Git di GitHub già collegate a ChatGPT (create_blob → create_tree → create_commit → update_ref). Non serve autenticare nuovamente la CLI.
