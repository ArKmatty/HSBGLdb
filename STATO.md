# Stato del progetto

Aggiornato al 25 dicembre 2026. Sito: https://hsbg-ldb.vercel.app

## Come funziona

```
API Blizzard (EU, US, AP, CN)
        │  GitHub Actions, ogni 2 ore (scripts/sync-leaderboard.mjs, Node 22)
        ▼
ingest_snapshot (funzione SQL su Supabase)
        ├─ players              stato attuale di ogni giocatore, delta 24h
        └─ leaderboard_history  solo i cambi di punteggio (tenuti 30 giorni)
        ▼
Sito Next.js su Vercel (deploy automatico a ogni push su main)
```

- Schema del database: `supabase/migrations/001_schema.sql`.
- Il sito non scrive lo storico, lo legge soltanto. Il database è accessibile solo dal server.
- CN arriva solo dal database; EU, US e AP dall'API Blizzard (cache 10 minuti), col database come riserva.
- Top 500 giocatori per regione, 100 per pagina.
- Patch notes: lo stesso workflow esegue `scripts/sync-patch-notes.mjs`, che legge `articleList` di Blizzard (API non documentata) e salva solo il testo Battlegrounds.

## Chiavi

| Dove | Nomi |
|---|---|
| `.env.local` e Vercel | `NEXT_PUBLIC_SUPABASE_URL` (senza `/rest/v1/`), `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `BLIZZARD_CLIENT_ID`, `BLIZZARD_CLIENT_SECRET` |
| Solo Vercel | `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` (banner live), `ADMIN_SECRET`, `NEXT_PUBLIC_SITE_URL` |
| GitHub Actions | `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` |

Le variabili "Solo Vercel" non sono state controllate.

## Limiti da tenere d'occhio

- Supabase Free: 500 MB, pausa dopo una settimana senza attività.
- GitHub spegne le esecuzioni programmate dopo 60 giorni senza commit.
- Vercel: il vecchio sito aveva superato i limiti. Controllare i consumi dopo un giorno e dopo una settimana.

## Cosa è cambiato a dicembre 2026

- Ridotti i consumi (cache più lunghe, meno prefetch, pagine limitate).
- Corretti storico, Top Movers, trend, banner Twitch, tema, canonical e sitemap.
- Rimossi Sentry, codice morto e file inutili.
- Nuovo progetto Supabase (il vecchio, 2 GB, non si poteva riattivare). Portati social, richieste e patch notes; lo storico riparte da zero.
- Corretta la lettura della classifica CN (si fermava a 25 giocatori).

## Da fare

- [x] Rework di UI e logiche (25 dicembre: classifica, patch notes, profilo, dettaglio patch).
- [ ] Controllare il sito pubblicato dopo l'ultimo deploy.
- [ ] Grafico a 7 giorni: "Today" e "Yesterday" non sono tradotti (`lib/chartUtils.ts`).
- [ ] Patch notes rifatte: lanciare il workflow "Data Sync" a mano e controllare il tab Patch (migrazione 002 già applicata).
- [ ] Reinviare la sitemap in Search Console.
- [ ] Aggiornare `README.md`, che descrive ancora parti rimosse (es. `lib/ingest.ts`).
- [x] Aggiornati vitest e jsdom: 0 vulnerabilità.
- [ ] Nomi duplicati su CN: la classifica tiene solo la posizione migliore di ogni nome (limite dell'API, non dà un ID).
- [ ] È probabile che restino altri bug: il progetto non è stato rivisto per intero dopo le modifiche.

## Comandi

```bash
npm run dev        # sviluppo, localhost:3000
npm run test:run   # test
npm run lint
npm run build
node --env-file=.env.local scripts/sync-leaderboard.mjs   # sync a mano
graphify update .  # rigenera il grafo del codice (graphify-out/, solo locale)
```
