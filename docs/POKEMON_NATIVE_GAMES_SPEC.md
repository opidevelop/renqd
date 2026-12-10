# Pokémon — rebuild nativo dei tre giochi

Stato: specifica di implementazione, 9 dicembre 2026  
Branch di lavoro: `feat/pokemon-native-daily-games`  
Obiettivo: sostituire integralmente gli iframe esterni di Pokedoku, Daily Red e PokeConnections con giochi nativi Renqd. Le tre esperienze devono essere rilasciate insieme; nessuna pagina deve continuare a dipendere dal sito esterno.

## Decisioni confermate

### Pokedoku
- Griglia 3×3 con puzzle giornaliero identico per tutti gli utenti.
- Categorie possibili: tipi, generazioni, regioni e forme; devono essere rappresentate tutte le forme ufficiali.
- Autocomplete dei Pokémon, risposta validata e nessun riutilizzo dello stesso Pokémon nella griglia.
- Nove tentativi complessivi per partita, non nove per cella.
- Una risposta errata consuma un tentativo e lascia la cella vuota.
- A zero tentativi la partita termina anche se la griglia è incompleta.
- Una partita completata assegna da 80 a 100 EXP in base alle penalità/prestazione; una partita non completata assegna 0 EXP.
- La rarità deve basarsi su un indice esterno di popolarità/uso online, mai sui dati degli utenti Renqd. Il provider e la formula di normalizzazione vanno definiti e documentati prima di usare la rarità per assegnare EXP.

### PokeConnections
- Il puzzle mostra inizialmente solo 16 Pokémon, da dividere in quattro gruppi da quattro.
- I primi quattro errori non penalizzano l'EXP; dal quinto errore si applica una riduzione progressiva.
- La partita termina all'ottavo errore.
- Puzzle giornaliero condiviso, archivio degli ultimi sette giorni e modalità allenamento con puzzle casuali illimitati.
- I suggerimenti devono evidenziare un Pokémon appartenente a un gruppo ancora irrisolto.
- Se un puzzle generato ammette più soluzioni valide/ambigue, deve essere scartato e rigenerato.
- Classifiche ordinate considerando prima la soluzione, poi gli errori e i suggerimenti; il tempo è solo una statistica e non un criterio primario.

### Daily Red
- Battaglie con regole moderne.
- Avversari e difficoltà confermati:
  - Rosso — media
  - Camilla e Rocco — alta
  - Ash — altissima
  - Diantha e Lucinda — media
  - Camelia e Serena — facile
- Squadre e mosse devono essere coerenti con il personaggio.
- Massimo tre tentativi per il percorso ufficiale; il primo incontro concluso, anche se perso, fissa il risultato ufficiale giornaliero.
- La partita ufficiale deve poter essere ripresa fino al reset giornaliero.
- Dopo il primo risultato ufficiale, gli incontri successivi restano giocabili ma non modificano statistiche o EXP.

### Progressione condivisa
- EXP condivisa tra i tre giochi: massimo 100 EXP per gioco al giorno, 300 EXP complessive al giorno.
- Un completamento assegna 80–100 EXP anche quando sono presenti penalità; una partita non completata assegna 0 EXP.
- Progressione globale fino al livello 100.
- Titoli, badge e cosmetici Pokémon sbloccabili.
- Classifiche con priorità a vittorie/completamenti e poi EXP.
- Livello globale visibile nella sezione Pokémon del profilo; badge/livello visibile anche nell'hub Pokémon.
- Protezione streak condivisa: una giornata saltata per settimana non interrompe la serie; può essere consumata anche in caso di sconfitta. Non creare protezioni separate per gioco.

## Requisiti tecnici non negoziabili
- Nessun iframe o apertura del sito esterno come meccanica di gioco.
- Puzzle giornalieri deterministici lato server e uguali per tutti, con timezone Europe/Rome.
- Risposte, tentativi, completamento, EXP, streak e premi validati lato server; il client non può autoassegnarsi EXP.
- Una sola ricompensa ufficiale per modalità e data; idempotenza contro refresh, retry e richieste duplicate.
- Dati personali isolati con RLS; funzioni di scrittura con controlli di identità e account approvato.
- Stato di partita recuperabile dopo refresh e cambio dispositivo.
- Stati accessibili per caricamento, errore, vittoria, sconfitta, partita già completata e assenza di connessione.
- UI nativa coerente con il design Renqd, responsive e con animazioni rispettose di prefers-reduced-motion.
- Test automatici per generazione/validazione puzzle, scoring, idempotenza, limiti tentativi, timezone, RLS e progressione.

## Criteri di rilascio
Il lavoro non è concluso finché tutti e tre i giochi non sono nativi e funzionanti, la progressione condivisa è integrata, le migrazioni live sono applicate, i test passano e il deployment Production contiene lo stesso commit verificato. Non rilasciare una sola modalità lasciando le altre due in iframe.

## Decisioni ancora da specificare prima del calcolo definitivo
- Provider esterno e snapshot/versionamento dell'indice di popolarità per la rarità Pokedoku.
- Formula numerica esatta che converte rarità/prestazione in 80–100 EXP.
- Formula numerica delle penalità EXP di PokeConnections dopo il quarto errore.
- Curve EXP per livello e catalogo/condizioni di sblocco di titoli, badge e cosmetici.
- Dettaglio completo del sistema di battaglia (statistiche, mosse, abilità, status, AI e tie-break) e definizione precisa di come i tre tentativi ufficiali si applicano ai combattimenti.


## Implementazione nativa – stato aggiornato

### Motori e interfacce
- Le route /pokemon/doku, /pokemon/connections e /pokemon/daily-red usano componenti React nativi; non incorporano iframe.
- Pokédoku usa puzzle deterministici per data, griglia 3×3, autocomplete, scelta forma, divieto di duplicare specie e nove errori globali.
- La rarità di Pokédoku usa il ranking mensile pubblico Smogon Gen 9 OU (chaos/gen9ou-0.json), memorizzato in cache. Il ranking è esterno e non usa dati o statistiche degli utenti Renqd. Se il provider non risponde, il punteggio di completamento ricade a 80 EXP.
- PokéConnections ha archivio di sette giorni, allenamento casuale illimitato, suggerimento con evidenziazione del Pokémon e tempo registrato solo come statistica.
- Daily Red usa @pkmn/sim (Pokémon Showdown) con regole Gen 9, lotta singola 6 contro 6, abilità, strumenti, cambi, PS, mosse e Teracristallizzazione. Le squadre sono curate per gli otto Allenatori e l'IA cambia comportamento in base alla difficoltà. Lo stato della battaglia è serializzato e firmato lato server, così può essere ripreso senza fidarsi dello stato modificabile dal browser.

### Punteggi e progressione implementati
- Pokédoku: 80–100 EXP. Il bonus rarità è calcolato dalla media dei rank delle nove specie, ponderato per l'accuratezza; formula 80 + round(20 × rarità_media × accuratezza), limitata a 80–100.
- PokéConnections: 100 EXP meno 5 per ogni errore oltre il quarto, con minimo 80. Questa è la formula operativa scelta per tradurre la regola qualitativa "penalità progressiva dal quinto errore".
- Daily Red: il primo incontro concluso è quello ufficiale; anche una sconfitta assegna EXP per il completamento, da 80 a 100 in base ai superstiti e alla vittoria. Gli altri due incontri sono tentativi non ufficiali. Il limite di tre è applicato anche dal database.
- Il risultato giornaliero è idempotente per utente, modalità e data. I progressi vengono salvati sul backend.
- Livello globale fino a 100, visibile nell'hub Pokémon e nel profilo.
- Protezione streak condivisa: una sola protezione per settimana, consumata da una giornata saltata oppure da una sconfitta; una sconfitta dopo che la giornata è già stata qualificata da un altro gioco non azzera la serie.
- Ricompense iniziali: titoli ai livelli 5/10/25/50/100, cosmetici ai livelli 10/25/50, badge per prima vittoria, streak 7/30 giorni e completamento dei tre giochi nella stessa giornata.
- Classifiche giornaliere e settimanali: vittorie prima, poi EXP; per Connections gli spareggi considerano errori e suggerimenti, mentre il tempo medio è mostrato solo come statistica.

### Note di rilascio
Queste modifiche sono sul branch feat/pokemon-native-daily-games e nella PR draft #21. Non vanno considerate rilasciate finché la build preview, i test completi e l'intero flusso di gioco non sono stati verificati. Le soglie delle ricompense e la formula Connections sono scelte operative iniziali, documentate qui, non valori numerici forniti in precedenza.

### Integrità dei risultati
- I risultati vengono registrati attraverso RPC accessibili solo al ruolo service_role; le vecchie RPC non sono più eseguibili direttamente da anon/authenticated.
- Le Server Actions verificano l'identità approvata, la coerenza dei punteggi e lo stato firmato di Daily Red prima di registrare EXP o tentativi.
- I token Daily Red sono legati all'utente e alla data Europe/Rome; i token già superati vengono rifiutati.
- Le ricompense per gli utenti che avevano già progressi Pokémon sono state inizializzate con un backfill.
