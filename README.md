# Chore Ranked

Huishoudtaken als ranked game. Je krijgt opdrachten via meldingen of kiest zelf een taak, verdient punten (met een snelheidsbonus als je de stopwatch gebruikt) en klimt van **Brons** via **Zilver**, **Goud** en **Platinum** naar **Diamant**. Speel tegen een vriend op de ranglijst en in de records per taak.

## Hoe het werkt

| | |
|---|---|
| **Punten** | Elke taak heeft basispunten. |
| **Snelheidsbonus** | Bij taken met stopwatch: tot +50% als je sneller bent dan de richttijd. De volledige bonus krijg je bij de helft van de richttijd of sneller. |
| **Opdrachtbonus** | +5 als je een opdracht van de app afrondt. |
| **Ranks** | Brons 0, Zilver 300, Goud 800, Platinum 1600, Diamant 3000 punten. Elke rank heeft drie divisies (III, II, I). |
| **Meldingen** | Standaard ma, di en wo om 10:00, 13:00 en 16:00. Je kunt dit per speler aanpassen bij Instellingen. |

Taken, punten en richttijden pas je aan in de app (Taken → potloodje of +).

## Installeren op je pc (Windows)

1. Installeer **Node.js 22 LTS of nieuwer** van https://nodejs.org.
2. Download deze repo: *Code → Download ZIP* en pak hem uit, of gebruik `git clone`.
3. Dubbelklik **`start-chore-ranked.bat`**. De eerste keer installeert en bouwt hij alles; daarna start de app.
4. Open http://localhost:3000 en maak je profiel aan.

Of via de terminal in de map:

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

**Automatisch starten met Windows:** druk `Win + R`, typ `shell:startup`, en zet daar een snelkoppeling naar `start-chore-ranked.bat`.

## Bereikbaar maken via Tailscale (met https)

Push-meldingen werken alleen via **https**. Tailscale regelt dat gratis.

1. Zet in de Tailscale-admin (https://login.tailscale.com/admin/dns) **MagicDNS** en **HTTPS Certificates** aan.
2. Open een terminal op je pc en voer uit:

   ```bash
   tailscale serve --bg 3000
   ```

3. Tailscale toont nu een adres zoals `https://jouw-pc.tailnet-naam.ts.net`. Dat is het adres van de app.
4. **Op je telefoon:** open dat adres. Op iPhone tik je op *Delen → Zet op beginscherm* en open je de app vanaf het beginscherm. Ga dan naar *Instellingen → Meldingen aanzetten* en stuur een testmelding.

### Je vriend toevoegen

1. Ga in de Tailscale-admin naar *Machines*, klik bij je pc op **⋯ → Share** en stuur je vriend de uitnodiging.
2. Je vriend installeert Tailscale, accepteert de uitnodiging en opent hetzelfde https-adres.
3. Je vriend maakt een eigen profiel en zet meldingen aan op het eigen apparaat.

Je pc moet aanstaan en de app moet draaien, anders krijgt niemand meldingen.

## Gegevens en back-up

Alles staat in de map `data/` (database en de sleutels voor meldingen). Kopieer die map om een back-up te maken. Verwijder hem niet: dan zijn je punten weg en moet iedereen meldingen opnieuw aanzetten.

## Instellingen voor gevorderden

| Variabele | Standaard | Betekenis |
|---|---|---|
| `PORT` | `3000` | Poort van de server |
| `HOST` | `0.0.0.0` | Zet op `127.0.0.1` als je alleen via `tailscale serve` wilt openstellen |
| `DATA_DIR` | `./data` | Map voor de database |
| `TZ_NAME` | `Europe/Amsterdam` | Tijdzone voor meldmomenten |

## Ontwikkelen

```bash
npm run dev
```

Start de server (poort 3000) en Vite (poort 5173) met live herladen.

**Techniek:** Node.js + Express, ingebouwde SQLite (`node:sqlite`), Web Push. Frontend in React, Tailwind CSS, Motion en Lucide-iconen.
