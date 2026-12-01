# Renqd — recupero completo del redesign visuale

Data: 1 dicembre 2026

## Provenienza

- Sandbox recuperata: `renqd-visual-redesign`.
- Branch sorgente: `design/ultra-minimal-apple-refresh`.
- Baseline grafica: `9582b9ade36a711bf4a027a5ca43ad9060bc66e4`.
- Ultimo commit locale prima del merge con il main aggiornato: `55b7b5694dd17dc862f9afc6892e2a792c064ded`.
- Merge locale con il main: `eea5e87654ec86f93f02212e968ce4815dbe1052`.
- Pubblicazione costruita sopra il main `9f5ea9255fbe727db2e497ecf7ff8f3e69dd2e31`, senza sovrascrivere gli aggiornamenti successivi.

## Tutti i 13 commit locali recuperati

1. `2ac07484bc59c0e350ddb503c2c7573d4c96f366` — feat(ui): unify global visual system and original loading brand
2. `75d6a0633ce7425ac26cc5e17ab5e200621a6f7d` — feat(ui): restructure platform navigation and dashboard surfaces
3. `67dd04e2fa276f955e6ad2669f475fbc043d3008` — feat(ui): rebuild home dashboard hero and card system
4. `6659ecd3e6718235f02c24be4dcf5fcdefdd82b9` — style(ui): finish dashboard responsive polish and card audit
5. `94ec2b9204587fa5da97e4d86dfaecb8de149ed2` — docs: record exhaustive visual component audit
6. `74f1b5c0f7e4ae91e9bdb2a94c49f9e0077277e5` — style(ui): refine Pokémon and Drag Race hero compositions
7. `58499a4c0e0f0f06a5fc12dd15e21d54e77a962a` — style(ui): unify Pokémon and Drag Race card surfaces
8. `6c8045c63b5d1eebffaa95952df621af072ac078` — style(ui): enforce final design system over legacy cascade
9. `8920176828199304e3ece4ef6f0fb979c91fea3c` — style(ui): complete auth and landing visual cascade
10. `126a77f38a9790378baebeb59d3f127562493f37` — docs: update final visual selector audit counts
11. `bb97bb27c8de1a5460c197b893d335e5ff5ef368` — style(ui): improve contrast on primary brand actions
12. `6b8862441f2727d5dbdd73d59ce68acfd2bf5cd3` — style(ui): refine accessible accent and muted text tokens
13. `55b7b5694dd17dc862f9afc6892e2a792c064ded` — style(ui): refine accessible accent and muted text tokens

## Implementazione ripristinata

- Sistema CSS completo di 73.221 byte, suddiviso in otto moduli CSS importati da `app/complete-visual-system.css`.
- Home dashboard e banner editoriali aggiornati.
- Shell e navigazione desktop/mobile aggiornate.
- Loading brandizzato con artwork e skeleton.
- Layer visuale importato sia nel layout globale sia nella piattaforma autenticata.
- Specifica cromatica, gerarchie, superfici, componenti, responsive e accessibilità preservati.

## Verifiche sulla sandbox recuperata

- `npm run build`: PASS — Next.js 16.4.6, TypeScript, 25 pagine statiche generate.
- `npx eslint --quiet .`: PASS.
- `git diff --check`: PASS.
- Nessuna modifica a database, schema, API, permessi o logica applicativa.
- Il controllo visuale autenticato desktop/mobile resta una verifica distinta dalla build.
