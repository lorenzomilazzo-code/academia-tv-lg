# Acadèmia.tv per TV LG (non ufficiale)

App per TV LG webOS che apre il sito [academia.tv](https://www.academia.tv) e lo rende comodo da usare con il telecomando.

**Progetto personale, non affiliato ad Acadèmia.tv né approvato da loro.** Nomi e marchi appartengono ai rispettivi proprietari. L'app non contiene corsi o video e non aggira abbonamenti: serve un proprio account.

## Funzioni

- Menu per la TV con «Continua a guardare», copertine e avanzamento
- Navigazione con le frecce, puntatore e rotella del Magic Remote
- Schermo intero che resta attivo da una lezione all'altra
- Passaggio automatico alla lezione successiva, disattivabile
- Comandi del player: lezioni, sottotitoli, lingua audio, avanti e indietro

## Tasti durante il video

| Tasto | Azione |
|---|---|
| OK | Pausa o ripresa |
| ← → | 10 secondi indietro o avanti, più veloce tenendo premuto |
| ↑ ↓ | Mostra i comandi |
| Indietro | Nasconde i comandi, esce dallo schermo intero, torna al corso |
| Rosso | Menu TV |

## Installazione

Servono la [Developer Mode](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app) attiva sulla TV e la [CLI webOS](https://webostv.developer.lge.com/develop/tools/cli-installation), con la TV già configurata come `tv`.

Scarica il pacchetto `.ipk` dall'[ultima release](https://github.com/lorenzomilazzo-code/academia-tv-lg/releases/latest), oppure crealo con `./build.sh`. Poi:

```bash
ares-install -d tv com.lorenzo.academiatv_2.0.2_all.ipk
```

Se la Developer Mode scade, la TV rimuove l'app.

## Come funziona

`app/index.html` apre il sito; webOS inietta `app/webOSUserScripts/userScript.js` nelle pagine. Lo script usa la sessione del sito solo per chiedere alla stessa API le ultime lezioni viste, e non invia dati altrove.

Provata solo su LG OLED G4 (webOS, firmware 43.21.96). Se il sito cambia, alcune funzioni potrebbero smettere di andare.

## Licenza

[MIT](LICENSE), valida solo per il codice di questo progetto e non per nomi, marchi e contenuti di Acadèmia.tv.
