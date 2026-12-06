# Renqd — Decisioni di progetto vincolanti

> **Documento da leggere integralmente prima di ogni intervento su Renqd.**
>
> Questo file raccoglie le decisioni esplicite dell'utente emerse nelle conversazioni di progetto. Non è una lista di suggerimenti: le regole qui riportate sono vincoli per analisi, codice, database, interfaccia e deployment.
>
> **Ultimo aggiornamento:** 6 dicembre 2026
> **Repository:** https://github.com/opidevelop/renqd
> **Branch operativo:** `main` esclusivamente

## 1. Regole inderogabili di lavoro

1. **Si lavora soltanto su `main`.** Non creare branch `develop`, branch temporanei, feature branch o branch di prova. Non spostare il lavoro su altri branch. Non creare branch Supabase o ambienti paralleli come scorciatoia senza richiesta esplicita.
2. Prima di modificare il codice, leggere questo documento e `PROJECT_STATUS.md`.
3. Rispettare l'ordine delle fasi concordato: Fase 2 Amministrazione → Fase 3 Database e conservazione → Fase 4 Esperienza Renqd → Fase 5 Profilo/cataloghi/collezioni → Fase 6 Rifinitura e test. Non saltare avanti autonomamente.
4. Controllare il codice attuale e le migrazioni prima di intervenire: non presumere che una funzione sia assente o difettosa solo perché non è evidente dall'interfaccia.
5. Distinguere sempre tra:
   - implementato nel repository;
   - presente nel database / configurato nei servizi;
   - build verificata;
   - deployment Production completato;
   - test funzionale effettivamente eseguito.
   Non dichiarare una funzione «completata» se è soltanto stata scritta.
6. Accumulare le modifiche correlate e fare deployment cumulativi, non un deployment dopo ogni piccolo cambiamento.
7. Non modificare impostazioni, integrazioni, dati o servizi esterni senza una ragione verificata e senza rispettare le decisioni qui riportate.
10. La visibilità del repository GitHub è distinta dall'accesso alla piattaforma. Al 18 novembre 2026 il repository risulta pubblico; non cambiarne la visibilità senza una decisione esplicita dell'utente.

## 2. Accesso, privacy e modello chiuso

1. **Renqd è una piattaforma completamente chiusa, accessibile solo dopo autenticazione.**
2. Qualunque visitatore non autenticato che tenta di aprire contenuti o pagine interne deve essere reindirizzato alla pagina di login.
3. Il requisito vale per tutte le aree, senza eccezioni: profili, pagine dei singoli Renq, collezioni/cartelle, classifiche, contenuti condivisi, Reveal e ogni altra pagina interna.
4. Le parole «pubblico», «privato», «Live» o «condividi» descrivono la visibilità o le autorizzazioni **all'interno della piattaforma**. Non autorizzano l'accesso anonimo dall'esterno e non trasformano Renqd in un sito pubblico.
5. Un utente autenticato deve comunque rispettare i permessi del contenuto, la visibilità del profilo/collezione e le regole di ruolo.
6. Le pagine protette devono verificare l'identità e, dove previsto, lo stato dell'account. Gli account non approvati, rifiutati o sospesi non devono ottenere accesso alle funzionalità riservate.
7. Non rimuovere guardie di autenticazione da layout, pagine o API per rendere una pagina «pubblica» senza una decisione esplicita dell'utente.
8. Le API devono applicare controlli di autenticazione, autorizzazione e proprietà delle risorse sul server. Nascondere un pulsante nel frontend non è un controllo di sicurezza.

## 3. Account, amministrazione e sicurezza

1. Il ciclo di vita degli account prevede approvazione e gestione amministrativa.
2. Sono previsti ruoli distinti, tra cui **OWNER** e **ADMIN**. Le operazioni privilegiate devono rispettare il ruolo; i privilegi riservati all'OWNER non vanno estesi automaticamente agli ADMIN.
3. Le azioni amministrative rilevanti devono lasciare una traccia nell'audit log. Lo storico di audit deve essere trattato come registro non modificabile dagli utenti ordinari.
4. Le funzionalità amministrative comprendono gestione utenti, ricerca/filtri, approvazione e rifiuto, sospensione/riattivazione, gestione ruoli e consultazione dello storico.
5. Le chiavi segrete non devono essere inserite nel repository, nel codice client o in variabili pubbliche. Le credenziali private restano nei rispettivi secret store.
6. Per Turnstile:
   - la Site Key è pubblica e può essere usata dal frontend;
   - la Secret Key resta esclusivamente nella configurazione server/Supabase;
   - il token CAPTCHA deve essere passato alle chiamate Auth pertinenti (accesso, registrazione e recupero password), non basta visualizzare il widget.
7. Per i servizi email, mantenere template HTML curati e coerenti con la grafica Renqd. Per ora usare il logo/wordmark attuale, sostituibile in seguito.
8. Non attribuire nel profilo i nomi dei servizi/API utilizzati, ma non rimuovere né alterare le integrazioni funzionanti (ad esempio Spotify, IGDB, TMDB e altri cataloghi).



### Decisioni amministrative approvate il 18 novembre 2026

9. Gerarchia dei ruoli: **OWNER > ADMIN > MODERATOR > USER**. Ogni ruolo può gestire soltanto i livelli inferiori; ADMIN non può modificare, sospendere o riattivare account ADMIN. Le operazioni riservate all'OWNER restano esclusive.
10. **MODERATOR** è limitato alla moderazione dei contenuti. Nella versione attuale può intervenire esclusivamente sui Renq pubblicati dagli utenti: nascondere un Renq oppure spostarlo nel cestino (soft delete). Non può approvare, rifiutare, sospendere, riattivare o modificare account e profili. Le responsabilità di moderazione potranno essere estese quando saranno introdotti commenti e altre funzioni social.
11. La moderazione deve essere tracciata nell'audit log. Il Renq moderato con «Elimina» resta recuperabile dal cestino; non è una cancellazione definitiva.
12. **Solo OWNER può cancellare un account.** La cancellazione è completa e irreversibile: elimina l'utente da Auth e tutti i dati/contenuti collegati, inclusi tutti i Renq di ogni modalità, elementi, sessioni, revisioni, raccolte, commenti, like e altri dati personali associati. Gli eventuali record di audit da conservare devono essere anonimizzati. L'ultimo OWNER attivo non può essere eliminato.

13. Quando un MODERATOR nasconde un Renq, il contenuto diventa invisibile a tutti gli utenti ordinari, incluso il suo autore. Resta consultabile e gestibile esclusivamente da OWNER, ADMIN e MODERATOR. La visibilità nascosta è distinta dal cestino: il contenuto non viene eliminato e può essere reso nuovamente visibile.

## 4. Architettura dati e conservazione

1. Le modifiche ai dati devono rispettare le migrazioni versionate in `supabase/migrations`.
2. Le operazioni critiche che coinvolgono più record devono usare i meccanismi transazionali/RPC previsti, evitando aggiornamenti parziali.
3. L'eliminazione ordinaria di un Renq è un **soft delete**: il contenuto passa nel cestino e può essere ripristinato.
4. La cancellazione definitiva è un'azione separata, esplicita e non reversibile.
5. Le modifiche a un Renq pubblicato devono creare una revisione/storico prima di sovrascrivere lo stato precedente.
6. Non eliminare o sovrascrivere lo storico delle revisioni come effetto collaterale di una modifica ordinaria.
7. Non aggiungere funzioni di rollback/ripristino di una versione storica se non richieste: lo storico serve a documentare le modifiche, non a offrire automaticamente il ripristino delle versioni.
8. Non effettuare modifiche distruttive al database o alla produzione senza aver prima controllato migrazioni, dipendenze, permessi e impatto sui dati.

## 5. Esperienza generale e interfaccia

1. Renqd deve avere un'impostazione **app-first e mobile-oriented**. Il desktop è adattato alla stessa esperienza, non deve diventare il riferimento dominante.
2. La grafica deve essere coerente in tutta la webapp; il riferimento visivo approvato è Apple Music, reinterpretato per Renqd.
3. L'header globale deve restare fisso durante la navigazione e lo scroll.
4. Il logo/testo Renqd deve rimanere centrato nell'header; l'icona profilo resta nella posizione prevista e mostra la foto profilo, con fallback lettera **R**.
5. Le azioni che possono essere eseguite senza cambiare pagina devono usare aggiornamenti AJAX e mantenere il contesto dell'utente.
6. Le notifiche temporanee di successo/errore devono essere uniformi e comparire nella parte bassa dell'interfaccia.
7. Lo scroll non deve portare contenuti o controlli sotto l'header fisso. La richiesta di gestione globale automatica della posizione di scroll dopo ogni aggiornamento AJAX è **in pausa**: non introdurre una logica globale senza riaprire la decisione.
8. Il comando/pulsante «Torna a →» è stato corretto e l’utente ne ha confermato la risoluzione il 23 novembre 2026. Non riaprire la modifica.
9. Il campo «aggiungi elemento manualmente» deve restare nascosto finché non viene scelta una sottocategoria pertinente.
10. Nelle azioni standard usare «Annulla» e un'azione di salvataggio evidenziata in arancione, coerente con la UI.
11. Il primo posto deve avere un'evidenza arancione; i pari merito devono mostrare un badge coerente con la posizione effettiva in classifica.

## 6. Creazione e completamento dei Renq

1. Le tipologie di ranking condividono un flusso strutturale coerente.
2. Non deve esserci una pagina intermedia di conferma del ranking al termine del flusso.
3. Il completamento deve portare direttamente alla pagina del Renq pubblicato:
   - Classic: dopo la conferma finale;
   - Battle: dopo l'ultima scelta e la conferma conclusiva prevista;
   - Speed: allo scadere del timer o dopo la conferma prevista.
4. La pubblicazione automatica non deve impedire la modifica successiva.
5. **La pagina del Renq pubblicato è l'unico editor**: titolo, elementi, ordine, pari merito e contenuti modificabili devono essere gestiti lì, evitando editor concorrenti o pagine di conferma duplicate.
6. Le modifiche devono aggiornare il Renq corrente e generare uno storico delle revisioni.
7. La visibilità/accessibilità (ad esempio Live/privato) viene scelta nella fase prevista del flusso e non deve essere modificabile liberamente dopo l'avvio del ranking.
8. Il titolo deve essere proposto automaticamente in base alla categoria e al contenuto, ma deve restare modificabile:
   - album: «Artista - Album»;
   - discografia: «Artista - Discografia»;
   - artisti: «Artisti»;
   - per le altre categorie usare una denominazione pertinente al contenuto selezionato.
9. La copertina e le immagini devono poter essere selezionate tramite caricamento file oppure URL. Un URL non valido deve generare un errore prima del salvataggio.
10. L'anteprima audio deve essere globale e mutuamente esclusiva: avviare una nuova traccia interrompe quella precedente.

## 7. Battle Rank

1. Durante la Battle deve essere possibile tornare alla scelta precedente e correggerla fino alla conferma finale.
2. L'annullamento della scelta precedente e la ripetizione completa della Battle sono due funzioni distinte.
3. Dopo una Battle completata devono essere disponibili entrambe le possibilità:
   - modificare direttamente l'ordine/risultato senza rifare tutti i confronti;
   - ripetere la Battle da capo.
4. La ripetizione deve conservare la versione precedente nello storico prima di azzerare i risultati per la nuova sessione.
5. L'editor della classifica pubblicata deve consentire il riordino definitivo e i pari merito, con storico delle modifiche.

## 8. Speed Rank e Timed Rank

1. Speed Rank propone le durate rapide **30, 60 e 90 secondi**.
2. La durata predefinita è **60 secondi**.
3. È disponibile una durata personalizzata inserita in minuti; accettare soltanto numeri interi.
4. La modalità personalizzata deve restare selezionata quando si riapre/modifica una bozza con una durata non standard.
5. Timed Rank deve supportare il riordino drag-and-drop.
6. Drag-and-drop Timed: COMPLETATO il 23 novembre 2026. Implementazione `RenqSortableList` con pointer events e handle dedicato verificata nel codice e con build/type-check; la prova manuale su dispositivo fisico non è stata eseguita in questa sessione.

## 9. Selezione multipla e ordinamento

1. Dove è disponibile il drag-and-drop, deve essere disponibile anche la selezione multipla con **Ctrl** (e il corrispondente modificatore su Mac).
2. Selezione multipla mobile: COMPLETATA il 23 novembre 2026. Checkbox con target 22px mobile/20px desktop e `touch-action: manipulation`; verificata nel codice e nei controlli di build/type-check, senza prova manuale su dispositivo fisico in questa sessione.
3. In «I miei Renq», l'ordinamento predefinito è dal più recente al meno recente.
4. Sono disponibili anche:
   - dal meno recente al più recente;
   - titolo A–Z;
   - titolo Z–A.
5. L'ordinamento cronologico si basa sulla data di creazione del Renq, non sulla data dell'ultima modifica o del completamento.
6. L'ordinamento interno delle cartelle/collezioni deve essere modificabile.

## 10. Cestino e ripristino

1. «Elimina» sposta il Renq nel cestino senza cancellarlo definitivamente.
2. Il cestino deve consentire il ripristino di un singolo Renq.
3. Deve esistere «Ripristina tutto».
4. Deve esistere «Svuota cestino», con conferma esplicita.
5. Deve essere possibile eliminare definitivamente un singolo elemento, con conferma.
6. Il ripristino deve riportare il Renq nella posizione originale, non aggiungerlo arbitrariamente in fondo alla lista.
7. Le azioni devono aggiornare subito l'interfaccia e mostrare un feedback coerente, senza richiedere un refresh manuale.

## 11. Profilo e collezioni

1. Il profilo comprende i dati personali previsti (nome visualizzato, username, biografia, sito/località se presenti), foto profilo e copertina.
2. L'editor del profilo deve aprirsi direttamente nella sezione di modifica.
3. Dopo il salvataggio, l'editor si chiude e la pagina torna all'inizio per rendere visibili le modifiche.
4. Foto profilo e copertina devono supportare caricamento file e URL.
5. Foto profilo e copertina devono supportare posizionamento, centratura, zoom e ripristino della posizione predefinita.
6. La foto profilo deve essere sincronizzata in tutte le posizioni dell'app, incluso l'header globale; in assenza di foto usare la lettera «R».
7. Le collezioni/cartelle devono essere modificabili dopo la creazione: titolo, descrizione, banner, visibilità, appartenenza dei Renq e ordine interno.
8. Deve essere possibile aggiungere, rimuovere e riordinare i Renq all'interno di una collezione.
9. La visibilità delle collezioni e dei profili resta soggetta al modello chiuso: nessun contenuto è accessibile a utenti anonimi.

## 12. Cataloghi musicali e discografie

1. Per una discografia l'utente deve poter scegliere tra:
   - **Album**: classifica delle pubblicazioni;
   - **Brani/Tracks**: elenco dei brani presenti nelle pubblicazioni.
2. In modalità brani includere Album, EP, deluxe e riedizioni, nei limiti documentati dai cataloghi sorgente.
3. Se lo stesso brano compare in più album/edizioni, mantenere le occorrenze distinte perché appartengono a pubblicazioni diverse.
4. Quando esistono occorrenze duplicate dello stesso brano, una copia deve partire selezionata e le altre copie duplicate devono partire deselezionate. L'utente può modificare manualmente la selezione.
5. Il comportamento deve essere coerente per tutti i tipi di ranking che utilizzano il catalogo.
6. Non dichiarare una discografia completa se il provider ha applicato un limite o restituito risultati parziali: segnalare il limite o usare una fonte alternativa verificabile.

## 13. Reveal, medaglie e cronologia

1. Le medaglie devono avere lo stesso aspetto e la stessa logica in tutte le viste; usare la pagina del Renq pubblicato come riferimento.
2. Reveal deve riflettere le modifiche apportate al ranking.
3. Le modifiche al Reveal non devono mostrare ai visitatori un «Reveal aggiornato» o uno storico delle versioni del Reveal.
4. Lo storico delle modifiche del ranking può essere consultato come cronologia, ma non deve esporre una cronologia pubblica delle versioni Reveal.
5. Il Reveal deve restare coerente con la classifica salvata e con i dati aggiornati.

## 14. Email e servizi esterni

1. I template email devono avere una grafica curata e coerente con la piattaforma; temporaneamente usare la scritta/logo attuale «renqd.».
2. I template devono mantenere intatti i placeholder richiesti da Supabase (ad esempio `{{ .ConfirmationURL }}`, `{{ .Token }}`, `{{ .NewEmail }}`) e non compromettere i flussi di autenticazione.
3. Resend è il servizio previsto per l'invio email applicativo; la configurazione delle chiavi e del mittente deve essere verificata negli ambienti prima di considerare attivo l'invio.
4. Non confondere il fatto che il codice invii una richiesta con la prova che un messaggio sia stato effettivamente consegnato.

## 15. Riferimenti e gestione di questo documento

- Questo documento è la fonte di riferimento per le decisioni stabili.
- `PROJECT_STATUS.md` descrive lo stato tecnico corrente e può cambiare frequentemente; non sostituisce le decisioni qui contenute.
- Aggiornare questo file quando l'utente approva una nuova decisione o modifica esplicitamente una decisione esistente.
- Le decisioni esplicitamente superate, duplicate/accorpate o rimosse sono conservate in `PROJECT_DECISIONS_ARCHIVE.md`, con motivazione e riferimento alla decisione sostitutiva. Le decisioni ancora attive restano qui anche se storiche.

14. La console MODERATOR deve mostrare **tutti i Renq pubblicati**, non soltanto quelli segnalati. Deve inoltre offrire un filtro dedicato alle segnalazioni ricevute, così da distinguere la coda delle segnalazioni dalla consultazione generale dei contenuti.
15. Quando un MODERATOR nasconde o sposta nel cestino un Renq per cui esistono segnalazioni aperte, tali segnalazioni devono essere **chiuse automaticamente come risolte**. La risoluzione deve essere coerente e atomica con l'operazione di moderazione, e lasciare traccia nell'audit log.
16. Nella console MODERATOR, l'elenco generale deve includere tutti i Renq pubblicati, compresi quelli nascosti. I Renq nel cestino devono essere consultabili separatamente, tramite una sezione o un filtro distinto.


### Decisioni approvate il 18 novembre 2026 — dashboard e segnalazioni

17. Un utente approvato può inviare **una sola segnalazione per ciascun Renq**. Il vincolo vale anche dopo la chiusura della segnalazione: non è consentito inviarne una seconda sullo stesso Renq. La segnalazione è disponibile soltanto per contenuti pubblicati, Live, non nascosti e non cestinati, e non può essere inviata dall'autore.
18. L'accesso amministrativo e di moderazione confluisce in una **dashboard unica «Amministrazione»**, raggiungibile da `/admin`. OWNER e ADMIN dispongono sia delle funzioni amministrative sia di tutte le funzioni MODERATOR; MODERATOR accede soltanto alla sezione di moderazione. USER e account non approvati non accedono alla dashboard. Le autorizzazioni restano verificate lato server e database; la gerarchia OWNER > ADMIN > MODERATOR > USER e i privilegi esclusivi dell'OWNER restano invariati.


### Decisione approvata il 18 novembre 2026 — visibilità del cestino

19. Il cestino distingue l'eliminazione effettuata dall'autore da quella effettuata dalla moderazione, usando il campo `deleted_by` senza introdurre un ulteriore stato:
    - se il Renq viene cestinato dall'autore, resta visibile nel cestino personale dell'autore e può essere ripristinato dall'autore;
    - se il Renq viene cestinato da un MODERATOR, scompare anche dall'area dell'autore ed è accessibile e gestibile esclusivamente da OWNER, ADMIN e MODERATOR;
    - un Renq nascosto resta sempre invisibile agli utenti ordinari, autore compreso, ed è accessibile e gestibile esclusivamente dallo staff.
    Il ripristino dei contenuti cestinati dalla moderazione è gestito dallo staff tramite le RPC di moderazione; le RPC ordinarie dell'autore non possono ripristinarli o eliminarli definitivamente.

### Decisioni approvate il 18 novembre 2026 — Dashboard e cancellazione account

20. La voce di navigazione che conduce all'area amministrativa si chiama **«Dashboard»** in tutti i menu in cui viene mostrata. L'URL resta `/admin`; le sezioni interne e la gerarchia dei permessi non cambiano.
21. L'azione **«Elimina definitivamente»** deve essere disponibile sia nell'elenco degli account sia nella scheda del singolo account, ma soltanto a OWNER. La conferma richiede di digitare lo username esatto dell'account da eliminare. Non è possibile eliminare il proprio account né l'ultimo OWNER attivo. La cancellazione deve rimuovere anche i file personali dai bucket Storage e i dati/contenuti collegati; gli audit log da conservare devono essere anonimizzati e deve restare un evento di audit non identificativo della cancellazione.


## Decisioni UX e ordinamento approvate il 18 novembre 2026

1. Il pulsante **Accedi** mostra lo stato di caricamento e una rotellina **all'interno del pulsante**, senza overlay a pagina intera.
2. Nella ricerca musicale di album, la priorità è: **titolo album esatto → artista esatto → risultati parziali**.
3. Cambiando la modalità di una discografia tra Album e Brani, la ricerca precedente, i risultati e la selezione vengono azzerati; vale anche tornando da Brani ad Album.
4. La voce **Copertina personalizzata** viene rimossa integralmente dal flusso di creazione. La copertina si gestisce dopo la pubblicazione, nella pagina del Renq.
5. Durante la creazione/pubblicazione del Renq viene mostrata una barra di avanzamento, non soltanto una rotellina o un testo.
6. Le transizioni di pagina si applicano a **tutte le pagine interne** della piattaforma, mantenendo stabile l'header globale.
7. Quando si passa a un nuovo passaggio del builder, la vista scorre automaticamente all'inizio del passaggio, sia su mobile sia su desktop.
8. Il comando **Elimina Renq** non viene mostrato nella schermata iniziale di una Battle non ancora avviata; resta disponibile negli altri stati previsti.
9. La numerazione dei pari merito è **progressiva** e globale: ad esempio **1, 2, 2, 3**. Il successivo gruppo occupa la posizione immediatamente successiva, indipendentemente dal numero di elementi nel gruppo precedente. I gruppi ex aequo devono essere contigui nell'ordine finale; gruppi separati non condividono la posizione.
10. Le liste lunghe devono scorrere **all'interno del contenitore della lista**, mantenendo ferma la pagina circostante.



## Decisioni approvate — modalità Grade (18 novembre 2026)

1. **Grade è la quarta modalità** di Renqd, distinta da Renq, Battle Renq e Speed Renq. L'architettura delle modalità deve poter accogliere altre modalità future senza alterare i flussi esistenti.
2. Il voto è compreso tra **0 e 10**, inclusi, con al massimo **un decimale**. Il valore 0 è un voto valido e distinto dall'assenza di voto.
3. Le etichette supportano due criteri selezionabili: **posizione in classifica** oppure **intervallo di voto**. La copertura degli intervalli è facoltativa; gli elementi possono non avere etichetta.
4. La classifica è ordinata per voto decrescente. I voti uguali condividono la stessa posizione secondo la numerazione progressiva globale già adottata da Renqd.
5. L'ordine manuale è consentito esclusivamente all'interno dello stesso gruppo di pari merito; non modifica voto o posizione.
6. Il voto è sempre visibile accanto alla posizione. Le etichette si aggiornano dinamicamente quando cambiano voto, posizione o configurazione.
7. La media è mostrata in evidenza accanto al titolo nella pagina pubblicata, con una cifra decimale. Si calcola soltanto sugli elementi valutati.
8. Gli elementi senza voto restano in una sezione separata, senza posizione e senza etichetta. **È consentito pubblicare Grade anche se alcuni elementi non sono ancora valutati**; devono essere presenti almeno un elemento valutato e una classifica effettiva. Gli elementi non valutati restano separati anche dopo la pubblicazione e non entrano nella media.
9. La pagina pubblicata resta l'unico editor: è possibile modificare voti, ordine interno ai pari merito e configurazione delle etichette. Le modifiche aggiornano classifica, media e snapshot e generano una revisione.
10. L'introduzione di Grade non deve modificare il comportamento di Renq, Battle Renq o Speed Renq.

### Decisioni approvate il 18 novembre 2026 — rifinitura modalità Grade
- Nella configurazione Grade deve essere possibile aggiungere e rimuovere liberamente le etichette, sia durante la creazione sia nell'editor del Renq pubblicato.
- I nomi iniziali delle quattro etichette sono **Win**, **High**, **Safe** e **Low**; i nomi restano modificabili.
- Le etichette devono avere una presentazione visiva più riconoscibile e giocosa nella pagina del Renq e nel Reveal, mantenendo il colore configurato.
- La nota sulla pubblicazione parziale deve essere visivamente distanziata dal pulsante di pubblicazione.
- Le liste lunghe di elementi/risultati devono essere contenute in aree con scroll interno, senza aumentare inutilmente l'altezza complessiva della pagina.
- Il badge di modalità Grade nelle card del profilo e negli elenchi personali deve mostrare **Grade**, non il fallback generico «Renq».
- Il limite artificiale di 100 elementi per singolo Renq è stato rimosso: non va reintrodotto nell'interfaccia, nelle API o nel database. Eventuali limiti tecnici o dei cataloghi sorgente vanno gestiti separatamente e non confusi con un limite della classifica.


### Decisione approvata il 18 novembre 2026 — rimozione limite elementi per Renq
- Non deve esistere un limite artificiale di 100 elementi per un singolo Renq, indipendentemente dalla modalità (Renq, Battle Renq, Speed Renq o Grade).
- La creazione, la modifica, l'ordinamento e la pubblicazione devono accettare classifiche con più di 100 elementi.
- Il limite deve essere rimosso in tutti i livelli coinvolti: interfaccia, API, funzioni RPC e vincoli del database.
- Le etichette Grade basate sulla posizione devono poter coprire anche posizioni successive alla 100.
- I limiti di un catalogo esterno o della piattaforma di trasporto sono distinti dal limite applicativo della classifica e devono essere dichiarati/gestiti separatamente.


## Decisioni approvate — Appunti, anteprima discografia e ruota (19 novembre 2026)

### Appunti
- Introdurre un'area Appunti con cartelle annidabili e documenti modificabili con editor ricco, schede interne, salvataggio automatico e sincronizzazione in tempo reale.
- Ogni documento può contenere fino a 30 schede interne; le schede vengono salvate e sincronizzate insieme al documento.
- Consentire esportazione dei documenti in PDF e Word.
- Consentire inviti a collaborare su una singola cartella o su un singolo documento. Gli inviti sono notificati nell'area «Attività» e l'accesso decorre soltanto dopo accettazione.
- La condivisione di una cartella comprende automaticamente documenti e sottocartelle esistenti e futuri.
- Il proprietario può modificare, eliminare e gestire gli inviti. Il collaboratore può modificare i contenuti condivisi, ma non eliminare la cartella originale né revocare gli accessi degli altri collaboratori.
- OWNER di piattaforma può consultare tutti gli Appunti senza diventare automaticamente collaboratore; se invitato e accetta, può modificare i contenuti condivisi come collaboratore, senza acquisire la gestione della cartella originale o degli inviti altrui.
### Anteprima musicale
- Nella selezione dei brani della discografia deve essere disponibile la stessa anteprima audio già utilizzata nella visualizzazione delle classifiche album.
- Riutilizzare i metadati preview già disponibili e mantenere un solo audio attivo globalmente; non introdurre un sistema audio parallelo.
### Ruota
- Aggiungere nel builder un pannello flottante, spostabile e ridimensionabile, per organizzare uno spazio di lavoro e sorteggiare elementi.
- Gli elementi, i colori e i risultati della ruota sono temporanei e non vengono salvati nel database.
- La ruota permette aggiunta/rimozione elementi, colori assegnati o casuali, animazione di estrazione, evidenza del vincitore e coriandoli; suoni di rotazione/vincita attivabili o disattivabili.
- Prevedere l'opzione per rimuovere il vincitore dalla ruota dopo l'estrazione.
- Il multiplayer ranking resta rinviato fino al collaudo di queste funzionalità.


## Decisioni approvate — rifinitura Appunti (19 novembre 2026)

- Cartelle e documenti devono avere feedback di interazione evidente: cursore pointer, hover e transizioni leggere, rispettando `prefers-reduced-motion`.
- Il modulo di creazione cartelle deve essere ridisegnato in modo coerente e leggibile.
- L'editor deve supportare formattazione avanzata, inclusi colori del testo, evidenziazione e tabelle, mantenendo autosalvataggio, sincronizzazione e sanitizzazione server/database.
- Cartelle e documenti possono avere tag. I tag assegnati a una cartella sono ereditati da tutte le sottocartelle e dai documenti discendenti; ogni documento può inoltre avere tag propri.
- La sezione «I tuoi tag» compare sotto «Le tue cartelle» e filtra i contenuti accessibili all'utente, senza esporre nomi o contenuti di risorse non accessibili.


## Decisioni approvate — multiplayer competitivo (19 novembre 2026)

- Allo scadere del timer competitivo il creatore decide se procedere al Reveal oppure concedere altro tempo.
- Le modifiche proposte alla classifica finale competitiva richiedono l'approvazione di tutti i partecipanti proprietari, incluso il proponente.
- Un solo rifiuto respinge la proposta di modifica.

## Decisioni approvate — multiplayer, messaggistica e social (19 novembre 2026)

### Multiplayer
- Modalità Collaborativa: tutti contribuiscono alla stessa classifica condivisa, con modifiche sincronizzate in tempo reale; tutti possono modificare tutto.
- Modalità Competitiva: ciascun partecipante crea la propria classifica individuale, invisibile agli altri. Durante la sessione gli altri vedono soltanto lo stato Non iniziato, In corso o Finito.
- La modalità è comune a tutti e la tipologia di ranking deve essere la stessa per tutti i partecipanti.
- Massimo 8 persone totali, creatore incluso. Inviti singoli, multipli e tramite link revocabile.
- Il creatore imposta la durata. Alla scadenza decide se procedere al Reveal o concedere altro tempo. Il Reveal è unico, simultaneo e identico per tutti i partecipanti e per tutte e quattro le tipologie.
- Chi abbandona resta nella sessione fino alla chiusura ma risulta incompleto. Chiusura automatica quando tutti completano oppure anticipata dal creatore. Gli incompleti sono esclusi dalla fusione; il risultato è condiviso tra chi completa.
- Fusione: Classic con Borda e numero di primi posti; Battle con numero di vittorie; Speed con posizione media; Grade con ex aequo.
- Dopo la pubblicazione tutti i partecipanti proprietari possono proporre modifiche. Ogni proposta richiede l'approvazione di tutti, incluso il proponente; un solo rifiuto la respinge.

### Messaggistica diretta
- Richiesta di messaggio consentita a chiunque; il destinatario la riceve in Attività e può accettare o rifiutare.
- Dopo l'accettazione si apre la conversazione privata in Messaggi con aggiornamento in tempo reale.
- Il rifiuto applica un cooldown unilaterale di 30 giorni al mittente verso lo stesso destinatario. Il destinatario può comunque inviare una richiesta al mittente in qualsiasi momento.
- Chat completa: testo, emoji, reazioni, risposte, modifica e cancellazione dei messaggi e conferme di lettura.
- Inbox unica con sezioni Messaggi e Attività, contatori non letti e realtime.

### Social e Scopri
- La relazione sociale usa esclusivamente Follow, senza una categoria separata Amici.
- Follow/unfollow, richieste per profili privati e distinzione tra follower e seguiti.
- Feed delle attività pubbliche degli utenti seguiti, personalizzabile per tipologia di attività.
- Scopri con ricerca globale e suggerimenti basati su follow, interessi e attività.

## Decisione aggiornata — collaudo unico a sviluppo completo (19 novembre 2026)

L'utente ha richiesto esplicitamente di completare tutte le modifiche pianificate, incluso il multiplayer, prima di svolgere il collaudo manuale dell'interfaccia. Il collaudo end-to-end guidato dall'utente sarà quindi **un'unica sessione finale**, dopo che tutte le funzionalità previste saranno implementate.

Questa decisione aggiorna e sostituisce esclusivamente il precedente vincolo di sequenza che subordinava l'avvio del multiplayer al collaudo manuale di Appunti, anteprima discografia e ruota. Tali funzionalità restano nel perimetro del collaudo finale insieme a tutte le nuove funzionalità.

Restano obbligatori durante lo sviluppo:
- verifiche automatiche CI (TypeScript, ESLint e Production Build);
- audit del codice, delle migrazioni e dello schema live;
- test SQL transazionali e verifica di RLS, RPC, Storage e Realtime;
- correzione dei problemi rilevati prima di proseguire;
- nessun deploy Production intermedio; un solo rilascio cumulativo dopo completamento e collaudo finale.

La decisione non modifica le specifiche funzionali già approvate per multiplayer, social, Follow e messaggistica, né autorizza a dichiarare collaudata una funzionalità prima della sessione finale.


## Decisioni approvate — navigazione e flussi Renq (19 novembre 2026)

- Sidebar desktop e header globale devono restare fissi; durante lo scroll si muove soltanto l'area del contenuto. Su mobile l'header resta fermo e scorre soltanto il contenuto.
- La navigazione inferiore mobile contiene sempre e soltanto cinque voci, in quest'ordine: **Home, Scopri, Crea, Attività, Profilo**.
- La voce Appunti non compare nella navigazione inferiore mobile; soltanto su mobile è disponibile nel menu a discesa aperto dall'avatar nell'header del profilo. Su desktop Appunti resta nella navigazione laterale.
- Feed non è una pagina autonoma: tutte le sue attività, i filtri e il caricamento progressivo fanno parte di Scopri. Il percorso storico /feed reindirizza a /explore.
- La ruota temporanea si chiama **Wheel**. Su mobile il launcher mostra soltanto l'emoji 🎲, senza testo o icona aggiuntiva.
- Durante la creazione di un Renq, in tutte le modalità individuali, l'azione è **Annulla Renq**, posizionata in fondo sotto il pulsante principale del passaggio. Non deve apparire un'azione «Elimina Renq» in cima alla schermata. L'annullamento usa il flusso dedicato di cancellazione della bozza, non la cancellazione definitiva.


### Decisioni approvate — rifinitura desktop, Scopri e multiplayer (19 novembre 2026)

- Desktop: header globale e sidebar restano fissi; lo scroll torna a essere quello naturale del documento e compare soltanto quando il contenuto supera l’altezza disponibile. Non deve esserci una scrollbar verticale permanente confinata al contenitore centrale. Su mobile resta fisso l’header e scorre il documento.
- Wheel: mantenere il launcher desktop con la presentazione già approvata; su mobile il launcher resta circolare con la sola emoji 🎲.
- Scopri: rimuovere integralmente i blocchi introduttivi «Trova il tuo prossimo mondo» ed «Esplora per categoria». La pagina diventa un layout a mosaico che distribuisce ricerca/suggerimenti e Feed nello spazio disponibile.
- Discografia/Brani: selezionare o deselezionare una traccia non deve provocare scroll automatico o riposizionamento della pagina. Lo scroll assistito resta riservato ai campi di testo e agli altri controlli che ne hanno effettiva necessità.
- Multiplayer: l’avvio della sessione deve propagarsi automaticamente a tutti i partecipanti senza richiedere «Aggiorna stato». Chi termina per primo resta nella lobby in attesa; al completamento dell’ultimo partecipante attivo il Reveal viene aperto automaticamente a tutti. Resta un pulsante grande di accesso al risultato come fallback.
- Multiplayer: Reveal è obbligatorio per tutte le sessioni. Non mostrare le scelte Live/Reveal né Pubblico/Privato; server e database devono impostare Reveal e visibilità privata, con accesso al risultato per i partecipanti secondo le regole della sessione.
- La scadenza del timer mantiene la decisione già approvata: il creatore può svelare oppure prorogare; la regola di Reveal automatico vale quando tutti i partecipanti attivi completano prima della scadenza.
- La lobby multiplayer deve avere una gerarchia visiva più curata e rendere immediatamente leggibili partecipanti, stati, timer e risultato pronto.


### Decisioni approvate — Wheel persistente, navigazione mobile e copertina lobby (19 novembre 2026)

- Wheel è una utility flottante dell’area autenticata: il launcher resta sempre ancorato al viewport in basso a destra, indipendentemente dallo scroll o dal cambio pagina. Il pannello resta spostabile/ridimensionabile e il suo contenuto rimane temporaneo.
- Il launcher desktop è un pulsante compatto con icona e testo allineati; la label non deve riutilizzare lo stile assoluto delle etichette disposte sulla ruota. Su mobile il launcher mostra esclusivamente 🎲.
- La Wheel deve restare disponibile nelle impostazioni di creazione e durante le esperienze di ranking/modifica; viene montata una sola volta nel guscio autenticato, non nelle singole pagine.
- La navigazione inferiore mobile deve rimanere fissata al bordo inferiore del viewport durante tutto lo scroll del contenuto.
- La lobby multiplayer mostra la copertina del contenuto rankato, usando prima la copertina caricata/selezionata, poi la copertina predefinita della categoria. La palette della copertina alimenta lo sfondo dinamico della lobby; in assenza di immagine resta un fallback grafico coerente.


### Decisione approvata — catalogo Reality TV (19 novembre 2026)

- In Film e serie è disponibile una tipologia autonoma **Reality TV**, distinta da Film, Serie TV, Registi, Attori e Creatori.
- La selezione offre due modalità graficamente coerenti con il selettore Album/Brani della Discografia: **Per reality** e **Per stagione**.
- Per stagione: si cerca il programma, si seleziona il reality, vengono mostrate le stagioni censite (es. Grande Fratello VIP 1, 2, …); scelta una stagione, gli elementi rankabili sono i partecipanti con nome e foto disponibili per quell'edizione.
- Per reality: si cerca e seleziona il programma; gli elementi rankabili sono i partecipanti raccolti da tutte le stagioni censite, deduplicati per identificativo persona e con foto disponibili.
- Il catalogo TMDB già integrato viene riutilizzato per ricerca programmi, stagioni e crediti/cast. La copertura dipende dai dati presenti nel provider; non dichiarare esaustivo un cast se il catalogo non lo documenta.
- La lista di partecipanti viene caricata dinamicamente e può essere rivista nel riepilogo prima di avviare il Renq.


### Decisione di implementazione — ancoraggio viewport Wheel (19 novembre 2026)

- Il launcher Wheel viene renderizzato tramite React portal direttamente in `document.body`, fuori dall'albero DOM del guscio applicativo. In questo modo nessun contenitore del layout, trasformazione CSS o espansione dinamica del contenuto può diventare il containing block del launcher: `position: fixed` resta riferito al viewport.
- Il pannello continua a mantenere il comportamento di apertura, trascinamento e ridimensionamento già esistente; la modifica riguarda il punto di montaggio DOM.


## Decisione aggiornata il 4 dicembre 2026 — fonti Reality TV e attribuzioni

Questa decisione sostituisce per Reality TV l'ordine delle fonti approvato il 19 novembre 2026.

- **Fandom è la fonte primaria del cast** per tutti i reality TV, italiani e internazionali, e per tutte le edizioni disponibili nelle community Fandom pertinenti. L'autorizzazione scritta all'accesso automatizzato è stata confermata dall'utente il 4 dicembre 2026 e riguarda anche le altre community Fandom, non soltanto Big Brother.
- La ricerca deve individuare il wiki/community Fandom pertinente al reality richiesto; non fissare l'intera categoria a un singolo dominio. Conservare per ogni partecipante provider, dominio, URL della pagina e identificativo canonico della persona.
- **Fandom è anche la fonte primaria delle fotografie**: per ogni concorrente recuperato, tentare prima la miniatura della pagina personale e poi i file immagine associati alla pagina/community, conservando URL e metadati disponibili. L'immagine deve essere collegata alla persona corretta e rispettare le condizioni di riutilizzo applicabili al file.
- Wikipedia e Wikimedia Commons sono fallback fotografici facoltativi, utilizzati soltanto quando Fandom non fornisce un'immagine affidabile e quando la corrispondenza d'identità e le condizioni di riutilizzo sono verificabili. Non sono passaggi obbligatori.
- Se non è possibile verificare una fotografia, lasciare l'immagine assente e usare il fallback grafico Renqd. Non usare TMDB per recuperare cast o foto dei concorrenti.
- **TMDB è escluso dall'intero flusso Reality TV**: ricerca del programma, indice delle stagioni, cast, crediti, locandine e immagini. Resta invariato per Film, Serie TV, Registi, Attori, Creatori e gli altri cataloghi per cui è previsto.
- **Per stagione** deve mostrare esclusivamente i partecipanti dell'edizione Fandom selezionata. **Per reality** deve raccogliere tutte le edizioni disponibili nel wiki pertinente, aggregare i partecipanti e deduplicarli per identità stabile, conservando le stagioni di partecipazione.
- Il recupero deve supportare community Fandom differenti, risolvere la community in base al reality e mantenere una configurazione esplicita/estensibile dei wiki autorizzati; non presumere che tutte le community condividano lo stesso schema di pagine.
- I dati importati devono conservare nei metadati provider e URL della pagina sorgente. La pagina `/attributions` resta il riferimento per fonti, licenze/condizioni e attribuzioni; deve descrivere distintamente i dati Fandom e le immagini Wikipedia/Commons.
- L'accesso a `/attributions` resta soggetto al modello chiuso di Renqd: autenticazione e account approvato. L'unico collegamento visibile resta la piccola icona informativa ⓘ nel footer della Home `/home`.
- Rispettare l'ambito, le condizioni, le attribuzioni, i limiti di richiesta e le altre clausole dell'autorizzazione scritta e delle policy/licenze applicabili a ciascuna community. L'autorizzazione dichiarata dall'utente non rende automaticamente riutilizzabili le immagini o i contenuti multimediali Fandom.


### Chiarimento approvato il 19 novembre 2026 — Reality TV per stagione
- Quando si seleziona una singola stagione, la fonte wiki deve essere una pagina riferita a quella specifica edizione/stagione. Non usare una pagina generica del programma come sostituto, perché riproporrebbe lo stesso elenco per tutte le stagioni.
- Se Wikipedia e Fandom non hanno una pagina stagionale identificabile e utilizzabile, usare il fallback TMDB già previsto, senza spacciare il cast generale per cast della stagione.
- Le richieste alle API wiki e la risposta `items` del catalogo non devono conservare cache stale che impediscano di vedere risultati aggiornati.


## 2026-11-23 — Visual identity refresh and synchronized multiplayer Reveal

- The uploaded Multiplayer Lobby reference image is the canonical visual reference for the platform refresh.
- Visual direction: warm ivory canvas, black editorial typography, Renqd orange accents, soft translucent surfaces, rounded cards, restrained shadows, subtle brand watermarking, fixed desktop sidebar and centered wordmark in the top bar. Existing navigation labels and order remain exact.
- Loading screen: Style 1, with the serpentina as the protagonist. Use the loading treatment on both initial loading and route transitions, and carry the motif subtly into section/hero surfaces.
- Multiplayer completion: finishing a ranking returns each participant to the lobby. Results do not publish automatically. Each participant with a FINISHED result confirms Reveal in the lobby; INCOMPLETE participants are excluded. The last confirmation schedules one shared reveal timestamp (4 seconds ahead), and all clients transition at that same timestamp.
- Multiplayer Reveal is a sequential, non-live presentation. Each placement compares every finished participant with display name, avatar and their individual position. Grade placements also show the fused arithmetic mean beside the placement; participant-level grades remain visible in the comparison.
- Keep the existing route structure, session modes, invitations, ranking mechanics and navigation intact.
- Original brand SVG files were not present in the current repository or current attachments. A CSS/inline-SVG fallback is used temporarily; replace it with the original supplied assets when they are re-uploaded.


## 2026-11-23 — Approvazione e integrazione degli asset SVG ufficiali

- L'utente ha fornito lo ZIP definitivo con `r logo black.svg`, `renqd logo.svg`, `stellina simbolo.svg` e `serpentina podio elemento.svg`.
- Il wordmark originale conferma il colore ufficiale della stellina `#FF7900`; nel pittogramma separato la R resta nera e la stellina viene colorata `#FF7900`.
- Gli SVG sono conservati in `public/brand/` con viewBox rifilati ai contenuti per evitare spazi vuoti: `r-logo.svg`, `renqd-logo.svg`, `stellina.svg`, `serpentina-podio.svg`.
- `app/icon.svg` usa il pittogramma ufficiale rifilato, con R nera e stellina arancione.
- Sidebar desktop: pittogramma ufficiale centrato sopra la navigazione, senza modificare ordine e struttura delle voci. Header: wordmark SVG ufficiale centrato. Loading Style 1: serpentina SVG ufficiale protagonista e stellina ufficiale come accento.
- Gli asset decorativi restano disponibili per l'uso coerente nelle altre superfici della piattaforma.


## 2026-11-23 — Reference grafica canonica della piattaforma

- La reference grafica approvata dall'utente è conservata in `docs/design/renqd-visual-reference.jpg`. È l'immagine della Lobby Multiplayer allegata nella conversazione del 23 novembre 2026; non va confusa con la seconda immagine allegata successivamente per la specifica copertina multiplayer.
- Questa immagine è il riferimento visivo canonico e permanente per l'intera piattaforma. Ogni decisione grafica su pagine, componenti, sezioni, card, modali, navigazione e schermate deve consultarla e seguirla il più possibile.
- La coerenza richiesta riguarda linguaggio visivo, palette, tipografia, gerarchia, spaziature, proporzioni, superfici, bordi, ombre, trasparenze, decorazioni e composizione. Non è sufficiente applicare soltanto colori simili.
- La serpentina ufficiale Renqd è parte integrante della brand identity e deve essere utilizzata in modo coerente nelle diverse superfici, senza sovraccaricare l'interfaccia.
- La reference non sostituisce le specifiche funzionali e non autorizza a modificarle. Ogni comportamento deve restare quello concordato, salvo richiesta esplicita dell'utente.


## 2026-11-23 — Follow-up UI refinements approved by user

- The authenticated desktop sidebar remains fixed, the global header remains sticky at the top, and only the document content scrolls. The floating Wheel remains attached to the viewport.
- The Notes tags area follows the complete folder area and the create-folder control.
- The Profile Followers/Following modal remains the current modal interaction and is centered in the viewport; opening it locks background scrolling without jumping the underlying profile.
- The Home Riprendi Renq area includes a Svuota tutto action. It requires confirmation and soft-deletes only the authenticated user's active DRAFT rankings; it does not hard-delete ranking records.
- Mobile Wheel keeps the orange Lucide dice control and hides the additional white emoji dice.
- The official pictogram SVG viewBox must include the full original path geometry so the lower part is never clipped in the sidebar or loading transition.
- Step 4 of music Album creation must display the currently selected album entity, not the first track from the previously loaded item list.
- Home, Explore and Activity follow the canonical docs/design/renqd-visual-reference.jpg direction while preserving existing data and interaction behavior.
- The multiplayer session card uses the same Renq cover image and cover positioning as the associated ranking.
- Battle algorithm changes are not approved yet. First provide a technical explanation of the three existing depth strategies and final ranking calculation, with examples; await a separate user decision before changing their behavior.

## 2026-11-23 — UI follow-up batch and brand identity usage

The user approved the following coordinated UI changes. They must preserve existing business logic, data permissions, role hierarchy and backend behavior unless a specific item below says otherwise.

1. **Home / Riprendi Renq:** keep approximately 30 px of separation between the creation hero and the resume section. Replace browser-native confirmation for «Svuota tutto» with an in-app confirmation dialog offering Annulla/Conferma and an in-app result notification. The existing soft-delete behavior remains unchanged; joined multiplayer sessions must not be deleted.
2. **Administration:** redesign the complete administration experience, including moderation, users/access, audit surfaces and account detail pages, using the canonical Renqd visual reference. Preserve all current actions, role restrictions and authorization behavior.
3. **Profile:** replace the «Collezioni» statistic with the number of profiles followed (Following). Clicking the statistic opens the existing followed-profiles modal. Before opening, scroll the app content container to bring the modal area into view; retain the modal's background-scroll lock.
4. **Explore / Scopri:** the «Segui la curiosità» presentation must use the official supplied serpentina and stellina assets rather than improvised marks.
5. **Desktop and tablet shell:** the sidebar must remain fixed to the viewport while the global header stays anchored at the top. Route-transition animation must not apply transforms to an ancestor of fixed shell elements.
6. **Multiplayer lobby cover:** only the actual cover inside the session heading is visible. The separate image used exclusively for dynamic palette extraction must remain visually hidden while still loading for sampling.

### Binding brand identity rule
- Functional interface icons remain normal functional icons (Lucide or the already-used equivalent); do not replace them with decorative brand marks.
- Decorative motifs across the application must use only the user's four original assets in `public/brand/`: `r-logo.svg`, `renqd-logo.svg`, `stellina.svg`, and `serpentina-podio.svg`.
- SVG path geometry and silhouettes are immutable. Color and opacity may be adjusted; rendering may be proportionally scaled and positioned for layout, without distorting or redrawing the shape.
- Do not introduce generated SVGs, substitute decorative glyphs/emoji, CSS-drawn logo shapes, or reconstructed versions of the official symbols.
- The rule applies across the broader application, not only the Explore hero.

No database migration, Supabase configuration change, role/permission change or external-service mutation is authorized by this UI batch.


## 2026-11-23 — UI regressions and approved restoration

The user approved the following corrections for the existing Renqd experience. Preserve current data, permissions, navigation and business logic except where explicitly stated:

1. Restore a consistent approved Renqd visual treatment for all in-app confirmation dialogs and transient notifications/toasts, not only the Home «Svuota tutto» action.
2. The «Segui la curiosità» Explore header must use only the official `public/brand/serpentina-podio.svg` and `public/brand/stellina.svg` assets as decorative motifs. Do not use improvised marks or broken inline image renderings.
3. Remove the redundant «Centro moderazione» hero card. Keep the Administration dashboard, Moderazione / Utenti e accessi navigation, Published / Reported / Trash views, and every existing moderation capability unchanged.
4. When changing the selected music album in the creation flow, update the automatically generated Renq title to the newly selected album. If the user manually edits the title, preserve that custom title instead of overwriting it.
5. Participant standings in multiplayer Reveal must resolve and display each participant's profile photo, with the existing initials/fallback behavior when no photo is available.
6. Use the published Renq header as the visual reference for the Multiplayer lobby session header. Provide the creator with a pencil action that opens the existing published Renq editor; do not introduce a parallel editor.
7. Explore's followed-activity layout must remain within the viewport on tablets. Keep two columns when sufficient width exists and stack them when the available width is insufficient; mobile remains single-column.

No database schema, migration, role, permission, authentication or external-service changes are authorized by this UI batch.


## Decisioni approvate — correzioni UI del 23 novembre 2026

- **Card Renq pubblicato:** ripristinare la presentazione precedentemente approvata, senza reinterpretarne struttura o gerarchia visiva. La copertina resta protagonista nella card del Renq pubblicato.
- **Lobby Multiplayer:** mantenere il tema dinamico della copertina per la palette della pagina, ma mostrare anche la copertina dentro la card della sessione, come thumbnail contenuta e con il punto focale salvato. Non trasformare la copertina della sessione in uno sfondo full-bleed della card. Il creatore dispone del collegamento a matita per aprire il Renq pubblicato e modificarlo.
- **Decorazioni:** usare esclusivamente gli SVG ufficiali forniti (r-logo.svg, renqd-logo.svg, stellina.svg, serpentina-podio.svg). I tracciati e le forme originali non vanno alterati; sono consentite variazioni di colore, opacità, dimensione, rotazione e posizione. Le icone funzionali restano icone funzionali e non sono soggette a questo vincolo.
- **Home:** mantenere 30 px di separazione tra la sezione «Crea un Renq» e «Riprendi Renq».
- **Conferme e notifiche:** le azioni di pulizia, incluso «Svuota tutto», usano conferme e feedback interni a Renqd; non usare finestre native del browser (window.confirm, window.alert o window.prompt).
- **Amministrazione:** ridisegnare la dashboard Admin senza alterare gerarchia dei ruoli, autorizzazioni, RPC o audit.
- **Profilo:** mostrare «Following» al posto di «Collezioni» come statistica; il click apre il modal dei profili seguiti e porta il contenuto in una posizione che renda il modal raggiungibile. Alla chiusura ripristinare lo scroll.
- **Sidebar:** la sidebar desktop resta fissa. Le animazioni di transizione delle route non devono applicare transform al contenitore che può diventare containing block degli elementi fixed.
- **Scopri:** la griglia di suggerimenti e attività dei seguiti deve rientrare nel viewport anche su tablet; quando lo spazio non basta le colonne si impilano.
- **Altre correzioni approvate nello stesso gruppo:** rimuovere l'intestazione ridondante «Centro moderazione», aggiornare automaticamente il titolo Album quando cambia l'album selezionato e mostrare le foto profilo dei partecipanti sia nella pagina Renq pubblicata sia nella lobby.


### Decisioni approvate il 24 novembre 2026 — card, Attività e Appunti

1. **Card dei Renq pubblicati e Lobby Multiplayer:** ricostruire dalla cronologia Git la versione grafica di riferimento della card pubblicata, perché l'utente non è in grado di indicare uno specifico commit. Il recupero deve essere fedele alla versione effettivamente approvata, senza reinterpretazioni grafiche arbitrarie. La card della Lobby Multiplayer deve poi essere uniformata al linguaggio visivo della card pubblicata, preservando le funzionalità multiplayer già approvate e le decisioni pregresse sulla copertina contenuta nella card.
2. **Elenchi in Appunti:** gli elenchi puntati e numerati devono comportarsi come negli editor di testo standard: comandi dedicati nella barra strumenti, prosecuzione automatica dell'elenco con Invio, doppio Invio per uscire dall'elenco e Tab/Shift+Tab per creare o ridurre un sottoelenco.
3. **Attività e notifiche:** le notifiche devono restare aggiornate senza richiedere un refresh manuale. Su mobile la pagina deve adottare una disposizione realmente mobile-friendly, evitando sovrapposizioni; le schede possono essere affiancate soltanto se la leggibilità e l'organizzazione restano adeguate.
4. **Appunti condivisi:** le funzionalità della sezione Appunti devono essere operative. Le modifiche condivise devono propagarsi agli altri collaboratori dopo l'autosalvataggio, con sincronizzazione entro meno di 10 secondi. Va mantenuta la protezione contro la sovrascrittura delle modifiche concorrenti.
5. Per le richieste sopra elencate, le risposte dell'utente alle domande di chiarimento costituiscono approvazione dei comportamenti descritti. Prima di modificare una singola funzionalità non ancora chiarita, chiedere una domanda specifica e attendere risposta.

### Autorizzazione operativa aggiornata il 24 novembre 2026 — push e rilascio

L'utente autorizza a effettuare direttamente i push necessari sul solo branch main, senza chiedere una nuova conferma per ogni push. L'autorizzazione comprende la consapevolezza che l'integrazione GitHub–Vercel può avviare automaticamente un deployment Production a ogni push su main. Continuano a valere le regole di rilascio cumulativo, verifica preventiva e distinzione tra build, deployment e collaudo funzionale. Questa autorizzazione non equivale ad autorizzazione a modificare Supabase, applicare migrazioni, alterare dati o cambiare servizi esterni: per tali operazioni restano necessari verifica e consenso specifici quando richiesti.


## Decisioni approvate — landing pubblica e aggiornamento UI del 24 novembre 2026

- La landing page alla root `/` è una delle poche pagine pubbliche di Renqd e deve restare accessibile anche senza autenticazione. È la porta d'ingresso per login, registrazione e recupero credenziali. Il redesign grafico non deve introdurre protezioni o redirect che impediscano ai visitatori non autenticati di raggiungerla.
- La grafica della landing e della pagina Login deve usare il wordmark SVG ufficiale `public/brand/renqd-logo.svg`.
- Le card di categoria (Musica, Videogiochi, Film e serie, Libri, Sport e Lista personalizzata) in Home e Crea possono essere ridisegnate solo visivamente: selezione, link, cataloghi, dati e logiche di creazione restano invariati.
- Loading: rimuovere il pittogramma R/stella statico e mantenere soltanto la stellina animata. La stellina deve conservare la posizione iniziale che aveva rispetto al pittogramma rimosso, senza una seconda stella visibile.
- Reveal: le immagini usate come sfondo delle slide devono essere una sola copia, senza ripetizione a mosaico, con dimensionamento `cover`.
- Commenti: ogni commento mostra il nome pubblico dell'autore e la sua immagine profilo Renqd; usare le iniziali solo come fallback quando non è disponibile una foto.
- Lobby Multiplayer: non mostrare il tag «In preparazione» quando la sessione è in stato LOBBY. Il creatore può modificare titolo e copertina direttamente dalla Lobby, tramite la matitina e senza navigare verso una route esterna.
- Queste modifiche non autorizzano interventi a schema Supabase, migrazioni, ruoli, permessi o servizi esterni.


### Nota di archivio — animazione stellina di caricamento
La prima proposta «Breathing Star + Morphing Star» è stata superata dalla revisione approvata il 24 novembre 2026. La formulazione storica completa è conservata in `PROJECT_DECISIONS_ARCHIVE.md`; fa fede esclusivamente la decisione sostitutiva riportata subito sotto.

### Decisione approvata il 24 novembre 2026 — animazione della stellina di caricamento (revisione)
La precedente combinazione «Breathing Star + Morphing Star» è superata dalla correzione approvata dall'utente:
- usare esclusivamente l'SVG originale `/brand/stellina.svg`, senza ridisegni, morphing, filtri, ombre o sfocature;
- dimensione fissa di circa 32 px, centrata su fondo avorio;
- animazione premium composta da una breve respirazione (leggera espansione e ritorno) seguita da una rotazione fluida e contenuta, con pausa tra i cicli;
- nessun rimbalzo, traslazione o deformazione; rispettare `prefers-reduced-motion`;
- restano invariati contenuto esclusivo della stellina e tempi/logica della transizione di pagina.


## Registro vincolante della macro-categoria Pokémon

- Fonte decisionale approvata: Renqd_Documento_passaggio_progettazione_Pokemon_aggiornato_24-11-2026_decisioni_1-134_NameEmAll_chiusa_Doku.md (Project Library).
- Specifica operativa: Renqd_Specifica_MacroCategoria_Pokemon_Handoff.docx (Project Library).
- Le decisioni 1–134 di Name ’Em All sono consolidate e chiuse: non devono essere riaperte, reinterpretate o sostituite da nuove proposte.
- Le decisioni già approvate sono requisiti vincolanti; le scelte tecniche residue sono delegate all'assistente, salvo ambiguità realmente bloccanti.
- Questo riferimento non introduce nuove decisioni e non modifica il contenuto del registro approvato.


## Decisioni approvate — rifiniture Pokémon del 25 novembre 2026

Le seguenti richieste sono nuove rifiniture esplicitamente richieste dall'utente. Non riaprono le decisioni 1–134 di Name ’Em All né modificano le regole di gioco già consolidate, salvo i default e i comportamenti UI qui elencati.

### Ultimate Favourite
1. Rimuovere la dicitura «Aggiungi alla matrice» da tutti i selettori; usare una microcopy neutra di selezione.
2. Le immagini Pokémon nel selettore devono essere mostrate a colori, senza filtri che le trasformino in silhouette nere.
3. «Preferito Gen.» è filtrato in base alle selezioni già presenti nei 18 tipi della stessa generazione. Non deve proporre specie non ancora scelte in quei tipi.
4. «Preferiti assoluti» è una scheda/tab separata dopo la Gen. IX. Ogni categoria mostra soltanto i Pokémon già selezionati in quella stessa categoria nelle generazioni; il Preferito assoluto globale può attingere alle selezioni già presenti nelle categorie delle nove generazioni.

### Name ’Em All
1. Mostrare i loghi ufficiali dei tipi nella selezione dei tipi.
2. La visualizzazione iniziale deve essere Poké Ball, non silhouette (Shadows disattivato).
3. Le descrizioni informative delle sezioni speciali devono avere una presentazione dedicata e gerarchia visiva più chiara, mantenendo invariato il significato.
4. Il numero Pokédex è visibile per default nella scheda; l'ordinamento iniziale della griglia è per numero Pokédex.
5. «Quanto tempo hai?» include «Illimitato», selezionato per default; restano disponibili le durate temporizzate e la durata personalizzata.
6. L'inserimento di un nome completo valido invia automaticamente la risposta dopo una breve pausa di digitazione; non è necessario premere Invio.
7. Il campo di inserimento resta sempre visibile e sticky durante lo scorrimento del catalogo. Non mostra suggerimenti, risultati di ricerca o stato «da scoprire». Dopo una scoperta riuscita il testo viene cancellato automaticamente.
8. Ogni scheda di generazione può essere compressa ed espansa indipendentemente.

### Comportamento tecnico dell'opzione Illimitato
- Il valore canonico server-side è `duration_seconds = 0`, con `deadline_at` e `remaining_seconds` null.
- Pause, ripresa e presenza multiplayer non devono creare una scadenza artificiale per le sessioni illimitate.
- Una partita illimitata si conclude al completamento del catalogo o tramite le azioni di uscita/terminazione già previste; non può scadere per timer.
- Il completamento al 100% senza aiuti resta idoneo al risultato perfetto anche in modalità illimitata.
- Nessuna modifica allo schema delle selezioni Ultimate Favourite o alle regole di assegnazione punti di Name ’Em All.


## Decisioni approvate — banner Pokémon, giochi quotidiani e landing pubblica (25 novembre 2026)

### Home e hub Pokémon
1. Il banner Pokémon nella Home autenticata mostra esclusivamente **Glaceon, Leafeon ed Espeon** e deve avere uno spazio visibile rispetto alla sezione «Cosa mettiamo in classifica».
2. Il banner della pagina `/pokemon` deve avere un trattamento grafico più curato e mostrare le stesse tre Eeveelutions: Glaceon, Leafeon ed Espeon.
3. Nelle card Doku e Connections dell'hub `/pokemon` deve comparire un tag «Fatto» o «Non fatto», basato esclusivamente sulla presenza del completamento giornaliero verificato nel registro Renqd. Non creare completamenti fittizi o basati sul semplice caricamento dell'iframe.

### Doku e Connections
1. Rimuovere integralmente il riquadro informativo che spiega che Renqd registra il completamento solo con un segnale tecnico attendibile.
2. Mantenere i giochi originali nei rispettivi iframe; non sostituirli con cloni o implementazioni autonome.
3. Non mostrare uno spinner/overlay di caricamento Renqd che possa coprire il contenuto del gioco esterno. Fornire un collegamento ben visibile per aprire il gioco originale in una nuova scheda come fallback.
4. Il caricamento dell'iframe non equivale al caricamento della griglia interattiva: non usarlo per segnare la sfida come completata.

### Landing pubblica
1. Ricostruire integralmente la landing `/` con una nuova gerarchia visiva editoriale, mantenendo accessibilità senza autenticazione e i percorsi Accedi/Registrati.
2. Usare il wordmark ufficiale `/brand/renqd-logo.svg`.
3. Inserire riferimenti testuali e di contenuto al mondo Pokémon, mantenendo chiara la natura di piattaforma di classifiche e confronto di passioni.
4. Non modificare il comportamento di redirect degli utenti autenticati verso `/home`, né i flussi di autenticazione.

### Limiti tecnici esterni
- PokeDoku e Pokennection sono servizi di terze parti incorporati via iframe. Renqd può controllare il contenitore e offrire l'apertura diretta, ma non può correggere il codice, gli script, le API o le policy di embedding dei domini originali.
- Se il gioco originale non inizializza la griglia in un iframe, l'apertura diretta sul dominio del provider è il fallback corretto; non aggirare CSP/X-Frame-Options né usare proxy per rimuovere tali protezioni.


## Decisioni approvate — rifinitura Name ’Em All (25 novembre 2026)

1. Nello step «Quanto tempo hai?» i cinque preset (Illimitato, 30, 60, 90 minuti e Custom) devono avere uguale larghezza e altezza e restare allineati su un'unica riga nei layout desktop; su schermi stretti è ammesso il riadattamento responsivo.
2. La lobby multiplayer Name ’Em All deve adottare il linguaggio visivo della lobby multiplayer Renq: intestazione ampia e morbida, superfici pulite, partecipanti e inviti chiaramente distinti, gerarchia e spaziature coerenti. Conservare integralmente azioni, stati, permessi e configurazione esistenti.
3. Dopo una risposta Pokémon valida registrata e dopo la cancellazione automatica del campo, il focus deve rimanere/ritornare immediatamente nell'input. L'utente deve poter digitare la risposta successiva senza cliccare di nuovo.
4. Il timer di Name ’Em All non deve concludere la partita prima della scadenza effettiva indicata da deadline_at. Il countdown client deve derivare dalla deadline assoluta quando disponibile, non da un valore remaining_seconds eventualmente obsoleto o nullo. Aggiungere una breve tolleranza di sincronizzazione con l'orologio server prima di invocare la conclusione automatica. Le sessioni Illimitate non devono mai attivare il timer.


## Decisioni approvate — Name ’Em All e Ultimate Favourite (25 novembre 2026)

1. Il percorso di configurazione Name ’Em All deve essere ridisegnato integralmente, non soltanto ritoccato: linguaggio visivo coerente con il banner Pokémon della Home e di /pokemon, progressione leggibile, scelte e riepilogo con gerarchia chiara.
2. La vista risultato Name ’Em All deve avere un'identità grafica nuova e condivisa tra risultato personale e risultato aperto da un Renq pubblicato. I due ingressi devono usare lo stesso componente e lo stesso sistema visivo, con il nome del proprietario nella vista pubblica.
3. Il dialogo di pausa deve essere centrato rispetto al viewport, indipendente dalla posizione di scorrimento della pagina. Deve consentire ripresa, salvataggio del risultato parziale ed eliminazione della sessione.
4. L'eliminazione di una partita Name ’Em All Solo attiva o in pausa elimina la sessione e i dati collegati senza creare un risultato; è consentita soltanto al proprietario della sessione. Non si applica alle sessioni multiplayer.
5. Il dialogo di conferma delle operazioni distruttive sui Renq deve essere coerente con il linguaggio visivo Renqd e distinguere chiaramente le azioni distruttive.
6. Ultimate Favourite deve poter pubblicare e aggiornare la matrice. La funzione database deve contare le chiavi JSONB con una funzione PostgreSQL effettivamente disponibile; gli errori RPC devono essere registrati e restituiti in forma leggibile, invece di essere tutti sostituiti da un messaggio generico.


## Decisioni approvate — lobby Name ’Em All e risultato pubblico (25 novembre 2026)

1. La lobby multiplayer Name ’Em All deve usare la palette blu notte/blu/azzurro già approvata per tutta la sezione Pokémon, con gerarchia grafica coerente con il banner Pokémon. La modifica è solo visiva: flussi, azioni, permessi, stati e configurazioni multiplayer restano invariati.
2. Nella pagina pubblica di un Renq Name ’Em All, la conversazione/commenti deve essere presentata in un contenitore boxed, centrato e con larghezza massima leggibile, non esteso a tutta la viewport.
3. La pagina pubblica del risultato Name ’Em All deve includere un'azione visibile «Torna al profilo», diretta al profilo dell'autore del Renq; per il proprietario deve puntare al proprio profilo.


## Decisioni approvate — rifinitura lobby e multiplayer Name ’Em All (25 novembre 2026)

1. Nella lobby, lo sfondo celeste deve coprire tutta l'area contenuti della piattaforma, lasciando invariati header superiore e menu laterale. Il banner deve includere Piplup.
2. La lista partecipanti è verticale: ogni partecipante occupa una riga completa, con nome leggibile anche su due righe e senza comprimere la riga per adattarla ad altri partecipanti.
3. L'esito dell'invio inviti deve essere molto visibile, in particolare il conteggio degli inviti inviati.
4. Le icone dei tipi nello step Catalogo devono mantenere dimensioni grandi e leggibili.
5. Tutte le sezioni speciali (Mega, Leggendari, Mitici, Ultracreature e Paradosso) sono selezionate per impostazione predefinita.
6. Le modalità multiplayer condiviso e individuale devono avere card ad alto contrasto, con descrizioni leggibili e differenze funzionali esplicite.
7. La lobby aggiorna automaticamente i partecipanti quando un invito viene accettato, usando Realtime e un aggiornamento periodico di sicurezza.
8. La griglia multiplayer deve riutilizzare la stessa struttura di catalogo e la stessa griglia responsive a colonne della modalità Solo. La chiusura «Termina per tutti» deve portare ogni partecipante al risultato salvato, senza richiedere un refresh manuale.

## Decisioni approvate — rifiniture multiplayer, modali ed export Pokémon (25 novembre 2026)

1. Durante una partita Name ’Em All multiplayer non deve essere mostrato il blocco «Invita altri Allenatori»: gli inviti si gestiscono nella lobby, prima dell'avvio.
2. La partita Name ’Em All multiplayer deve riprendere il più possibile la stessa esperienza Solo: stessa struttura e resa della griglia Pokédex, stesso campo di risposta, riconoscimento immediato della corrispondenza esatta e ritorno automatico del focus al campo dopo una risposta.
3. Le sessioni multiplayer Illimitate hanno duration_seconds = 0 e deadline_at = NULL: invio delle risposte e aiuti devono considerarle senza scadenza, senza convertirle in partite scadute.
4. Quando si apre la scheda di aiuto di un Pokémon o la conferma «Termina per tutti», la pagina deve portare automaticamente il dialogo in vista.
5. L'esportazione PNG di Ultimate Favourite deve essere quadrata (1200 × 1200), mantenendo rappresentate tutte le 10 righe e le 22 categorie in una matrice compatta.
6. Gli iframe originali di Doku e Connections devono restare montati durante la navigazione interna alla piattaforma, così da non azzerare inutilmente lo stato in memoria del gioco. Non usare il semplice caricamento dell'iframe per segnare una sfida come completata.

## Correzioni multiplayer Name ’Em All e inviti Attività (25 novembre 2026)

1. In entrambe le modalità multiplayer, il riconoscimento del nome esatto parte direttamente dall'evento di digitazione, senza debounce o attesa di un effetto successivo.
2. La verifica locale della lista dei Pokémon già scoperti non deve bloccare la digitazione/invio del successivo nome: il server resta l'autorità per stabilire se la specie esatta è già stata trovata. Questo evita che Mew blocchi Mewtwo per uno stato locale non aggiornato.
3. Dopo ogni risposta registrata, il campo viene svuotato e il focus viene ripristinato dopo il render, senza richiedere un clic manuale.
4. Rifiutare un invito Name ’Em All deve gestire anche notifiche orfane o inviti già gestiti: la notifica viene marcata letta e rimossa dalla lista Attività. L'accettazione continua a richiedere un invito valido e pendente.


### Name ’Em All multiplayer — riconoscimento istantaneo
- Il matching client deve usare `normalizedAliases` del catalogo, con fallback agli alias normalizzati, e deve avvenire direttamente nell'evento `onChange`.
- Come in Solo, la scoperta viene mostrata in modo ottimistico (cella aggiornata e input svuotato subito); la RPC multiplayer conferma il risultato e un errore server annulla l'aggiornamento provvisorio.
- Il lock della richiesta è gestito da un ref sincrono per evitare invii duplicati prima del successivo render React.

## Decisioni approvate — uniformità Name ’Em All, modali e navigazione mobile (26 novembre 2026)

1. Le tre modalità Name ’Em All (Solo, multiplayer individuale e multiplayer condiviso) devono condividere la stessa interfaccia di gioco e lo stesso comportamento lato utente. Le differenze tra modalità riguardano esclusivamente regole di sessione, visibilità e persistenza dei dati; non devono produrre esperienze diverse nel campo di risposta, nel riconoscimento, negli stati visivi o nell'aggiornamento della griglia.
2. Il riconoscimento di un nome Pokémon completo deve essere istantaneo in tutte e tre le modalità, senza debounce, timeout o tempi di reazione artificiali. Un prefisso ambiguo non deve essere trattato come una risposta completa se può essere l'inizio di un nome più lungo (esempio: Mew/Mewtwo).
3. Dopo il riconoscimento, il campo deve essere immediatamente nuovamente utilizzabile e la griglia deve aggiornarsi subito. La registrazione delle risposte deve procedere in background senza bloccare la digitazione del Pokémon successivo. Le registrazioni devono mantenere l'ordine di inserimento; la conferma server-side resta autorevole e gli aggiornamenti ottimistici devono poter essere riconciliati in caso di errore o conflitto. Nella modalità condivisa il server determina la prima scoperta valida; in Solo devono essere preservate correttamente le scoperte salvate.
4. Il campo di risposta, la griglia, le conferme, gli errori, il focus e gli stati di caricamento devono mantenere lo stesso comportamento nelle tre modalità. Non introdurre ritardi artificiali per uniformare i flussi.
5. Tutti i modal esistenti devono adottare uno standard comune: posizionamento centrato e adattamento al viewport, overlay coerente, scroll della pagina sottostante bloccato durante l'apertura, focus e tastiera gestiti correttamente, azioni e pulsanti funzionanti, ripristino della posizione e del focus alla chiusura. Ogni nuovo modal dovrà utilizzare automaticamente lo stesso standard condiviso.
6. La pagina /profile/pokemon deve mantenere tutte le funzionalità e i dati esistenti, ma può essere riprogettata integralmente nella presentazione per risultare coerente con il linguaggio visivo Pokémon/Renqd e con la reference ufficiale.
7. Il banner della lobby multiplayer deve mantenere la palette blu notte/blu/azzurro e Piplup, ma la sua composizione deve essere riprogettata da zero. Il pulsante «Sono pronto» resta invariato; il badge di stato «Pronto» mostrato dopo l'attivazione deve essere disposto correttamente su una sola riga.
8. Il launcher Wheel su mobile non deve mostrare l'emoji del dado: deve utilizzare l'icona grafica già prevista per il controllo desktop, adattata al layout mobile.
9. Il menu mobile deve mostrare correttamente il simbolo «+» dell'azione «Crea Renq». La verifica deve riguardare il menu responsive nel suo complesso, evitando regressioni di visibilità, allineamento e interazione.
10. PokeDoku deve completare il caricamento dell'area giocabile incorporata. La diagnosi deve distinguere i problemi del contenitore Renqd da quelli di inizializzazione o caricamento del provider esterno; non alterare il contenuto o il comportamento del gioco esterno senza evidenza tecnica.
11. La reference grafica ufficiale permanente è il file JPEG presente nel repository: docs/design/renqd-visual-reference.jpg. Il percorso .png non è la reference e non deve essere assunto come tale.
12. Le decisioni storiche non più attive devono essere trasferite in un archivio separato, mantenendo nel documento attivo soltanto le regole vigenti. L'archivio deve distinguere decisioni superate, duplicate/accorpate e rimosse, indicando la motivazione e l'eventuale decisione sostitutiva.

13. L'eccezione al riconoscimento automatico istantaneo si applica esclusivamente ai nomi completi che costituiscono anche un prefisso normalizzato di almeno un altro nome Pokémon valido nel catalogo attivo. Solo per tali nomi ambigui, la conferma del nome più breve richiede un'azione esplicita (ad esempio Invio o selezione del suggerimento); se l'utente continua a digitare, il nome più lungo viene riconosciuto immediatamente al completamento. Per tutti gli altri Pokémon resta invariato il comportamento già approvato: riconoscimento automatico istantaneo al completamento del nome, senza Invio, suggerimenti obbligatori, debounce o ritardi. La verifica delle collisioni deve essere dinamica sul catalogo e sugli alias effettivamente attivi, non basata su una lista manuale di eccezioni. Questa regola è identica in Solo, multiplayer individuale e multiplayer condiviso.


## Decisioni approvate — Daily Red e rifiniture Name ’Em All (26 novembre 2026)

### Daily Red
1. Aggiungere nell'hub Pokémon una nuova modalità quotidiana denominata **Daily Red**, separata da Doku e Connections.
2. La modalità riprende il gioco disponibile su `https://daily-red.com/` e lo incorpora tramite iframe, senza ricreare il gioco in Renqd.
3. Deve essere disponibile anche il collegamento per aprire il gioco esterno in una nuova scheda.
4. Il suo stato Fatto/Non fatto è indipendente da Doku e Connections e viene conservato nel registro giornaliero Renqd con il codice `DAILY_RED`.

### Name ’Em All — dettagli non scoperti
1. In Solo, aprire la scheda di un Pokémon non scoperto non deve mostrare nome, artwork o altri dettagli che rivelino la risposta. Deve mostrare esclusivamente gli aiuti ortografici disponibili.
2. Dopo la scoperta, la scheda Pokémon continua a mostrare nome, artwork, numero/tipo se configurati e forme associate come già previsto.
3. In tutte le modalità, le specie non scoperte mostrano `???` sotto la Poké Ball o la silhouette, mai la dicitura «Pokémon».
4. Le sezioni speciali (Mega, Leggendari, Mitici, Ultracreature, Paradosso) devono essere comprimibili/espandibili indipendentemente dalle sezioni generazionali, in Solo, multiplayer individuale e multiplayer condiviso.
5. I pulsanti dei modal di gioco devono avere contrasto esplicito e uniforme tra testo e sfondo, in particolare i modal di pausa e gli aiuti multiplayer.


### Decisione approvata — aiuti e scheda Pokémon in Name ’Em All (26 novembre 2026)

In tutte le varianti di Name ’Em All (Solo, Multiplayer condiviso e Multiplayer individuale), il clic su un Pokémon non ancora scoperto apre un unico modal con cinque aiuti indipendenti e cumulabili:
1. **Rivela lettera:** ogni attivazione rivela la successiva lettera del nome, in modo progressivo, senza mostrare il nome completo.
2. **Riproduci verso:** riproduce il verso del Pokémon.
3. **Tipo:** mostra i tipi del Pokémon.
4. **Pokédex:** mostra la descrizione Pokédex della specie.
5. **Silhouette:** mostra la sagoma nera del Pokémon.

Gli aiuti devono essere utilizzabili direttamente nel modal e non devono rivelare automaticamente il nome, l'immagine a colori o altri dati non ancora sbloccati. I progressi degli aiuti restano visibili finché il modal è aperto; la lettera è progressiva secondo la registrazione server già prevista.

Quando il Pokémon è già scoperto, il modal mostra sempre immagine, nome, numero Pokédex nazionale, tipi, descrizione Pokédex e comando per riprodurre il verso. Il modal e i relativi controlli devono essere condivisi e graficamente coerenti in tutte e tre le modalità.


### Profilo integrato e navigazione Renq (26 novembre 2026)

1. Il profilo principale presenta tre schede allo stesso livello: **Collezioni**, **Renq** e **Pokémon**.
2. La scheda Pokémon integra l'archivio delle attività e le preferenze Pokémon già esistenti, mantenendone le funzionalità; le impostazioni personali e le azioni di eliminazione non vengono esposte nei profili altrui.
3. I profili pubblici mostrano nella scheda Pokémon esclusivamente attività accessibili secondo le regole di visibilità già approvate e le verifiche di accesso Pokémon già esistenti.
4. La lista dei Renq nel profilo è paginata, senza modificare ordinamento o contenuti dei risultati.
5. La vecchia route `/profile/pokemon` non è più una pagina autonoma e reindirizza a `/profile?section=pokemon`.
6. Le pagine di dettaglio dei Renq sotto `/r/[slug]` usano lo stesso PlatformShell autenticato, con header, navigazione laterale e menu mobile persistenti; la voce Renq resta attiva anche nei dettagli `/r/` e `/renq/`.


## Decisioni approvate il 26 novembre 2026 — profilo Pokémon integrato

- I risultati delle modalità Pokémon (Name ’Em All e Ultimate Favourite) sono consultabili esclusivamente nella scheda Pokémon del profilo e non devono comparire nell’elenco «Renq» delle classifiche pubblicate, né tra i preferiti mostrati come Renq. Restano disponibili nell’archivio Pokémon secondo le regole di visibilità già previste.
- Il collegamento legacy a `/profile/pokemon` accanto all’indicatore Pubblico/Privato del profilo integrato deve essere rimosso: la navigazione avviene tramite la scheda Pokémon del profilo.
- Il pannello «Impostazioni Name ’Em All» nella scheda Pokémon del profilo deve essere compresso per impostazione predefinita e apribile su richiesta.

## Macro-categoria RuPaul’s Drag Race — approvazione funzionale 26 novembre 2026

L'utente ha approvato la specifica funzionale finale Drag Race v1.0 e autorizzato l'implementazione su `main`. Le 250 decisioni sono consolidate: Season Simulator 50/50, Track Record 50/50, Guess Them All 50/50, Lalaparuza generale 50/50 e sotto-modalità Lalaparuza 50/50. Il registro dettagliato delle 50 decisioni delle sotto-modalità è in `docs/drag-race/LALAPARUZA_DECISIONS.md`; il documento di handoff del 26/11/2026 resta il riferimento dettagliato per le prime 200 decisioni.

Vincoli d'integrazione approvati: colore rosa; banner Home; collegamento risultati nel profilo; voce sidebar desktop; nessuna voce Drag Race nella bottom navigation mobile; rispetto della visual reference Renqd e riuso dei dialog condivisi. Le tre sotto-modalità Lalaparuza sono accessibili solo ad autenticati, con catalogo Renqd/Apple Music e impostazioni condivise.

La progettazione approvata non autorizza a riaprire le decisioni consolidate. Dettagli tecnici non definiti vanno risolti in coerenza con la specifica e documentati, senza introdurre modifiche distruttive o non necessarie.


## Decisioni approvate il 26 novembre 2026 — fonti dati Drag Race e Track Record

1. Il workbook «Copia di Drag Race.xlsx» è esclusivamente un esempio di Track Record popolato e non costituisce una fonte di dati del catalogo. Non importare dal workbook Queen, cast, stagioni, episodi, placement, eliminazioni, vincitrici o lipsync.
2. La scala PPE del foglio `Punteggi` è confermata come valida e resta la scala predefinita di scoring in Renqd.
3. I template ufficiali Track Record devono essere generati automaticamente dai dati stagione/episodio/Queen del catalogo Drag Race sincronizzato. I template non devono essere ricavati dai fogli stagione del workbook.
4. I fatti sorgente (challenge winner, top/bottom, lipsync e informazioni di eliminazione) devono essere conservati separatamente dai placement PPE. Non trasformare un fatto in WIN/HIGH/SAFE/LOW/BTM2 senza una corrispondenza esplicita e non ambigua nella fonte.
5. Un evento di eliminazione può essere precompilato come `ELIM` soltanto quando la fonte strutturata dichiara esplicitamente l'episodio di eliminazione. I placement non disponibili restano vuoti e modificabili.
6. Non effettuare scraping o accesso automatizzato a Fandom senza autorizzazione scritta di Fandom. L'uso automatico di una fonte esterna deve rispettarne termini, licenza, attribuzione e limiti tecnici.

## Precisazione vincolante — Track Record personale basato sulla struttura del catalogo (26 novembre 2026)

Questa decisione aggiorna e prevale sulle precedenti formulazioni della specifica Track Record che parlavano di «schede ufficiali pre-create/precompilate», sincronizzazione dei placement, eliminazioni precompilate o vincitrici ufficiali (incluse le decisioni Track Record 3, 6 e 41 del handoff e le precedenti regole della pipeline dati).

1. **Track Record non è un archivio di Track Record ufficiali.** È una funzionalità con cui ogni utente crea e gestisce le proprie Track Record.
2. L'utente può partire dalla struttura di una stagione del catalogo Drag Race: franchise, titolo/numero/anno, contestant, episodi e challenge (Mini Challenge e Maxi Challenge); può essere incluso il titolo della canzone lipsync quando disponibile.
3. Il catalogo ufficiale/community è usato esclusivamente come fonte di struttura. Non trasferire nella Track Record alcun risultato competitivo ufficiale.
4. Tutti i placement di ogni episodio devono partire vuoti ed essere selezionati manualmente dall'utente. Questo include ELIM, WIN, HIGH, SAFE, LOW, TOP2, BTM e qualsiasi placement standard o custom.
5. Non importare nella Track Record ranking finale, vincitrice della stagione, episodio/stato di eliminazione, quit, squalifiche, vincitrici challenge, top/bottom, partecipazioni/vittorie/eliminazioni lipsync o altri fatti competitivi. La vincitrice viene contrassegnata manualmente dall'utente.
6. I fatti competitivi possono restare nel catalogo o nelle tabelle sorgente per altre funzionalità Drag Race, ma non devono precompilare o essere mostrati come risultati nella Track Record.
7. I template sono modelli di struttura, non Track Record ufficiali. La copia crea una scheda indipendente dell'utente e deve azzerare difensivamente eventuali placement/winner legacy presenti nel template.
8. La Hall of Fame Track Record si alimenta esclusivamente dalle vincitrici contrassegnate dagli utenti nelle proprie schede; non deve leggere le vincitrici ufficiali del catalogo.
9. È ritirata l'importazione automatica dei placement da Wikipedia/MediaWiki o da altre fonti. Le celle vuote non equivalgono a SAFE e non contribuiscono al PPE.
10. Il workbook «Copia di Drag Race.xlsx» non deve essere importato: sono escluse anche le sue 90 stagioni. La scala PPE del foglio `Punteggi` resta invece approvata come scala predefinita.

La struttura della stagione resta precompilata e non richiede che l'utente ricrei manualmente contestant, episodi e challenge quando esistono nel catalogo. La libertà manuale riguarda i risultati competitivi. Questa precisazione riguarda esclusivamente la modalità Track Record e non modifica il Season Simulator o i risultati generati dalle sue simulazioni.


## Direzione grafica coordinata Pokémon / Drag Race e shell collezioni (26 novembre 2026)

Decisioni approvate dall'utente durante la revisione visuale:

1. **Home:** i banner hub Pokémon e Drag Race diventano due card affiancate sulla stessa riga desktop, con identiche dimensioni e identico comportamento di hover/movimento. Su schermi piccoli possono impilarsi mantenendo lo stesso trattamento.
2. **Card Pokémon:** palette blu; protagonisti visivi Glaceon, Leafeon ed Espeon.
3. **Card Drag Race:** palette rosa e nero; protagoniste visive Trixie Mattel, Naomi Smalls e Monét X Change. Le fotografie devono rispettare la licenza e avere attribuzione verificabile.
4. **Hub /pokemon e /drag-race:** banner coordinati con le card della home, ridotti agli elementi essenziali: nome, breve descrizione e pochi tag.
5. **Hub Drag Race:** struttura e gerarchia dei contenuti allineate a /pokemon: una card per modalità, niente pannello di statistiche del catalogo condiviso in evidenza. La sincronizzazione catalogo resta una funzione tecnica necessaria per i dati delle modalità e, se visibile, è relegata in fondo alla pagina in uno strumento richiudibile riservato allo staff.
6. **Pagine Drag Race:** restyling coerente e trasversale delle modalità, dei profili Queen e della Track Record; rosa come colore guida, maggiore dinamismo, azioni e transizioni, rispettando le preferenze di movimento ridotto del sistema.
7. **Collezioni profilo:** il dettaglio di una collezione deve mantenere sempre la shell autenticata Renqd, inclusi header superiore, menu laterale e navigazione mobile.

Queste modifiche sono visuali e di navigazione: non autorizzano modifiche alle regole di gioco o ai dati Pokémon esistenti.


## Decisione UX aggiuntiva — selezione Drag Race (26 novembre 2026)

1. La selezione dei franchise deve presentare card visuali con copertina/logo del franchise affiancata al nome; la card deve rendere immediatamente riconoscibile l'edizione selezionabile.
2. Le liste di selezione delle Queen e le anteprime del cast devono mostrare il ritratto accanto al nome. Le immagini esterne devono provenire da fonti con licenza compatibile e attribuzione consultabile; quando non esiste una fotografia riutilizzabile, usare un fallback grafico coerente anziché un'immagine non autorizzata.
3. Il CTA delle card delle modalità Drag Race deve essere **«Gioca»**, non «Disponibile».


### Precisazioni Lalaparuza approvate il 27 novembre 2026

1. I lipsync e le coppie Queen devono essere recuperati dinamicamente dalla Wiki, senza mantenere in Renqd un catalogo manuale di canzoni e coppie. La fonte automatica deve rispettare i limiti di accesso e copertura; non usare scraping Fandom senza autorizzazione scritta. Questa decisione aggiorna la precedente scelta del catalogo manuale per Slayoff.
2. In Guess the Lipsync l'ordine delle due risposte è libero; dopo la prima Queen, la seconda deve essere l'altra Queen della stessa coppia originale.
3. Se la preview iTunes è assente o non riproducibile, l'utente può richiedere una canzone alternativa. Il comportamento vale per Guess the Lipsync, Lipsync for Your Life e Slayoff.


## Decisioni approvate — completamento Drag Race e cronologia Guess Them All (27 novembre 2026)

1. Per Guess Them All prevale il requisito di **conservare la cronologia completa delle partite**. Non è sufficiente mantenere soltanto statistiche aggregate: ogni partita deve poter essere consultata nella cronologia con i dettagli previsti dal flusso di gioco. Prima dell'implementazione verificare schema e codice esistenti, riutilizzando o estendendo le strutture presenti senza duplicare sessioni o statistiche.
2. Il completamento della sezione Drag Race comprende tutte le richieste funzionali e grafiche già formulate dall'utente, incluse le modalità di gioco, il catalogo, le immagini, le statistiche, la cronologia, il database, le segnalazioni, la sicurezza, i test e la documentazione.
3. Season Simulator è temporaneamente escluso dagli interventi di completamento: l'utente ne controllerà successivamente la specifica. Non inventare o modificare le regole mancanti.
4. Badge, obiettivi e relative notifiche sono temporaneamente esclusi: l'utente fornirà successivamente le indicazioni. Non inventare soglie, premi o comportamenti.
5. Tutto il resto del perimetro Drag Race deve essere completato; le sole eccezioni temporanee sono i punti 3 e 4 di questa sezione.
6. La direzione grafica approvata per Drag Race è Camp & Colourful in versione minimal e Apple-like, con ispirazione di navigazione/catalogo da app di intrattenimento come TV Time e Muvy. Usare colori pop e immagini editoriali con superfici pulite, card ordinate, tipografia leggibile e coerenza con la reference canonica Renqd. I riferimenti esterni sono ispirazione, non da copiare letteralmente.

## Decisione approvata — catalogo Queen permanente e lipsync dinamici (27 novembre 2026)

1. Il catalogo Drag Race permanente di Renqd è centrato sulle Queen e sulle loro carriere: identità univoca, nome, alias, fotografia con provenienza/licenza, franchise, stagioni di partecipazione e statistiche/placement originali disponibili. La stessa Queen deve restare una sola entità anche quando partecipa a più franchise o stagioni.
2. Restano disponibili i dati strutturali di franchise, stagioni, episodi e challenge necessari alle funzionalità già approvate, in particolare Track Record. La Track Record continua a ricevere esclusivamente la struttura consentita dalle decisioni precedenti; i risultati competitivi non vengono precompilati.
3. Non sincronizzare né conservare come catalogo permanente i lipsync e le canzoni. La sincronizzazione ordinaria non deve importare brani, coppie Queen, vincitrici/eliminate dei lipsync, URL di preview o metadati Apple/iTunes. Le tabelle e i record legacy non vanno cancellati durante la transizione: prima si eliminano tutte le dipendenze applicative, poi si valuta una dismissione separata e sicura.
4. Le tre modalità Lalaparuza recuperano i lipsync dinamicamente dalla Wikipedia MediaWiki API, leggendo le pagine delle stagioni selezionate e risolvendo le Queen esclusivamente contro il catalogo Renqd. Non usare scraping Fandom né automatizzare fonti che lo vietano.
5. Un candidato è valido soltanto se la fonte consente di ricostruire titolo, artista, episodio e una coppia esatta di due Queen presenti nel cast della stagione. I brani ripetuti vengono raggruppati per titolo e artista normalizzati; tutte le coppie distinte restano associate allo stesso brano.
6. Prima di proporre un brano, Renqd interroga Apple/iTunes e richiede una corrispondenza esatta di titolo e artista e una previewUrl disponibile. Se la canzone non è risolvibile, la preview manca o la corrispondenza è ambigua, il candidato viene scartato automaticamente e viene provato il successivo. Non mostrare brani senza anteprima e non chiedere all'utente di correggere manualmente il catalogo.
7. Tutti i franchise e tutte le stagioni sono inclusi per impostazione predefinita; i filtri già approvati continuano a limitare la selezione quando l'utente li modifica. L'assenza di una sezione Wikipedia valida o di candidati riproducibili non deve essere mascherata con dati inventati o con il vecchio catalogo sincronizzato.
8. È consentita una cache tecnica temporanea e non persistente delle risposte MediaWiki per ridurre richieste ripetute e latenza. La cache non è un archivio catalogo, non richiede sincronizzazione manuale e non deve conservare in modo permanente canzoni o coppie.
9. Le statistiche/placement originali delle Queen sono informazioni di carriera del catalogo e restano distinte dai risultati personali inseriti dagli utenti nelle proprie Track Record.
10. Season Simulator resta temporaneamente escluso dagli interventi, come già deciso. Finché la sua specifica non viene riaperta, il suo lettore legacy può continuare a consultare i record lipsync già presenti, ma la sincronizzazione ordinaria non deve più aggiornarli. La tabella legacy non va svuotata o eliminata finché Season Simulator non sarà migrato o dismesso con decisione esplicita.


## Decisioni Drag Race — catalogo Excel e restyling (29 novembre 2026)

Le seguenti decisioni sono state approvate dall'owner e sono vincolanti per l'implementazione.

1. Appunti: preservare gli a capo e supportare elenchi puntati e numerati.
2. Card Lalaparuza: quasi quadrate, immagine sopra e contenuti centrati sotto; su mobile scorrimento orizzontale.
3. Nazionalità franchise: rilevamento automatico dal nome, con possibilità di correzione owner; emoji bandiera generata dal Paese.
4. Ordinamento franchise: più utilizzati prima, poi alfabetico.
5. Card stagione: numero stagione e nome franchise; poster alternativo solo se verificata la corrispondenza esatta.
6. Gestione catalogo: ADMIN e OWNER; funzioni riservate all'OWNER, incluso download Excel.
7. Excel e Supabase hanno pari importanza con ruoli distinti: Excel fonte ufficiale amministrativa; Supabase database operativo letto dall'applicazione.
8. Inserimenti con riepilogo e conferma esplicita prima della sincronizzazione.
9. Una queen è un'identità unica; le partecipazioni a franchise/stagioni sono relazioni distinte.
10. Selezione stagioni in schermata separata, raggruppate per franchise; selezione multipla anche tra franchise differenti.
11. URL immagini: riconoscere i formati immagine comuni, verificare raggiungibilità e contenuto immagine; per URL Fandom troncare dopo l'estensione effettiva del file senza alterare il percorso precedente.
12. Duplicati: bloccare la sincronizzazione automatica e chiedere valutazione amministrativa.
13. Nessuna riga del catalogo Excel può essere cancellata. L'OWNER può correggere record esistenti; ogni correzione deve conservare uno storico con valori precedenti/nuovi, autore e timestamp.
14. La sincronizzazione Excel–Supabase deve essere idempotente, verificabile e recuperabile in caso di errore parziale; non dichiarare successo se i due sistemi non risultano coerenti.
15. Lipsync for Your Life: preservare la logica corrente (canzone casuale e due queen casuali); musica di tutti i generi con prevalenza pop; lingue ammesse inglese, italiano, spagnolo e francese; rimuovere la dicitura «Stagioni per il catalogo musicale».
16. Guess the Lipsync: preservare le regole attuali, aggiornare selettori, grafica, animazioni e feedback.
17. Slayoff: mostrare i quattro quarti di finale, con riepilogo tabellare; non mostrare semifinali e finale; sfida corrente e selettore canzoni in primo piano.
18. Name 'Em All: schede stagione collassabili; queen non indovinata mostra esclusivamente «?»; pulsante «Indizio» rivela una lettera casuale non ancora mostrata; queen indovinata mostra solo nome e franchise; nessuna pagina profilo queen; riutilizzare suoni e animazioni di Name 'Em All Pokémon.
19. A completamento stagione mostrare riepilogo delle queen indovinate e mantenere la stagione consultabile.
20. In /dragrace sostituire la vecchia barra di sincronizzazione con un'icona discreta che apre il pannello di gestione catalogo: nuovo franchise, nuova stagione e download Excel (solo OWNER).
21. Nuovo franchise: nome univoco, URL Title Card, nazionalità rilevata automaticamente correggibile, numero stagione, URL poster e cast dinamico. Nuova stagione: franchise esistente, numero, poster e cast.
22. Ogni queen del cast richiede nome e URL CastMug; il modulo parte con un record e consente di aggiungerne altri.
23. Ogni URL deve essere validato e normalizzato; non inventare o associare immagini non corrispondenti.

### Decisioni tecniche confermate
- Excel è la fonte amministrativa ufficiale; Supabase è il database operativo dell'applicazione. Ogni operazione amministrativa coordina l'aggiornamento dei due sistemi.
- I record non vengono cancellati. Le correzioni sono consentite all'OWNER e devono essere tracciate in uno storico non distruttivo.
- L'architettura deve distinguere Franchise, Queen, Stagioni e Partecipazioni.
- Il foglio Excel mantiene una riga per partecipazione; gli identificativi stabili possono essere aggiunti senza rimuovere le colonne esistenti.

Queste decisioni non riaprono né sostituiscono le decisioni già approvate per Lalaparuza nel relativo registro. In caso di conflitto puntuale, preservare le regole specifiche di modalità già consolidate e applicare le nuove decisioni ai soli aspetti espressamente modificati.

### Decisione approvata — autocomplete Guess the Lipsync (29 novembre 2026)

In Guess the Lipsync, l'autocomplete delle Queen deve cercare nell'intero catalogo Queen caricato per la modalità, filtrando esclusivamente per testo digitato nel nome o negli alias. I suggerimenti non devono essere limitati alle Queen della coppia corretta del brano corrente né alla coppia associata alla prima risposta. Le Queen già indovinate nella sfida corrente possono essere escluse per evitare una seconda selezione. La verifica di correttezza resta invariata e continua a usare le coppie effettive del lipsync.


## Nuove decisioni approvate — piccoli aggiustamenti Renqd, Pokémon e Drag Race (30 novembre 2026)

L'utente ha completato e approvato tutte le 30 domande di definizione funzionale. Le decisioni seguenti sono vincolanti per l'implementazione. Non riaprire le scelte già approvate; le decisioni più recenti sostituiscono quelle precedenti soltanto nei punti di conflitto esplicitamente indicati in fondo a questa sezione.

### Renqd generale

1. La ricerca della discografia di Ariana Grande deve disporre di un fallback automatico quando il provider/catalogo primario fallisce, senza interrompere inutilmente il flusso.
2. Durante la modifica di un Renq già pubblicato deve essere possibile aggiungere nuovi elementi. Inizialmente vengono aggiunti in fondo, ma devono poter essere riordinati o collocati in una posizione scelta dall'utente.
3. L'aggiunta di un elemento avviene tramite un pulsante dedicato **Aggiungi elemento** nel form di modifica.
4. I brani duplicati non devono poter essere aggiunti alla stessa lista.
5. Gli elementi musicali senza copertina o anteprima possono essere ammessi; usare un fallback visivo e/o di riproduzione quando disponibile, senza bloccare l'intero inserimento.
6. Nella categoria Musica, la tipologia `Custom` deve comunque rappresentare una lista di brani recuperati dal catalogo dinamico, non una lista di testo libero. La selezione deve passare dal flusso discografia/brani e conservare copertina, anteprima e metadati disponibili.

### Pokémon

7. L'aiuto lettera in Name 'Em All deve rivelare la lettera direttamente nella scheda del Pokémon selezionato.
8. In multiplayer l'indizio deve essere visibile esclusivamente al giocatore che lo ha richiesto; non deve essere esposto agli altri partecipanti, sia nella modalità individuale sia nella modalità condivisa.
9. Qualsiasi aiuto utilizzato impedisce di ottenere il requisito della partita perfetta e quindi la medaglia Maestro Pokémon/Glaceon. Non limitarsi al solo aiuto lettera: anche Tipo, Pokédex, Silhouette e Verso sono aiuti.
10. Ogni modalità Pokémon deve avere una schermata celebrativa specifica al completamento.
11. L'aiuto ortografico di Name 'Em All deve diventare effettivo: dopo due tentativi errati vicini a una risposta corretta, aiutare l'utente a correggere lettere mancanti, in eccesso o invertite, evidenziando la correzione senza accettare una risposta sostanzialmente diversa.

### Drag Race — selettori, Lipsync e Guess the Lipsync

12. Le card di selezione franchise devono mostrare la foto a tutta larghezza nella parte superiore, il titolo centrato sotto e la bandiera in fondo.
13. La selezione delle stagioni deve essere inizialmente nascosta e aperta tramite un pulsante dedicato; non aprirla automaticamente.
14. Franchise e stagioni devono essere raggruppati per franchise, mantenendo la selezione singola o multipla secondo la modalità.
15. Il pulsante **Inizia partita** deve essere grande, centrato e visivamente prioritario.
16. Le card Queen di Lipsync for Your Life devono mostrare foto, nome, franchise e stagioni di partecipazione.
17. Shantay, Double Shantay e Sashay devono essere tre pulsanti distinti, con colori e animazioni coerenti.
18. Lipsync for Your Life deve avere animazioni scenografiche differenziate per vittoria, doppia vittoria e sconfitta.
19. La card musicale deve essere riprogettata con artwork, titolo, artista e player integrato. La segnalazione del dato errato e lo stop sono rappresentati da sole icone collocate nella card, senza testo accessorio. Non mostrare contatori o statistiche di vittorie/sconfitte delle Queen in questa modalità.
20. Guess the Lipsync deve mantenere la disposizione generale già approvata per Lipsync for Your Life; il selettore dell'area attiva deve essere separato dal pulsante e la rinuncia deve essere un'azione secondaria graficamente curata.

### Drag Race — Name 'Em All e Slayoff

21. Name 'Em All deve usare un controllo compatto per il limite di tempo, con opzioni a pillola e selezione chiaramente visibile.
22. Il campo di risposta e il pulsante di invio devono essere integrati in un'unica barra.
23. La card di una Queen indovinata deve mostrare soltanto la foto in alto e il nome sotto; non ripetere franchise o stagione già impliciti nella scheda di appartenenza.
24. Quando una stagione è completata, la relativa scheda si chiude automaticamente e viene spostata in fondo all'elenco. Il riepilogo di completamento già approvato resta consultabile.
25. Il titolo della scheda stagione deve contenere il nome della stagione e la bandiera, senza ripetere il nome del franchise e senza mostrare sigle di codice come CA.
26. La configurazione Slayoff deve avere un layout compatto e suddiviso in sezioni. Numero Queen e impostazioni devono essere organizzati chiaramente; selezione manuale della musica e tempo devono occupare meno spazio ed essere collocati sopra il pulsante di creazione del tabellone.
27. Il tabellone Slayoff deve avere una pagina per ogni fase: quarti di finale, semifinali e finale. La sfida attiva è protagonista e le altre sfide della fase sono mostrate in card sottostanti.
28. Dopo il completamento di una sfida si passa automaticamente alla successiva, ma l'utente può anche selezionare direttamente un'altra card della stessa fase.
29. La conclusione Slayoff deve mostrare una schermata celebrativa dedicata alla vincitrice, con animazioni, podio e riepilogo.

### Gestione catalogo Drag Race

30. In `/dragrace` deve esserci un'icona discreta che apre la gestione catalogo. L'utente sceglie se aggiungere un nuovo franchise o una nuova stagione, compila i dati e avvia la sincronizzazione incrementale tra Excel e Supabase. Il workbook è soltanto aggiuntivo: non si cancellano righe o record esistenti. Per un nuovo franchise raccogliere nome, URL Title Card, prima stagione, poster e cast; per una nuova stagione selezionare un franchise esistente e raccogliere numero, poster e cast. Ogni Queen è un record con nome e URL CastMug. Gli URL immagine vanno normalizzati fino all'estensione effettiva del file, eliminando i parametri successivi. Il download dell'Excel aggiornato è riservato a OWNER.

### Prevalenza e compatibilità con decisioni precedenti

- La decisione 12 aggiorna il precedente layout delle card franchise affiancate al nome.
- Le decisioni 23–25 aggiornano i dettagli visivi delle card Queen e delle schede stagione già descritti nelle decisioni Drag Race del 29 novembre.
- Le decisioni 27–29 sostituiscono la precedente impostazione Slayoff che prevedeva soltanto i quarti visibili e non mostrava semifinali/finale: ora tutte le fasi sono pagine distinte, incluse semifinali e finale.
- La decisione 24 integra, senza annullarlo, il precedente requisito di mantenere consultabile la stagione completata e di mostrarne il riepilogo.
- Per Drag Race il riferimento grafico è la sezione Drag Race attualmente presente nell'applicazione e le preferenze grafiche più recenti approvate dall'utente. **Non utilizzare `docs/design/renqd-visual-reference.jpg` come riferimento grafico per Drag Race.**
- Restano validi i requisiti precedenti non in conflitto: sicurezza, autorizzazioni, fonti/licenze immagini, integrità del workbook, sincronizzazione idempotente, storico delle correzioni, compatibilità mobile/desktop e protezione dei dati utente.


## Decision update — 1 dicembre 2026

### 31. Riferimento visuale Drag Race
La precedente esclusione del file `docs/design/renqd-visual-reference.jpg` dalla UI Drag Race, riportata al §907, è superata dall'istruzione esplicita dell'utente del 1 dicembre 2026. Da questa data il riferimento visivo del repository si applica anche alle nuove interfacce Drag Race, senza sostituire le preferenze di brand già consolidate quando non sono in conflitto.

### 32. Track Record del Season Simulator
Dopo il salvataggio della stagione nell'archivio personale, l'utente può creare facoltativamente un normale Renq contenente tutte le Queen ordinate secondo la Track Record, con piazzamento finale, PPE e risultati episodio per episodio nelle informazioni degli elementi. L'operazione non sostituisce il salvataggio della stagione. La Track Record resta inoltre esportabile indipendentemente in PNG e JPG, anche dopo la creazione del Renq.

### 33. Season Simulator — presentazione degli episodi
La puntata viene presentata progressivamente nella stessa schermata, con transizioni animate tra narrazione, mini challenge e relativo premio, maxi challenge, recap delle relazioni, judging, annuncio separato della vincitrice della maxi challenge, lipsync e cerimonia Shantay/Sashay. L'utente può modificare i dati e scegliere manualmente la vincitrice del lipsync. Il comando di avvio lipsync avvia la preview disponibile e la sequenza di performance prima della cerimonia.

### 34. Slayoff — gestione della fase e musica
La configurazione presenta ogni impostazione su una riga dedicata. La selezione manuale della musica consente di comporre una playlist con brani e preview restituiti dalla ricerca iTunes; il torneo assegna un brano distinto a ogni duello. Le sfide concluse restano selezionabili e modificabili nella fase corrente; l'avanzamento alla fase successiva è esplicito tramite «Next Round». «Randomize tabellone» riassegna soltanto le coppie non ancora disputate della fase corrente. Le due sconfitte delle semifinali condividono il terzo posto, senza un duello aggiuntivo.

### 35. Guess Them All — persistenza
Ogni Queen indovinata viene salvata immediatamente nella sessione attiva; il completamento attende la coda dei salvataggi pendenti per evitare di finalizzare prima che l'ultimo risultato sia persistito.


### 36. Slayoff — correzione dei risultati e avanzamento
Quando viene modificata una sfida conclusa, vengono invalidati soltanto gli incontri successivi che dipendono dalla Queen o dal risultato modificato. I risultati indipendenti vengono conservati. Il tabellone e le qualificazioni vengono ricalcolati coerentemente; la fase successiva resta bloccata finché le sfide necessarie non sono nuovamente complete.

### 37. Season Simulator — rimozione dei twist liberi
Il campo «Altri twist configurabili» deve essere eliminato dalla configurazione. Restano disponibili esclusivamente i twist e le regole speciali esplicitamente supportati dal simulatore; non è previsto un campo di testo libero per aggiungere regole personalizzate.


### 38. Slayoff — duello attivo e apertura delle altre sfide
Il duello attivo deve adottare la stessa impostazione grafica delle modalità Lipsync for Your Life e Guess the Lipsync: card musicale con artwork, titolo, artista e player, seguita dalle card delle due Queen. Le altre sfide della fase mostrano soltanto le partecipanti, le informazioni essenziali del brano e un unico pulsante «Apri round». Non devono esporre fonte, stato «Preview disponibile/non disponibile» né controlli per assegnare la vincitrice. Il pulsante rende la sfida selezionata il duello attivo; soltanto da lì si registra o modifica il risultato.


## Decision update — 1 dicembre 2026 (seguito)

Le seguenti decisioni sono state approvate dall'utente per la nuova fase di implementazione Drag Race. Non riaprono le decisioni precedenti non coinvolte.

### 39. Selezione franchise multipla
Il selettore franchise parte con tutti i franchise selezionati. Sono presenti due azioni distinte, «Seleziona tutto» e «Deseleziona tutto». Ogni card permette di selezionare o deselezionare individualmente il relativo franchise. La selezione multipla deve essere disponibile anche in Guess Them All e mantenere coerenti le stagioni disponibili.

### 40. Bandiere franchise condivise
Le bandiere devono essere visualizzate coerentemente in tutte le interfacce Drag Race tramite un componente condiviso, con font emoji espliciti e fallback compatibili con desktop e mobile. Non introdurre dipendenze esterne per la sola resa delle bandiere.

### 41. Guess Them All — identificazione delle stagioni
Ogni scheda o intestazione di stagione durante la partita deve mostrare bandiera, nome del franchise e nome della stagione. La selezione dei franchise è multipla e parte da tutti selezionati.

### 42. Season Simulator — relazioni e narrazione
Entrando nella configurazione delle relazioni, la modalità casuale genera automaticamente una rete di relazioni tra più Queen; non soltanto coppie disgiunte. La modalità manuale permette di impostare l'intensità di ogni relazione. Le relazioni durante l'episodio vengono raccontate in linguaggio naturale, senza mostrare valori numerici o dati interni.

La narrazione degli episodi è generata dal sito e non è modificabile. Titolo e descrizione della main challenge sono adattati al linguaggio Drag Race. Mini challenge, vincitrice e premio sono generati automaticamente e narrati; non sono campi editabili.

### 43. Season Simulator — judging e sequenza eliminazione
La sequenza dell'episodio è: narrazione, mini challenge, main challenge, dinamiche Werk Room, judging con sole Queen SAFE visibili, reveal animato di HIGH e WINNER, presentazione delle tre Queen a rischio, salvataggio di una Queen tra le tre (casuale o manuale), Lipsync for Your Life e rivelazione Shantay/Sashay direttamente nella sequenza del lipsync.

Le fotografie delle Queen devono accompagnare le presentazioni e i reveal. La card lipsync mostra artwork, titolo e artista; l'avvio fa partire automaticamente la preview e le animazioni. Dopo la performance, la scelta casuale o manuale determina la Queen eliminata. La musica si arresta automaticamente al cambio di fase.

### 44. Season Simulator — finale obbligatoria
Il Lipsync for the Crown è obbligatorio per qualsiasi formato finale, inclusi TOP2, TOP3, TOP4 e POINTS. Il formato continua a determinare il numero e la selezione delle finaliste, ma non può saltare il lipsync per la corona. La vincitrice viene scelta casualmente o manualmente dopo la performance e poi rivelata con «CONDRAGULATIONS!».

### 45. Season Simulator — numero episodi e uscita
Il numero di episodi impostato in configurazione è il numero effettivo della stagione: il simulatore non deve anticipare la finale solo perché il cast è sceso al numero di finaliste. Se necessario, gli episodi rimanenti possono concludersi senza eliminazione, preservando il cast per la finale. Le Queen eliminate sono mostrate in ordine cronologico di uscita, dalla prima eliminata in alto alla più recente in fondo.

Il comando «Abbandona senza salvare» è secondario e apre una conferma interna a Renqd, senza notifiche native del browser. La dicitura «Queen attive» diventa «Queen in gara».

### 46. Track Record — stagione completata
La Track Record finale segue la struttura visiva della reference Track Record Editor indicata dall'utente: fotografie delle Queen, ranking, PPE, colonne episodio e placement con i colori definiti dalle regole di punteggio già presenti nel catalogo. Il podio e i placement finali usano colori distintivi coerenti. Le Queen eliminate sono ordinate dalla più recentemente eliminata alla prima eliminata, che resta in fondo alla tabella. La rappresentazione deve restare leggibile su desktop e mobile.

### 47. Implementazione tecnica e compatibilità
Riutilizzare il catalogo Drag Race v2 e la sorgente lipsync dinamica già presente nel progetto, senza introdurre nuovi servizi musicali o tabelle se non strettamente necessario. Conservare le regole e i twist già supportati, l'autenticazione e le policy esistenti. La sessione deve continuare a essere salvata tramite le RPC già presenti; non introdurre un percorso parallelo di persistenza.


### 48. Track Record — editor e output fedele alla reference (1 dicembre 2026)
L'editor Track Record e il relativo output esportato devono riprodurre fedelmente la struttura e il linguaggio visivo dell'immagine di riferimento fornita dall'utente (tabella Rank, Contestant, Photo, Age, Location, colonne episodio con challenge e colonna finale di placement). Le celle dei risultati usano una palette di placement con testo leggibile, colori, bordi e sottotesti; sono supportate le personalizzazioni avanzate mostrate dalla reference, inclusi gruppi, numerazione TOP/BTM, gestione OUT, intestazioni episodio e finale. L'output PNG deve essere una vera composizione tabellare equivalente alla reference, non uno screenshot generico dell'interfaccia. Le stagioni ufficiali forniscono esclusivamente la struttura iniziale (cast, episodi e challenge): tutti i placement, le classifiche e i risultati restano creati manualmente dall'utente; non importare risultati competitivi ufficiali. Roster ed episodi sono modificabili soltanto per le stagioni custom.


### 49. Track Record — navigazione archivio e stagioni custom (1 dicembre 2026)
La pagina di ingresso Track Record presenta un selettore a scelta singola di franchise, senza opzione «Tutti», con US selezionato inizialmente. Le stagioni del franchise scelto sono mostrate direttamente tramite poster non collassati; la selezione del poster avvia la creazione della Track Record per quella stagione. Le Track Record già salvate per stagioni ufficiali sono raccolte nella sezione espandibile «Stagioni già rankate». Le stagioni custom e le relative schede sono gestite in un'area distinta. Nell'editor delle stagioni ufficiali non si possono aggiungere/rimuovere Queen o episodi né modificare la struttura della stagione; nell'editor custom queste operazioni restano disponibili. Placement e risultati rimangono modificabili manualmente in entrambe le tipologie di scheda.


## Decision update — 1 dicembre 2026 (Track Record e Season Simulator)

### 50. Track Record — editor e output
- La tabella usa l'ordine Rank, Contestant, Photo, colonne episodio, Final Placement e PPE (PPE è l'ultima colonna). Le colonne Age e Location sono escluse.
- Il nome Contestant ha sfondo bianco. L'editor non mostra il riepilogo numerico di Queen/episodi, i conteggi dei placement o l'attribuzione della fonte, né il selettore «Vai all'episodio».
- La visibilità è gestita da un menu espandibile aperto dall'icona floppy disk. I controlli di zoom modificano esclusivamente la tabella e sono collocati nell'area inferiore a destra.
- Il selettore dei placement e quello del Final Placement usano una palette colorata. La palette finale include WINNER (oro), 2nd (argento), 3rd (bronzo), ulteriori piazzamenti ordinali e outcome come MISS CON, GUEST e OUT. Può essere aperto un solo selettore alla volta; la selezione di un valore lo chiude.
- Le statistiche individuali delle Queen sotto la tabella sono inizialmente chiuse, mostrano la fotografia e si espandono in sola lettura. Le modifiche sono possibili soltanto nella tabella.
- Il salvataggio della Track Record è disponibile sotto la tabella. L'esportazione PNG cattura esclusivamente la tabella; CSV/Excel seguono lo stesso ordine delle colonne.

### 51. Season Simulator — presentazione e interazioni
- Le fotografie delle Queen devono essere centrate e quadrate nei reveal, nelle card delle finaliste, nel lipsync e nella cerimonia. Nel simulatore il clic sulle immagini non deve aprire link alla fonte o pagine esterne.
- «What happened behind the scenes» apre la settimana prima della mini challenge e mostra al massimo cinque dinamiche rilevanti.
- Le Top Queens della settimana sono tre: due HIGH e una WINNER. La WINNER è selezionabile casualmente o manualmente tra le tre.
- La scelta casuale nella BTM3 attende due secondi e mostra un feedback animato sulla Queen salvata.
- Dopo l'avvio del lipsync, le scelte casuale/manuale si abilitano dopo due secondi senza attendere la fine della preview; lo stesso principio vale per la finale.
- La cerimonia presenta una Queen che resta in gara e, sotto, la Queen eliminata più piccola con la dicitura «SASHAY AWAY».
- La schermata finale non mostra più la nota esplicativa che afferma l'obbligatorietà del Lipsync for the Crown.

### 52. Catalogo Track Record — Drag Race Philippines Season 4
La struttura PH-S04 è stata aggiunta al catalogo delle strutture Track Record usando il cast e il poster già presenti nel catalogo moderno Renqd, insieme ai titoli e alle descrizioni delle dieci puntate disponibili nelle fonti pubbliche. La struttura contiene 12 concorrenti e 10 episodi. Tutti i placement, le vincitrici, le eliminazioni e i risultati restano intenzionalmente vuoti e devono essere compilati manualmente dall'utente. Non sono stati importati risultati competitivi ufficiali.


## Decision update — 1 dicembre 2026 (Track Record personale: importazione workbook)

53. L'importazione Excel/Google Sheets nella pagina Track Record è un'importazione di schede personali dell'utente, distinta dalla sincronizzazione amministrativa del catalogo Drag Race. Questa decisione autorizza esplicitamente l'utilizzo del workbook «Copia di Drag Race.xlsx» come sorgente delle Track Record personali e prevale sul precedente divieto di importare quel workbook soltanto per questo perimetro personale. Il workbook non diventa fonte del catalogo ufficiale, non crea/aggiorna franchise, Queen, stagioni o template condivisi e non trasferisce dati dal foglio HOF alla Hall of Fame Renqd.
54. L'utente deve poter analizzare il workbook, scegliere individualmente quali fogli stagione importare, selezionare/deselezionare tutti i fogli e correggere manualmente franchise e numero stagione quando il riconoscimento automatico non è certo. I fogli di supporto (HOF, 2026 circle, Punteggi e P) non sono importabili come stagioni.
55. Le Queen vengono associate al catalogo soltanto quando nome o alias producono una corrispondenza univoca. Le identità non riconosciute o ambigue vengono conservate come Queen custom nella scheda personale; non vengono create identità nel catalogo condiviso.
56. I placement riconosciuti vengono associati alle regole di scoring Renqd. I valori non riconosciuti vengono conservati come placement custom con punteggio iniziale zero, senza contribuire al PPE finché l'utente non assegna un punteggio. Il PPE viene calcolato da Renqd, non importato come valore definitivo dal workbook.
57. Le schede importate sono inizialmente PRIVATE. Un'importazione non sovrascrive una Track Record già esistente per lo stesso franchise e numero stagione; i duplicati vengono segnalati/saltati. La stagione viene considerata rankata soltanto quando almeno una Queen risulta selezionata come winner. Se nessuna winner è selezionata, la scheda resta consultabile nell'area «Da completare».
58. Il file Excel può contenere immagini incorporate molto pesanti: l'importatore deve leggere soltanto workbook, relazioni, shared strings e XML dei fogli, ignorando i media incorporati. Le fotografie mostrate in Renqd provengono dal catalogo o dai fallback già previsti, non dagli oggetti immagine incorporati nel workbook.
59. Google Sheets è accettato tramite link HTTPS accessibile in sola lettura. I link privati non accessibili senza autenticazione Google dedicata devono produrre un messaggio esplicito, senza tentativi di aggirare i permessi.


60. Hall of Fame: una Queen compare una volta per ogni stagione vinta. Se vince più stagioni dello stesso franchise o di franchise differenti, viene mostrata una scheda distinta per ciascuna vittoria, collegata alla Track Record della stagione corrispondente. Non si applica deduplicazione globale per ID o nome; l'identità della Queen resta utile soltanto per associare correttamente nome e fotografia.
61. Importazione personale: la preview deve consentire l'associazione manuale di ogni Queen non riconosciuta o ambigua a una Queen del catalogo tramite nome/alias. Se non viene scelta un'associazione, la Queen resta un'identità custom personale. Ogni record importato conserva foglio sorgente, file sorgente e timestamp, così da alimentare un registro delle importazioni.
62. Importazione personale: i fogli che non corrispondono a un franchise del catalogo possono essere associati a «Custom / Altro». Queste schede restano personali e modificabili, non creano franchise condivisi e non vengono accorpate tra loro soltanto perché hanno lo stesso numero stagione.
63. PPE importato: tutti i placement riconosciuti dalle regole Renqd contribuiscono al PPE anche quando il punteggio previsto è zero (ad esempio ELIM). I placement sconosciuti conservati con chiave IMPORT e punteggio zero sono esclusi dal PPE finché l'utente non li sostituisce con un placement riconosciuto o con una regola custom esplicitamente utilizzabile. Quando l'utente modifica una cella importata, l'elenco degli episodi conteggiati nel PPE viene aggiornato coerentemente.
64. Final Placement importato: i valori ordinali 1st, 2nd, 3rd e successivi vengono normalizzati rispettivamente in Winner, RUNNER_UP, THIRD e chiavi ordinali; valori composti o non riconosciuti vengono preservati come testo modificabile.
65. Interazione fotografie Queen: nessuna fotografia Queen in Drag Race deve aprire una fonte, una nuova scheda o attivare l'azione della card contenitore. Il comportamento si applica al componente immagine condiviso e alle immagini dirette presenti in Guess Them All e Season Simulator.


### 66. Hall of Fame — archivio per franchise (1 dicembre 2026)
La sezione Hall of Fame di `/drag-race/track-record` include un collegamento alla pagina dedicata `/drag-race/track-record/hall-of-fame`. La pagina raggruppa le vincitrici per franchise e mostra una scheda per ogni vittoria di stagione, anche quando la stessa Queen ha vinto più stagioni o franchise. Ogni scheda rimanda alla Track Record della specifica stagione. La Hall of Fame continua ad alimentarsi esclusivamente dalle vincitrici contrassegnate dagli utenti nelle proprie Track Record, senza leggere risultati competitivi ufficiali del catalogo.

### 67. Renq musicali — posizione del player
Nelle righe dei Renq musicali pubblicati, il pulsante Play è collocato nell'area terminale della riga, accanto alla medaglia quando presente. L'area mantiene un allineamento coerente anche per le posizioni prive di medaglia. La sorgente audio, la logica della preview e la riproduzione globale mutuamente esclusiva restano invariate.


## Decisione approvata — Hall of Fame personale (1 dicembre 2026)

- La Hall of Fame Drag Race è personale e deve mostrare esclusivamente le vincitrici presenti nei Track Record di proprietà dell'utente autenticato.
- Due utenti possono registrare vincitrici differenti per la stessa stagione: ciascuno visualizza soltanto la propria scelta nella propria Hall of Fame. I risultati individuali non vengono aggregati né condivisi tra profili.
- La regola vale per stagioni ufficiali e custom. Ogni vittoria resta una voce distinta per stagione, anche quando la stessa Queen vince più stagioni.
- Il filtro per proprietario deve essere applicato alla query server-side sui Track Record (owner_id = auth.uid()), non soltanto al rendering client-side. Il catalogo condiviso di franchise e Queen resta in sola lettura e non viene modificato.


### Chiarimento applicativo — Hall of Fame personale
La regola personale si applica a entrambe le superfici: la Hall of Fame incorporata nella pagina `/drag-race/track-record` e la pagina dedicata `/drag-race/track-record/hall-of-fame`. Entrambe devono derivare le vincitrici esclusivamente dai Track Record con `owner_id` uguale all'utente autenticato.

## 1 dicembre 2026 — Redesign visuale globale Renqd (approvazione utente)

Le seguenti scelte definiscono il perimetro del redesign visuale e non modificano le regole funzionali delle modalità già approvate:
- Direzione estetica: ultra-minimal, premium, contemporanea, ispirata ai pattern Apple; interfaccia chiara, superfici glass/traslucide, profondità tramite ombre diffuse e angoli molto arrotondati.
- Palette: arancione Renqd come colore d'azione principale; colori secondari e accenti variabili in base alla macro-sezione (Pokémon, Drag Race e aree generaliste).
- Tipografia: stack di sistema con priorità a SF Pro su piattaforme Apple e fallback nativi sugli altri sistemi.
- Navigazione: riprogettazione della sidebar desktop e della bottom navigation mobile.
- Contenuti: card editoriali e visuali ad alta qualità, immagini prominenti, overlay leggibili e micro-interazioni discrete.
- Motion: transizioni fluide, hover, modali e stati di caricamento coordinati; rispettare prefers-reduced-motion.
- Loading: identità Renqd all'apertura e skeleton/placeholder durante il caricamento delle schermate.
- Ambito: intera applicazione (landing, autenticazione, home, hub, ranking, profili, cataloghi, admin, player, notifiche, modali e viste mobile/desktop).
- Vincolo: interventi esclusivamente presentazionali; preservare route, permessi, dati, contratti API, logica di gioco, ranking e comportamento dei controlli. Nessuna modifica DB/schema autorizzata o necessaria per il redesign.
- Modalità di lavoro: il redesign è stato sviluppato in isolamento su `design/ultra-minimal-apple-refresh` e trasferito su `main` preservando gli aggiornamenti successivi; una sola Preview Vercel finale dopo completamento e verifiche, non un deployment per checkpoint.
- Specifica cromatica delle reference: fondo avorio, nero e arancione corallo Renqd #FF7900; mantenere card morbide, grafici essenziali e gerarchia editoriale pulita. Il secondo riferimento richiede superfici traslucide/vetro satinato, profondità, elementi flottanti, ampio respiro e interazioni curate.


## Decisioni approvate — correzioni shell, landing, SEO e superfici (1 dicembre 2026)

- Il pittogramma ufficiale nella sidebar desktop deve essere centrato e privo di riquadro, fondo, bordo e ombra decorativa.
- La sidebar desktop resta fissata al viewport per tutta la navigazione e lo scroll. Le transizioni di route non devono applicare `transform` al wrapper che contiene la shell o altri elementi fixed.
- La landing pubblica `/` non deve mostrare il banner/promozione Pokémon. Restano invariati i percorsi Accedi, Registrati e recupero credenziali.
- Il pulsante «Ho già un account» deve contenere interamente il testo, senza overflow o clipping, anche su viewport mobile.
- Il titolo e la descrizione del sito devono essere sorgenti UTF-8 corrette in metadata Next.js, Open Graph e Twitter. Il titolo canonico è «Renqd — Rank. Compare. Share.».
- Le superfici di card, menu e configurazione devono essere uniformi: i wrapper di testo non devono introdurre fondi bianchi separati rispetto alla superficie della componente.
- Per questo intervento non sono autorizzate modifiche a autenticazione, autorizzazioni, route, API, database, schema, RLS o logiche applicative.


## Decisioni approvate — correzione superfici card Drag Race e pannello catalogo (1 dicembre 2026)

- Nelle card Drag Race non devono comparire superfici o bande bianche indipendenti dietro/sopra/sotto i testi: l'intera card mantiene una sola superficie coerente e tutti i wrapper testuali/pseudo-elementi restano trasparenti.
- Nel controllo «Impostazioni catalogo», il bordo visivo appartiene al contenitore esterno. Il summary interno non deve avere un proprio bordo, pill, sfondo o ombra. L'indicatore di focus da tastiera, quando presente, deve essere esterno al summary e non alterare il layout.
- La correzione è esclusivamente visiva; comportamento details/summary, apertura/chiusura e strumenti di gestione catalogo restano invariati.


## Decisione approvata — Banner franchise e micro-interazioni (2 dicembre 2026)

- Le basi grafiche sono quelle fornite dall'utente: Pokémon Home pokemon_1, hub /pokemon pokemon_2, Name 'Em All pokemon_3; Drag Race Home dragrace_1, hub /drag-race dragrace_3, Season Simulator dragrace_4, Lalaparuza dragrace_2, Guess the Lipsync dragrace_2, Lipsync for Your Life dragrace_3, Slayoff dragrace_1.
- Pokémon: Home Dragonite e Dragapult; /pokemon Glaceon, Leafeon ed Espeon; /pokemon/name-em-all Ambipom, Milotic e Gliscor. Le attribuzioni Pokémon sono inserite esclusivamente nella pagina /attributions.
- Queen: Home Monét X Change e Joey Jay; /drag-race Valeria in Mermaid Couture ed Elektra; Season Simulator Maitetxu e Flesh; Lalaparuza Morouli e Untitled Design; Guess the Lipsync cutout high-resolution; Lipsync for Your Life Americana denim couture; Slayoff Regina dorata e dc0g3vj. Ogni file Queen è usato una sola volta nei banner.
- Tutti i banner mantengono copy e CTA a sinistra e artwork esclusivamente a destra, con personaggi più grandi e animazione hover discreta. Rispettare prefers-reduced-motion.
- Nei due banner Home non mostrare le righe descrittive «Pokémon · Collezione · Sfide» e «RuPaul · Trixie · Drag Race», né gli eyebrow «RENQD × Pokémon/Drag Race»; restano titolo e CTA.
- La pagina /drag-race/track-record non mostra un hero/banner: dopo il collegamento di ritorno inizia direttamente con la Hall of Fame.
- Modifica esclusivamente presentazionale e attribuzioni; nessuna variazione a route, permessi, dati, API, database o logiche applicative.


## Decisione approvata — Ricostruzione completa banner interni franchise (2 dicembre 2026)

Questa decisione sostituisce le regole del precedente rilascio del 2 dicembre relative ai banner delle pagine interne. I due banner della Home restano invariati e non devono essere toccati.

- Eliminare integralmente le precedenti intestazioni/banner dalle pagine interne Pokémon e Drag Race e ricostruirle con un componente condiviso dedicato, senza riutilizzare i vecchi wrapper/hero.
- Tutti i nuovi banner interni devono essere bassi e orizzontali (circa 126–148 px in funzione del viewport), con sfondo originale fornito dall'utente, testo leggibile a sinistra e artwork a destra.
- Le Queen devono essere immagini cutout direttamente posizionate sul banner: nessun container, card, cornice, riquadro, sfondo, bordo, radius o ombra del contenitore attorno a ciascuna Queen. Ammessa soltanto una leggera drop-shadow sull'immagine stessa per separarla dallo sfondo.
- I Pokémon sono trattati allo stesso modo come artwork trasparenti, senza card o riquadri individuali.
- Conservare la mappatura di sfondi e personaggi già approvata per /pokemon, /pokemon/name-em-all, /drag-race, Season Simulator, Lalaparuza, Guess the Lipsync, Lipsync for Your Life e Slayoff.
- Track Record resta priva di banner e deve iniziare con la Hall of Fame.
- Non modificare i due banner Home, route, permessi, dati, API, database o logiche applicative. Rispettare prefers-reduced-motion.


## 2 dicembre 2026 — Rifinitura copy e zoom artwork banner interni

- Confermata l'altezza attuale dei banner interni: non va modificata.
- Il copy deve stare direttamente sullo sfondo, senza pannello/riquadro, bordo, radius, shadow o pseudo-elementi; il testo non deve essere tagliato sul lato sinistro.
- Gli artwork Pokémon e Queen devono essere più zoomati. È accettabile che il crop escluda parti del corpo o dell'illustrazione, ma la parte superiore con il volto deve restare sempre visibile. Usare contenimento e ancoraggio dall'alto, non un crop centrato che possa tagliare le facce.
- La regola riguarda esclusivamente i banner interni; banner Home e relative regole restano invariati.


## 2 dicembre 2026 — Banner Guess Them All, zoom personaggi e allineamento Home

- La pagina `/drag-race/guess-them-all` deve usare il componente banner interno condiviso in tutte le schermate (configurazione, partita e risultato), con lo sfondo Drag Race già approvato. Non riutilizzare una Queen già assegnata a un altro banner: per questa intestazione si usa il palco senza cutout.
- Nei banner interni, le Queen vengono ingrandite almeno al doppio rispetto alla dimensione CSS precedente, mantenendo l'ancoraggio superiore per non tagliare i volti. Il crop delle parti inferiori è ammesso.
- Gli artwork Pokémon vengono ulteriormente ingranditi, mantenendo la parte alta del disegno visibile; l'hover deve produrre un cambiamento di scala chiaramente percepibile su tutti i Pokémon, compresi Leafeon e Milotic.
- Su richiesta esplicita del 2 dicembre, è autorizzata una sola modifica ai banner Home, in deroga al precedente vincolo di non modificarli: spostare il copy più a sinistra e ridurne leggermente la dimensione, così che resti interamente nella parte sinistra dell'overlay. Sfondi, artwork, CTA e composizione generale Home restano invariati.


## 2 dicembre 2026 — Editor owner per artwork dei banner e correzioni UI

- Tutti i banner interni e i due banner Home espongono, esclusivamente al ruolo OWNER, una matita per ciascun artwork Queen o Pokémon.
- L'editor consente di regolare zoom, posizione orizzontale/verticale, sostituire l'immagine tramite upload JPG/PNG/WebP o URL HTTPS e ripristinare l'immagine originale. Le regolazioni sono persistenti e condivise.
- Le impostazioni sono conservate in `site_visual_settings`; la lettura è pubblica, la scrittura è consentita soltanto a un profilo OWNER. I file sono conservati nel bucket pubblico `banner-artwork`, con upload riservato all'OWNER.
- La sidebar desktop è renderizzata sotto `document.body` tramite portal per evitare containing block creati dai wrapper di route.
- Nei Renq pubblicati, testi, metadati e azione «Apri classifica» devono mantenere contrasto bianco sul visual; metadati e CTA non devono introdurre fondi bianchi separati.


## 2 dicembre 2026 — Contrasto card Renq pubblicati

- Le card dei Renq pubblicati e le card della collezione in Rankings usano superfici scure con testi bianchi ad alto contrasto.
- Metadati, badge tipologia e azione «Apri classifica» non devono introdurre fondi bianchi autonomi; le immagini di copertina inline restano preservate.


## 2 dicembre 2026 — Anteprima live dell'editor artwork

- Durante la modifica OWNER, zoom, posizione e sostituzione immagine si riflettono in tempo reale sull'artwork del banner sottostante; la preview nel pannello segue le stesse coordinate e trasformazioni.
- Le modifiche live restano temporanee fino al salvataggio; chiudere l'editor senza salvare non modifica le impostazioni persistenti.
- Le matite della Home intercettano il clic, impedendo la navigazione del Link-card sottostante; i controlli artwork sono sovrapposti al layer cliccabile.


### Decisioni approvate il 2 dicembre 2026 — editor visuale dei banner
- L'editor OWNER è un pannello laterale persistente, non un modal, per mantenere visibile il banner reale durante ogni modifica.
- I controlli dell'editor non devono essere discendenti interattivi delle card/link di navigazione: l'editing non deve attivare il collegamento sottostante.
- L'editor consente modifica indipendente degli artwork (sostituzione, zoom, posizione), dello sfondo (colore e immagine) e del testo, inclusi colori applicabili a selezioni di caratteri/parole.
- Gli aggiornamenti sono mostrati in anteprima live e salvati soltanto su conferma; annullare/chiudere ripristina lo stato salvato.
- I bagliori/drop-shadow e gli ingrandimenti decorativi hover sugli artwork Home sono rimossi.


### Decisione approvata il 2 dicembre 2026 — pannello editor mobile
- Il pannello OWNER dell'editor banner deve poter essere trascinato liberamente in qualsiasi posizione visibile del viewport. Il trascinamento avviene dalla testata del pannello, senza interferire con i controlli o il contenuto sottostante; la posizione resta mantenuta mentre si cambia tra gli strumenti dell'editor nella sessione corrente.


## 2 dicembre 2026 — Track Record: allineamento funzionale a Quint

- Quint è il riferimento funzionale per la logica competitiva del Track Record: gestione delle eliminazioni e delle uscite, ritorni in gara, combinazioni di placement, piazzamenti speciali di finale, parità e stato TBA per le concorrenti ancora attive.
- Renqd conserva integralmente la propria architettura, le route, l'autenticazione, i permessi, la persistenza Supabase e il formato record JSON già esistente. Nessuna migrazione di schema è richiesta per le estensioni, che restano nel payload JSONB del singolo Track Record.
- Il placement di uscita compila automaticamente OUT nelle successive celle vuote. OUT è testo ordinario, senza colore, badge o formattazione speciale; le celle già valorizzate non vengono sovrascritte.
- La palette competitiva include i placement standard, le uscite e i rientri, i placement speciali e le combinazioni Quint. Le combinazioni RTRN/QUIT/DISQ/DEPT vengono conservate come valori espliciti del record.
- Borders e Subtexts sono livelli indipendenti dal placement e vengono memorizzati per singola cella. Sono disponibili i set predefiniti Quint e la possibilità di aggiungere bordi e subtexts personalizzati.
- L'ordine delle Queen è modificabile con drag-and-drop; il ranking competitivo visualizzato è calcolato con la logica Quint e non dipende dal PPE numerico. Le stagioni custom possono riordinare gli episodi; per le stagioni recuperate dal catalogo è consentito modificare nome, sottotitolo, mini challenge, maxi challenge e brano lipsync senza modificare il roster ufficiale.
- Sono previsti Undo/Redo, scorciatoie da tastiera Ctrl/Cmd+Z e Ctrl/Cmd+Shift+Z e impostazioni di aspetto persistenti per visibilità di Rank/foto, font, dimensione del testo, spaziatura, dimensione foto e compilazione automatica OUT.
- L'importazione Excel/Google Sheets deve distinguere intestazioni, righe descrittive degli episodi e righe delle concorrenti; i nomi degli episodi e delle challenge non devono mai essere interpretati come placement. I sottotitoli vengono conservati nei metadati degli episodi.
- Precisazione tecnica sul PPE: il codice sorgente Quint verificato non contiene una formula numerica PPE né una tabella di punteggi per placement. Quint determina il ranking competitivo, non un valore numerico Points Per Episode. Per non inventare una formula attribuendola a Quint, il PPE numerico Renqd resta un dato informativo legacy e non partecipa al ranking finale. Un eventuale nuovo algoritmo numerico PPE richiede una specifica distinta.
- Questa decisione prevale sulle precedenti indicazioni di usare il foglio Punteggi del workbook come fonte del ranking: il workbook è una sorgente di dati per l'importazione personale, non la fonte delle regole competitive.

- Sono adottati anche i comportamenti visivi per-colonna di Quint: numerazione automatica TOPn e BTMn, variazione del colore per vittorie multiple e doppie eliminazioni, e variante BTM hot-pink quando più concorrenti sono salvate senza eliminazioni nella stessa puntata. Le palette predefinite riprendono i colori e i set di Border/Subtext del sorgente Quint.


### Decisioni approvate il 2 dicembre 2026 — semplificazione Track Record e banner Hall of Fame

1. Nell’editor Track Record, titolo e sottotitolo episodio sono dati importati e non modificabili manualmente. Le informazioni challenge/lipsync restano gestibili secondo le funzioni esistenti.
2. Borders e Subtexts vengono rimossi dall’interfaccia e dalle celle; ogni cella contiene esclusivamente il placement.
3. Il selettore placement presenta prima WIN, HIGH, LOW, SAFE, BTM2 ed ELIM, poi gli altri valori. Il pannello è largo, compatto e deve poter uscire dall’area scrollabile della tabella.
4. La pagina Hall of Fame usa il banner Drag Race condiviso e il relativo sistema OWNER di modifica artwork.
5. Nella Home Pokémon, le animazioni hover si attivano sul singolo artwork Pokémon, non sul contenitore/card.


## 2 dicembre 2026 — Correzioni UX Pokémon, profili, commenti pubblici e Name ’Em All

- Tutte le card delle modalità Pokémon nella hub devono usare lo stesso fondo bianco già approvato per Ultimate Favourite; nessuna card mantiene un gradiente diverso.
- Le pagine `/u/[username]` fanno parte dell'area autenticata della piattaforma e devono ereditare header e sidebar condivisi di `(platform)`.
- I Renq completati con visibilità `LIVE`, profilo proprietario pubblico e nessuna condizione di blocco devono mostrare i commenti e consentire agli utenti approvati di commentare. I Renq privati, nascosti, eliminati o appartenenti a profili privati restano esclusi. Le regole social specifiche di Name ’Em All restano separate e invariate.
- I wrapper di impostazione/revisione del builder (`builder-step`, `builder-review` e `review-card`) non devono imporre un fondo bianco: devono lasciare visibile il fondo della pagina.
- Al completamento di una partita solo Name ’Em All, mostrare una breve animazione di vittoria, quindi passare automaticamente al risultato salvato. Dal risultato deve essere possibile iniziare una nuova partita; tornando alla pagina dopo la navigazione deve restare disponibile la CTA per una nuova partita.


## 2 dicembre 2026 — Revisione Track Record e Season Simulator

- I metadati degli episodi, inclusi mini challenge, maxi challenge e brano lipsync, sono dati di sola lettura nell'editor.
- Quando si seleziona una stagione già salvata, l'editor riapre direttamente il record esistente e conserva ID, placement e modifiche precedenti; non viene creato un nuovo record e non si azzera il Track Record.
- La Hall of Fame considera un solo record personale per stagione (il più recente) per evitare duplicazioni dovute a record legacy.
- La palette placement ordina i primi valori esattamente WIN, SAFE, LOW, HIGH, BTM2, ELIM; i successivi mantengono l'ordine originale. Alias e doppioni vengono mostrati una sola volta.
- Il pannello placement si apre vicino alla cella/final placement selezionata, resta fixed fuori dal clipping della tabella ed è trascinabile.
- Nel Season Simulator le card del cast restano bianche ma nomi e valori numerici delle statistiche sono scuri e leggibili: il problema segnalato è di contrasto CSS, non di caricamento dei dati.
- Rimossi «SOURCE ENGINE · 2026», il riepilogo tecnico «Queen stats: …» e la frase «Genera la prossima puntata…».
- Le Queen HIGH sono mostrate prima, mentre l'annuncio della Challenge Winner avviene nella schermata successiva.
- Il lipsync si avvia con «Avvia lipsync»; al termine della preview vengono proposti «Random» e «Pick» per la scelta della vincitrice.
- «Custom stat» è un pulsante espandibile che permette di modificare i sette valori della Queen selezionata (0–15).

## 2 dicembre 2026 — Editor banner e uniformità Season Simulator

- Nei banner interni Pokémon e Drag Race l'OWNER può modificare sia il titolo sia il sottotitolo.
- Nell'editor artwork il campo «Ordine livello» usa valori interi da 1 a 99; un valore più alto porta l'artwork davanti agli elementi con valore inferiore. La configurazione è salvata nel payload grafico esistente, senza migration.
- Il Season Simulator mostra tre Top Queens includendo la Challenge Winner e due HIGH; la schermata successiva mantiene la scelta/conferma della Winner.
- Le fasi Mini Challenge prive di contenuto sono nascoste.
- Tutti i flussi Lipsync condividono la stessa presentazione: card di pari dimensione, song card centrata, superficie performance trasparente, selezione Winner con conferma verde animata e senza il messaggio testuale di fine performance.
- La schermata Shantay, You Stay usa una card celebrativa con immagine contenuta, nome valorizzato e palette chiara; non deve tornare al pannello nero precedente.
- Nessuna modifica a schema, database, RLS o permessi. Verifiche automatizzate, build, deployment e test manuale autenticato restano condizioni separate.

### Decisioni approvate il 2 dicembre 2026 — Season Simulator

- Dopo Judging, la schermata **Top Queens** mostra tre Queen tutte con placement HIGH. La Winner non deve essere già evidenziata: viene estratta casualmente quando si preme Avanti e si entra nella schermata Winner; in quella schermata resta disponibile Pick manuale.
- La schermata **Bottom** ospita anche la performance lipsync. Entrando non deve essere pre-selezionata una Winner. L'utente avvia il lipsync, le card performano e la scelta avviene solo tramite Random (animazione di rivelazione di 3 secondi) o Pick, cliccando direttamente una delle card animate.
- La schermata Lipsync separata va saltata quando non contiene contenuto distinto: da Bottom, dopo la scelta richiesta, Avanti porta direttamente alla cerimonia. Mantenerla soltanto se un formato futuro richiede passaggi autonomi non rappresentabili nella schermata Bottom.
- La scena stage di `.ss-episode-step` non deve applicare il background-image gradiente; mantenere il testo bianco.


### Decisioni approvate il 2 dicembre 2026 — Guess Them All

- La card Guess Them All nell'hub Drag Race mostra due Queen provvisorie come artwork sovrapposto.
- Gli artwork sono due slot modificabili tramite `BannerArtImage` e il pannello banner OWNER, con banner ID `drag-race-guess-them-all`. Gli asset iniziali sono placeholder e potranno essere sostituiti dall'OWNER senza modifiche al codice.


### Decisioni approvate il 2 dicembre 2026 — Guess Them All

- Le etichette della navigazione tra franchise/stagioni devono restare leggibili anche quando i nomi sono lunghi: consentire il wrapping e mantenere la navigazione orizzontale scorrevole.
- I suggerimenti di autocomplete devono includere tutte le Queen del catalogo, indipendentemente dai franchise e dalle stagioni selezionati per la partita. La selezione non amplia il pool valido: le Queen fuori partita restano risposte non corrette.

## 2 dicembre 2026 — Riprogettazione narrativa del Season Simulator

- La narrazione del Season Simulator deve avere continuità tra gli episodi e utilizzare i dati effettivi della stagione: Queen attive, challenge, mini challenge, placement, vincitrici, bottom, salvataggi, eliminazioni, rientri e cronologia delle relazioni.
- La schermata «What happened behind the scenes» presenta un massimo di cinque dinamiche rilevanti, selezionate in base agli archi competitivi delle Queen e all'evoluzione dei rapporti.
- I confessionali devono distinguere la voce delle Queen usando le skill già disponibili nel catalogo e il loro momento nella competizione; evitare di riproporre la stessa battuta alla stessa Queen nella medesima stagione.
- La prima puntata non deve contenere un recap inventato di una puntata precedente.
- La narrazione è descrittiva e non può modificare scoring, placement, vincitrici, eliminazioni, ritorni, twist, casualità o altre regole competitive.
- Conservare la compatibilità con le sessioni già salvate e i vecchi episodi che non contengono le nuove sezioni narrative. Nessuna nuova tabella o migration Supabase è autorizzata o necessaria.

### Decisione approvata il 2 dicembre 2026 — artwork Guess Them All nella pagina Drag Race

- Nella sola pagina `/drag-race` non devono essere mostrate le due immagini decorative delle Queen provvisorie sulla card «Guess Them All».
- La rimozione è limitata alla home Drag Race: non eliminare gli asset, non modificare l'editor artwork/banner e non cambiare la resa delle immagini nelle altre pagine o nei banner.


## Decisioni approvate il 3 dicembre 2026 — Rumix, catalogo audio e archivi

1. Rumix introduce tre sezioni: **Verses**, **VOTY (Verse of the Year)** e **Rumixes**. Le quattro modalità di ranking sono quelle già esistenti in Renqd: Speed, Battle, Renq e Grade. La pubblicazione usa il flusso standard dei Renq, con categoria applicativa dedicata «Drag Race» e tipo/contenuto «Verses», «VOTY» o «Rumixes».
2. Il catalogo è amministrato tramite un workbook Excel aggiornato dinamicamente dal database. Il workbook contiene un solo foglio dati; ogni riga rappresenta un verso. Colonne: ID CANZONE, Queen, Canzone, Anno, Franchise, Stagione, Inizio verso, Fine verso, Lyrics verso, ID VERSO. ID VERSO è generato da Renqd e deve essere conservato negli export/import successivi.
3. **ID CANZONE** identifica una specifica canzone/versione. Ogni file audio viene nominato `IDCANZONE_Nomecanzone.mp3`; l'ID iniziale deve coincidere con il codice della versione già registrata nel catalogo. Versioni diverse sono record indipendenti.
4. Per ogni versione di una canzone una Queen ha un solo verso. Se la Queen ha più parti nella stessa canzone, lyrics e informazioni sono raccolte in un'unica riga; Inizio verso/Fine verso identificano la prima parte da riprodurre. Il player riproduce soltanto tale prima parte.
5. Le Queen, le stagioni, i franchise e le partecipazioni sono collegati al catalogo Drag Race esistente. Una Queen può essere associata a una stagione solo se risulta nel relativo cast. Le stagioni speciali sono incluse; i filtri usano i dati presenti nel catalogo.
6. ADMIN può aggiungere versi tramite form con gli stessi campi del workbook; ADMIN non può cancellare né modificare i versi. OWNER può importare/correggere il workbook, scaricare il workbook aggiornato, gestire canzoni/versioni e audio, eliminare logicamente e ripristinare versi.
7. L'eliminazione dei versi è soft delete; il cestino OWNER consente il ripristino. Le importazioni Excel sono validate integralmente e applicate in modo atomico: se una riga è invalida, nessuna riga del workbook viene applicata.
8. VOTY usa l'anno di inizio della stagione/broadcast; comprende tutte le franchise e i versi delle stagioni che iniziano nell'anno selezionato. Tutti i versi dell'anno partono selezionati e l'utente può rimuoverne alcuni prima di avviare il ranking. Il catalogo dell'anno corrente si aggiorna con i nuovi versi. Un VOTY già pubblicato non cambia automaticamente; l'autore può aggiornarlo manualmente attraverso l'editor standard, con revisioni.
9. Rumixes comprende le canzoni originali delle challenge Drag Race, tutte le franchise e le versioni indipendenti. Sono previsti selezione manuale, «Seleziona tutte», «Aggiungi tutte» e filtri per anno, franchise, stagione, tipo stagione e ricerca. Non viene introdotto un limite artificiale al numero di elementi del ranking.
10. I testi lyrics sono consultabili tramite un controllo espandibile accanto a ogni elemento in tutte le modalità, inclusa la Reveal. Le lyrics sono mostrate nel ranking senza essere esposte automaticamente prima dell'espansione.
11. La strategia audio è un **player proprietario Renqd**. L'OWNER carica MP3 autorizzati; nessun provider esterno di streaming e nessuna pubblicità. Le canzoni senza audio restano nel catalogo ma non sono selezionabili nei ranking. L'OWNER conferma di possedere i diritti o l'autorizzazione per archiviare e riprodurre il file.
12. **Cloudflare R2** è l'archivio audio privato; Supabase resta il database. I bucket non sono pubblici. Il backend emette URL firmati temporanei; il browser non riceve credenziali permanenti. L'audio è collegato alla versione tramite ID CANZONE e chiave oggetto R2, non tramite URL compilati nell'Excel.
13. VOTY e Rumixes pubblicati sono raccolti in un archivio consultabile interno a Renqd. Le revisioni del Renq pubblicato aggiornano lo snapshot archivio senza cancellare lo storico delle revisioni.
14. La pagina Rumix include un banner con due artwork Queen sostituibili e riordinabili dall'OWNER. La card Rumix è collocata sotto la griglia 2×2 dei moduli Drag Race.


## Decisioni approvate — uniformità UX Rumix (3 dicembre 2026)

1. Nella home `/drag-race`, Rumix è una card standard identica alle altre modalità. Su desktop le cinque card sono disposte in due righe: tre nella prima e due centrate nella seconda.
2. Il banner della pagina Rumix utilizza integralmente il componente condiviso `FranchiseBanner`, come Lalaparuza e le altre pagine Drag Race: sfondo, testo, sottotitolo, segmenti colorati, posizione del testo e artwork Queen sono gestiti dal medesimo editor. Non deve esistere un editor separato «Modifica artwork del banner».
3. Verses, VOTY e Rumixes sono tre card con lo stesso design delle modalità di Lalaparuza. Il clic apre/chiude il menu di configurazione corrispondente; al massimo un menu è aperto alla volta e inizialmente tutti i menu sono chiusi.


### Chiarimento approvato il 4 dicembre 2026 — validazione e identità dei concorrenti Reality TV

- L'appartenenza al cast è determinata dal contesto della fonte: sezioni roster e tabelle con una colonna esplicita per concorrente/partecipante/naufrago/housemate/castaway, non dalla presenza di una biografia su Wikipedia.
- Il nome visualizzato preferisce il titolo canonico completo della pagina personale. I nomi d'arte e i nomi pubblici composti da una sola parola restano validi quando sono effettivamente il nominativo del partecipante nella fonte.
- La deduplicazione usa, in ordine, l'identificativo Wikidata condiviso, la pagina canonica risolta tramite redirect e l'identificativo stabile della pagina. Due nomi vengono uniti soltanto quando la fonte ne dimostra l'identità comune.
- Sono esclusi intestazioni e dati di gioco, stati, statistiche, righe descrittive, pagine non personali e stringhe che contengono elenchi di più nomi. Un elemento deve corrispondere a una singola pagina/persona collegata dal roster.
- Wikipedia non è un requisito di ammissione al cast: resta soltanto un eventuale arricchimento fotografico. I partecipanti senza pagina biografica o senza fotografia verificabile non vengono esclusi.


## 4 dicembre 2026 — Revisione delle fonti fotografiche Reality TV (decisione sostitutiva)

- **Fandom è utilizzato esclusivamente per individuare reality, edizioni, cast e identità dei partecipanti. Non deve essere interrogato per recuperare fotografie o file immagine**: niente PageImages, file collegati alle pagine, imageinfo o URL immagine provenienti da Fandom.
- Le sole fonti ammesse per le fotografie di programmi, stagioni e concorrenti sono Wikipedia e Wikimedia Commons. Wikipedia va interrogata richiedendo immagini con licenza libera; Wikimedia Commons è il fallback quando non è disponibile un'immagine Wikipedia idonea.
- L'associazione tra concorrente e fotografia deve basarsi sull'identità verificata: preferire il QID Wikidata già risolto dalla pagina personale Fandom e verificare che corrisponda alla pagina Wikipedia; senza QID è ammesso soltanto il titolo personale esatto, non una semplice somiglianza tra parole o nomi.
- Su Commons, quando disponibile, usare il QID per restringere i risultati alla persona rappresentata; senza QID accettare soltanto risultati la cui descrizione o nome file contenga il titolo completo esatto. Non usare corrispondenze basate soltanto su token parziali.
- Restano obbligatori HTTPS, formato e dimensioni minime, licenza riutilizzabile esplicita e conservazione di fonte, file, licenza, URL licenza e attribuzione. Fair use, licenze non commerciali, ND, sconosciute o non verificabili sono escluse.
- Se non esiste una corrispondenza affidabile e riutilizzabile, non mostrare alcuna fotografia e mantenere il placeholder Renqd. Non sostituire mai una persona con un omonimo o un'immagine genericamente simile.
- Questa decisione sostituisce le precedenti indicazioni del 4 dicembre che autorizzavano Fandom come prima fonte fotografica e limitavano Wikipedia/Commons a fallback facoltativi. La provenienza del cast resta Fandom e non cambia.


## 4 dicembre 2026 — Allineamento tipografico delle card Drag Race

- Nella home `/drag-race`, il blocco testuale delle cinque card deve usare un allineamento coerente: eyebrow, titolo e descrizione centrati sullo stesso asse.
- Le descrizioni non devono iniziare a sinistra mentre eyebrow e titolo sono centrati. L'icona e il CTA mantengono il proprio posizionamento nel layout della card.
- La regola è circoscritta alle card della home Drag Race (`.drag-race-pop-card-copy`), senza alterare card o componenti di altre sezioni.


### Decisione approvata il 4 dicembre 2026 — risoluzione Reality TV e immagini Wikimedia

- Le community Fandom già mappate esplicitamente o curate nel codice sono fonti autorevoli per la relativa ricerca: la ricerca non deve scartarle perché un controllo preliminare su titoli/categorie non riconosce il layout della wiki. La verifica effettiva delle pagine avviene quando si caricano edizioni e cast; gli errori upstream devono essere esposti come errori, non trasformati in «nessun risultato».
- Per immagini di reality ed edizioni si può usare anche l'immagine P18 di Wikidata, ma soltanto quando etichetta o alias dell'entità corrispondono esattamente al titolo richiesto. Il file Commons deve comunque superare tutti i controlli già previsti di formato, dimensioni e licenza riutilizzabile.
- Fandom resta esclusa dal recupero fotografico. Nessuna immagine protetta da copyright o con licenza non verificata può essere usata come scorciatoia.


### Decisione approvata il 4 dicembre 2026 — gerarchia definitiva delle fotografie Reality TV

Questa decisione sostituisce le precedenti regole che escludevano Fandom dalle immagini e che filtravano le foto di pagina in base alla licenza:

1. Per reality, edizioni/stagioni e concorrenti si usa prima l'immagine principale effettivamente presente nella pagina Wikipedia corrispondente. Non applicare `pilicense=free` né scartare la foto perché la licenza non è classificata come Creative Commons.
2. Se la pagina Wikipedia non esiste o non contiene un'immagine, usare la foto principale della pagina Fandom corrispondente.
3. Se anche Fandom non offre una foto, mostrare il placeholder Renqd.
4. Non sostituire la foto della pagina con una ricerca generica di file non collegati alla pagina della persona o del programma.
5. La gerarchia è identica per reality, stagioni/edizioni e concorrenti. Conservare comunque la provenienza e i metadati disponibili per trasparenza e attribuzione.


## 2026-12-06 — Soundcheck: modalità musicali

### Ambito
- Aggiungere Soundcheck come area di Renqd con due esperienze: **Guess the Song** e **Top Fan**.
- Riutilizzare il catalogo già presente: iTunes Search per brani e anteprime, MusicBrainz per artisti e discografie. Spotify resta un collegamento esterno, non il provider delle anteprime.
- Soundcheck resta accessibile esclusivamente agli account autenticati e approvati di Renqd.

### Guess the Song
- Filtri combinabili per categorie predefinite (Italian Hits, International Hits, Eurovision, Sanremo, Disney, TikTok, Summer Hits), categorie personalizzate, playlist, generi, artisti e lingue selezionabili.
- Numero domande configurabile da 5 a 50, predefinito 10.
- Difficoltà Easy, Medium e Hard. Easy senza timer come impostazione iniziale; timer configurabile da 5 a 60 secondi.
- Quattro opzioni con titolo e artista; copertina e reveal dopo ogni risposta.
- Anteprima iTunes fino a 30 secondi quando disponibile; inizio dall'inizio o casuale. Il seek casuale è usato solo se supportato dal file/player, altrimenti si parte dall'inizio. Riascolti illimitati.
- Punteggio base +1; bonus velocità fino a +0,50 proporzionale al tempo residuo; errore −0,25; skip −0,50. Moltiplicatori combo progressivi: ×1,25 da 3 risposte, ×1,50 da 5, ×1,75 da 7, ×2 da 10. Errore o skip azzera la combo. Bonus velocità, moltiplicatori, penalità errore e penalità skip sono interruttori indipendenti.

### Top Fan
- Uno o più artisti, selezionabili tramite ricerca del catalogo, suggerimenti popolari o scelta casuale.
- Le domande sono distribuite equamente tra gli artisti scelti.
- La discografia usa le registrazioni/release disponibili in MusicBrainz, abbinate alle anteprime iTunes quando disponibili. Versioni originali, live, remix e alternative restano distinte quando il catalogo le identifica come release/recording differenti.
- Difficoltà Easy, Medium, Hard e Random. Easy senza timer; Medium e Hard usano lo stesso timer fisso di 20 secondi; Random sceglie la difficoltà per brano e mantiene la durata fissa per le difficoltà a tempo.
- Le fasce Top Fan (Top 0,01%, 0,1%, 1%, 5%, 10%, 25%, 50%) sono soglie di prestazione normalizzate sul punteggio della singola partita, non percentili statistici misurati rispetto alla popolazione Renqd.
- Un badge per artista, collezione personale e visualizzazione nella collezione pubblica del profilo quando il profilo è pubblico.

### Multiplayer e persistenza
- Lobby pubbliche all'interno di Renqd, solo per account approvati, massimo 8 partecipanti.
- Battle Royale: domanda condivisa; una risposta errata non chiude il turno e gli altri possono ancora rispondere; la prima risposta corretta chiude il turno.
- Parallel Play: stesso set di domande, avanzamento indipendente per partecipante.
- Parità ex aequo. L'organizzatore che abbandona annulla la sfida; un partecipante non organizzatore può uscire senza interrompere la lobby.
- Le sfide personalizzate sono salvabili. Risultati, record, statistiche e generi selezionati vengono persistiti.

### Limiti tecnici dichiarati
- L'ordinamento dei risultati iTunes è usato come proxy di popolarità per stimare la difficoltà: non è un valore ufficiale di popolarità del brano.
- Le anteprime iTunes possono mancare o avere durata variabile; il gioco non deve inventare o garantire un'anteprima quando il provider non la fornisce.

- La normalizzazione percentuale Top Fan usa il massimo teorico effettivo di ciascuna domanda: il bonus velocità entra nel denominatore soltanto per le anteprime con timer attivo. Questo evita di penalizzare una partita Easy senza timer.


## Aggiornamento 6 dicembre 2026 — Soundcheck: regole di punteggio definitive

Le seguenti regole traducono in configurazione di gioco le scelte approvate per Soundcheck:

- Ogni risposta corretta assegna 1 punto base.
- Bonus velocità: massimo +0,50, proporzionale al tempo residuo della domanda. Non si applica alle domande senza timer.
- Moltiplicatori combo progressivi: 1–2 risposte corrette consecutive ×1; 3–4 ×1,25; 5–6 ×1,50; 7–9 ×1,75; da 10 ×2.
- Risposta errata: −0,25 punti; brano saltato: −0,50 punti. Entrambe le penalità azzerano la combo.
- Bonus velocità, moltiplicatori, penalità errore e penalità skip sono quattro opzioni indipendenti nella configurazione della partita. Il punto base non è disattivabile.
- La fascia Top Fan è calcolata sul punteggio normalizzato della singola partita, con soglie 99 / 97 / 93 / 85 / 75 / 60 / 45 per le etichette Top 0,01% / 0,1% / 1% / 5% / 10% / 25% / 50%. Le etichette sono fasce di prestazione e non percentili statistici della popolazione Renqd.
- La durata massima riprodotta dal player è 30 secondi; la durata effettiva resta limitata al file di anteprima restituito dal catalogo. Il seek casuale è utilizzato esclusivamente se il player espone una posizione seekable.

- Interruzione di una partita: l'uscita esplicita e il `pagehide` inviano l'azione di uscita; inoltre il backend aggiorna `last_seen_at` e ripulisce le sessioni inattive dopo 90 secondi. Se l'organizzatore è inattivo, la sfida viene annullata; i partecipanti non organizzatori inattivi vengono rimossi senza interrompere gli altri.


## Aggiornamento 6 dicembre 2026 — Soundcheck: featuring, progressione e achievement

- Top Fan: il filtro per featuring/collaborazioni è selezionabile. Per impostazione iniziale i featuring sono inclusi; l'utente può escluderli prima di creare la sfida.
- La percentuale Top Fan è visibile già durante la partita come stima provvisoria, calcolata sui punti ottenuti rispetto al massimo teorico delle domande raggiunte. A fine partita la percentuale viene consolidata sul set completo.
- Il player interrompe ogni riproduzione dopo massimo 30 secondi, senza superare la durata effettiva del file. Il punto di partenza casuale è usato solo se il player espone una posizione seekable; in caso contrario si parte dall'inizio.
- La creazione delle sessioni e la generazione delle domande sono operazioni server-only. Il client non può invocare direttamente la RPC di creazione; il server usa la service-role key solo dopo aver verificato sessione e approvazione dell'account.

### Achievement permanenti Soundcheck
Gli achievement sono salvati una sola volta per utente, mostrati nella collezione personale e nella collezione pubblica quando il profilo è pubblico:
- **First Challenge:** prima partita completata.
- **Perfect Score:** tutte le domande corrette, nessun errore e nessuno skip.
- **No Mistakes:** almeno una risposta corretta e zero risposte errate (gli skip non sono errori).
- **Speed Demon:** almeno cinque risposte corrette a tempo e almeno l'80% con bonus velocità pari o superiore a 0,40.
- **Streak Master:** combo di almeno 10 risposte corrette.
- **Discography Master:** Top Fan con almeno 20 domande, almeno il 90% corretto e nessun errore o skip.
- **Ultimate Fan:** Top Fan con almeno 20 domande, tutte corrette e combo di almeno 10.
- **Artist Collector:** badge conquistati per almeno 10 artisti distinti.

Le fasce Top Fan Top 0,01%, 0,1%, 1%, 5%, 10%, 25% e 50% restano fasce di prestazione calcolate sul punteggio personale della partita, non percentili statistici della popolazione Renqd.


## 2026-12-06 — Soundcheck: achievement e integrità dei risultati

### Achievement speciali
- **Perfect Score**: tutte le domande corrette, nessun errore e nessuno skip.
- **No Mistakes**: almeno una risposta corretta e nessuna risposta errata; uno skip non invalida questo traguardo.
- **Speed Demon**: almeno 5 risposte corrette con timer, con bonus velocità pari ad almeno 0,40 in almeno l'80% di esse.
- **Discography Master**: Top Fan da almeno 20 brani, almeno 90% corrette e nessun errore o skip.
- **Streak Master**: combo di almeno 10 risposte corrette.
- **Ultimate Fan**: Top Fan perfetto da almeno 20 brani con combo di almeno 10.
- **First Challenge**: prima partita completata.
- **Artist Collector**: badge per almeno 10 artisti distinti.
- La collezione mostra tutti gli achievement, distinguendo quelli sbloccati da quelli ancora da conquistare, sia nella pagina personale sia nella collezione pubblica consentita dalle impostazioni privacy.

### Integrità e progressione
- La RPC di creazione sessione non è eseguibile da `authenticated` né da `anon`: è riservata a `service_role`. L'API server verifica prima l'identità e lo stato APPROVED dell'utente, genera le domande dal catalogo e crea la sessione tramite il client server-only.
- La stima percentuale Top Fan durante la partita è provvisoria e considera il massimo teorico delle domande già affrontate; a fine partita usa tutte le domande. Il bonus velocità entra nel denominatore solo per domande con timer attivo.
- I metadati di risposta conservano timer e bonus velocità per verificare gli achievement senza fidarsi del client.
- Le anteprime sono abbinate anche all'album quando possibile; se il titolo è ambiguo tra versioni diverse e non esiste un abbinamento affidabile, non si attribuisce una preview potenzialmente errata.


## Aggiornamento 6 dicembre 2026 — Redesign UI Soundcheck

- La grafica Soundcheck precedente in tema dark è sostituita da una nuova identità visiva chiara, editoriale, moderna e mobile-first; non è sufficiente una variazione cromatica dei CSS: devono essere ripensati gerarchia, layout, componenti e schermate dell'esperienza.
- La nuova UI usa superfici chiare, tipografia editoriale, accenti caldi e illustrazioni CSS originali. Tutte le schermate (hub, configurazione, lobby, gameplay e risultati) devono mantenere la stessa identità.
- La home /home deve mostrare un banner dedicato a Soundcheck con collegamento diretto a /soundcheck.
- Soundcheck resta nella navigazione desktop, ma **non deve comparire nella barra di navigazione mobile**. L'accesso da mobile avviene dal banner in home.
- Il modello chiuso e le guardie di autenticazione restano invariati.


## Aggiornamento 6 dicembre 2026 — UI mobile e inviti Soundcheck

- La barra mobile adotta una UI premium con effetto frosted glass, icone essenziali, stato attivo verde e pulsante Crea in evidenza. Mantiene cinque voci: Home, Scopri, Crea, Attività e Profilo.
- Soundcheck **non** viene aggiunto alla barra mobile: resta raggiungibile dal banner in Home e dalla navigazione desktop, in coerenza con la decisione precedente.
- Il banner Soundcheck in Home usa una direzione minimal Apple/Spotify: composizione ariosa, tipografia netta, disco e waveform astratti, CTA breve e accento verde.
- Il proprietario di una lobby può invitare account approvati cercandoli per username. L'invito è persistente, l'utente destinatario lo trova nella sezione Inviti ricevuti dell'hub Soundcheck e può accettarlo o rifiutarlo.
- I posti degli inviti pendenti rientrano nel limite massimo di 8 giocatori. Gli inviti vengono chiusi quando la lobby passa fuori dallo stato LOBBY.
- La ricerca e l'intero ciclo invito rispettano i blocchi reciproci; la tabella inviti è privata con RLS forzata e le RPC applicano i controlli di identità, approvazione e proprietà della lobby.
