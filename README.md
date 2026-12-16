# Grand Line Figures — MVP gratuito

PWA dark installabile su iPhone. Include feed, schede, filtri, preferiti locali e sezione leak/rumor separata. Il workflow GitHub Actions è schedulato ogni 15 minuti (`*/15 * * * *`), ma GitHub può ritardare le esecuzioni: non è una garanzia di scansione esatta.

## Pubblicazione gratuita
1. Crea un repository GitHub pubblico chiamato `grand-line-figures`.
2. Carica tutti i file di questa cartella nella root del repository.
3. Vai in **Settings → Pages**, scegli **Deploy from a branch**, branch `main`, folder `/ (root)`, salva.
4. Vai in **Actions** e abilita i workflow se richiesto.
5. Aggiungi i feed RSS/Atom pubblici in `sources.json`, poi fai commit. Ogni voce richiede `name`, `url`, `type` (`official`, `preorder`, `reprint`, `release`, `leak`, `rumor`), `kind` (`Ufficiale` o `Resin`) e `region` (`Giappone` o `Internazionale`).
6. Apri l'URL GitHub Pages su Safari iPhone → Condividi → Aggiungi alla schermata Home.

Esempio `sources.json`:
```json
{"sources":[{"name":"Nome fonte","url":"https://example.com/feed.xml","type":"leak","kind":"Resin","region":"Giappone"}]}
```

## Limiti reali
- Nessun server a pagamento e nessuna API key richiesta per RSS pubblici.
- Questo MVP legge RSS/Atom. Non legge direttamente tutti i post Instagram, TikTok, X o Facebook: servono API ufficiali, feed pubblici o integrazioni autorizzate, spesso con limiti o costi.
- Il progetto non include ancora una directory di fonti verificata: non inventa feed né notizie. Aggiungere solo feed reali e consentiti.
- Il cron ogni 15 minuti è una frequenza richiesta, non una SLA; GitHub Actions può ritardare o limitare le esecuzioni.
- Le notifiche push non sono incluse: un sistema push affidabile richiede un servizio push/backend o un'alternativa con limiti. Questa build non dichiara notifiche attive.
- Prezzi, conversione JPY/EUR, calendario strutturato, rilevamento ristampe e classificazione automatica avanzata sono da sviluppare.

## Licenza
Codice fornito come base di progetto; rispettare termini e robots/API policy delle singole fonti.
