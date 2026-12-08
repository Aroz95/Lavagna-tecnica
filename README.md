# Lavagna Tattica

Lavagna tattica per allenatori: esercizi, schemi e animazioni per 17 sport più una lavagna libera.
App originale (React + TypeScript), impacchettata per Android con Capacitor.

## Funzioni

- **Sport**: calcio, calcio a 5, pallamano, basket, pallavolo, hockey su ghiaccio, hockey su prato, rugby,
  football americano, calcio gaelico/hurling, lacrosse, floorball, beach soccer, pallanuoto, tennis, padel, badminton, lavagna libera.
  Campi disegnati con le misure regolamentari (in metri).
- **Vista campo**: intero, metà campo, senza linee; orientamento automatico/orizzontale/verticale;
  stile realistico, lavagna bianca o lavagna scura.
- **Varianti e griglie**: calcio a 11/9/7, basket FIBA/NBA, pallavolo indoor/beach, pallanuoto 30×20 / 25×20 / 20×15 (in 3D i giocatori sono in acqua); griglie tattiche
  (terzi, corridoi, terzi + corridoi, 18 zone numerate). Cambiando campo i contenuti vengono adattati.
- **Pedine e divise**: squadra A, B, jolly/portiere, allenatore, palla specifica per sport. Pedina tonda o maglia,
  7 fantasie (righe, strisce, metà, fascia, maniche, V) con secondo colore; numero e nome del giocatore.
- **Formazioni**: libreria per sport (es. 11 moduli per il calcio a 11, difese/attacchi per basket e pallamano,
  ricezioni per la pallavolo) applicabile alla squadra A o B nel fotogramma corrente.
- **Rose giocatori**: rose salvate e riutilizzabili in tutti i progetti (colori, divisa, numeri e nomi).
- **Effetti**: alone o faro sui giocatori; collegamenti e aree tra giocatori che seguono l'animazione.
- **Personalizzazione**: immagine propria come campo (opacità, linee sopra o nascoste) e immagini come oggetti.
- **Attrezzi**: cono, cinesino, paletto, porticina, porta, scaletta, ostacolo, sagoma, bandierina, cerchio (ruotabili).
- **Disegno**: passaggio, movimento, conduzione (linea ondulata), tiro, linea, zone rettangolari/ovali con testo,
  testo libero, penna. Frecce curvabili (maniglia centrale), punte attivabili, spessore e colore.
- **Animazioni**: fotogrammi con interpolazione fluida, scia dei movimenti rispetto al fotogramma precedente,
  durata per fotogramma, velocità 0.5×/1×/2×, loop. Disegni legati a un fotogramma o a tutti.
- **Vista 3D**: la stessa lavagna in 3D (Three.js) con figure stilizzate nella divisa della squadra, numero e nome,
  palla e attrezzi 3D, porte, canestri, reti e pali specifici per sport, frecce e zone disegnate sul campo.
  Camera libera (ruota, zoom, sposta con le dita) e inquadrature pronte: tribuna, dall'alto, dietro la porta, angolo.
  Le animazioni girano anche in 3D (corsa, orientamento verso il movimento, parabola della palla) ed esportabili
  come video MP4 con l'inquadratura scelta. Disponibile anche in presentazione.
- **Video**: link YouTube/Vimeo collegati agli esercizi (anteprima, player, link nel PDF e in presentazione);
  foto scattata o fotogramma scelto da un video come sfondo della lavagna, per analizzare situazioni reali;
  video con commento vocale registrato mentre scorre l'animazione (2D o 3D).
- **Lingue**: italiano, inglese, spagnolo, francese, tedesco, portoghese (automatica o a scelta).
  Le traduzioni sono in `src/i18n/dicts.ts`, con chiave il testo italiano; un test verifica che non manchino.
- **Sedute di allenamento**: scheda per ogni esercizio (fase, durata, intensità, giocatori, spazio, obiettivi,
  regole, punti chiave, varianti, materiale calcolato dagli attrezzi) e dati della seduta (data, ora, luogo,
  squadra, allenatore, obiettivi) con durata totale.
- **PDF**: piano della seduta (completo o compatto), playbook con la sequenza dei fotogrammi, singolo esercizio.
  Gli schemi statici mostrano tutti i disegni e i percorsi dei giocatori.
- **Presentazione**: schermo intero per mostrare gli esercizi alla squadra, scorrimento tra lavagne,
  animazione e fotogrammi, note a lato, penna temporanea per spiegare, schermo sempre acceso.
- **Progetti**: più lavagne per progetto (riordina, duplica, rinomina), note per ogni lavagna,
  annulla/ripeti, salvataggio automatico sul dispositivo.
- **Export**: immagine PNG, **video MP4** dell'animazione (WebCodecs, con ripiego WebM),
  file progetto `.lavagna.json` da reimportare. Su Android si apre il foglio di condivisione.

## Sviluppo

Richiede Node 24.

```bash
npm install
npm run dev        # app nel browser
npm test           # test unitari
npm run build      # build web in dist/
```

## APK Android

**Automatico (consigliato)**: ogni push su `main` esegue `.github/workflows/android.yml` e pubblica l'APK
tra gli *artifact* della run (Actions → run → LavagnaTattica-apk). Un tag `v0.1.0` crea anche una Release con l'APK.

**In locale** (serve Android Studio / Android SDK + JDK 21):

```bash
npm run android:apk
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

### Firma

Se nel repository sono presenti i segreti `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS` e `ANDROID_KEY_PASSWORD`, la build produce un APK di rilascio firmato sempre con la stessa
chiave: gli aggiornamenti si installano sopra la versione precedente senza perdere i dati.
Senza segreti viene prodotto un APK di debug (chiave diversa a ogni build).
La chiave non va mai inserita nel repository (`*.jks` è in `.gitignore`).

## Struttura

```
src/
  model/      tipi, creazione oggetti, animazione, salvataggio, progetto d'esempio (+ test)
  sports/     definizione e disegno dei campi di ogni sport
  board/      rendering SVG: campo, pedine, frecce/zone, vista e geometria
  editor/     editor: strumenti, pannello proprietà, fotogrammi, fogli impostazioni
  export/     PNG, video, salvataggio/condivisione file
  screens/    elenco progetti
android/      progetto nativo Capacitor
```
