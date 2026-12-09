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
