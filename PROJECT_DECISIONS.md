# Renqd — Decisioni di progetto vincolanti

> **Documento da leggere integralmente prima di ogni intervento su Renqd.**
>
> Questo file raccoglie le decisioni esplicite dell'utente emerse nelle conversazioni di progetto. Non è una lista di suggerimenti: le regole qui riportate sono vincoli per analisi, codice, database, interfaccia e deployment.
>
> **Ultimo aggiornamento:** 24 novembre 2026  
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
   - test funzionale effettivamente eseg���q�^