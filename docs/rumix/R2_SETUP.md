# Rumix — configurazione Cloudflare R2

Renqd usa Supabase per database, relazioni e autorizzazioni e Cloudflare R2 per conservare i file audio. Il bucket deve rimanere **privato**: il browser non riceve mai credenziali permanenti e l'audio viene servito tramite URL firmati a scadenza breve.

## 1. Bucket

Creare un bucket R2 Standard, ad esempio:

`renqd-rumix-audio`

Non abilitare l'accesso pubblico e non associare un dominio pubblico al bucket.

## 2. Token API

Creare un token S3 API con permessi di lettura e scrittura limitati al solo bucket Rumix. Conservare Access Key ID e Secret Access Key nel secret store Vercel, mai nel repository.

## 3. Variabili Vercel

Configurare per gli ambienti Production, Preview e Development quando necessari:

- `CLOUDFLARE_R2_ACCOUNT_ID`
- `CLOUDFLARE_R2_ACCESS_KEY_ID`
- `CLOUDFLARE_R2_SECRET_ACCESS_KEY`
- `CLOUDFLARE_R2_BUCKET`

Il codice controlla la presenza delle quattro variabili. Se mancano, l'upload e la riproduzione restano disabilitati senza esporre credenziali.

## 4. CORS del bucket

Per l'upload diretto dal browser configurare il CORS del bucket con origini esplicite:

```json
[
  {
    "AllowedOrigins": [
      "https://renqd.app",
      "https://www.renqd.app",
      "https://renqd.vercel.app"
    ],
    "AllowedMethods": ["GET", "HEAD", "PUT"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": [
      "ETag",
      "Content-Length",
      "Content-Type",
      "Accept-Ranges",
      "Content-Range"
    ],
    "MaxAgeSeconds": 3600
  }
]
```

Per test su URL Preview Vercel aggiungere soltanto gli hostname effettivamente utilizzati, evitando wildcard ampie.

## 5. Formato e autorizzazione

- Formato accettato: MP3 (`audio/mpeg`).
- Dimensione massima per file: 50 MB.
- Nome obbligatorio: `IDCANZONE_Nomecanzone.mp3`.
- Il prefisso deve coincidere con l'ID CANZONE già creato nel catalogo.
- L'OWNER deve confermare di possedere i diritti o l'autorizzazione per archiviare e riprodurre il file.
- Il bucket non viene mai reso pubblico. Gli URL firmati sono generati dal backend e hanno durata limitata.

## 6. Verifica prima dell'attivazione

Dopo la configurazione:

1. caricare un MP3 di prova;
2. verificare HEAD/Content-Type/Content-Length;
3. riprodurre il brano da un account USER approvato;
4. verificare le richieste HTTP Range e il salto al timestamp iniziale;
5. verificare che un account non approvato e un visitatore anonimo non possano ottenere URL audio;
6. verificare sostituzione file e pulizia del vecchio oggetto.

Non considerare il player audio pronto per Production finché questi test non sono stati completati.
