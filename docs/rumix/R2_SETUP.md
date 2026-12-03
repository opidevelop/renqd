# Rumix â€” configurazione Cloudflare R2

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
    "MaxAgeSecon¶»§q«^