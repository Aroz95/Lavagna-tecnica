# Lavagna Tattica

Lavagna tattica per allenatori: esercizi, schemi e animazioni per 16 sport più una lavagna libera.
App originale (React + TypeScript), impacchettata per Android con Capacitor.

## Funzioni

- **Sport**: calcio, calcio a 5, pallamano, basket, pallavolo, hockey su ghiaccio, hockey su prato, rugby,
  football americano, calcio gaelico/hurling, lacrosse, floorball, beach soccer, tennis, padel, badminton, lavagna libera.
  Campi disegnati con le misure regolamentari (in metri).
- **Vista campo**: intero, metà campo, senza linee; orientamento automatico/orizzontale/verticale;
  stile realistico, lavagna bianca o lavagna scura.
- **Varianti e griglie**: calcio a 11/9/7, basket FIBA/NBA, pallavolo indoor/beach; griglie tattiche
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

L'APK di debug si installa direttamente (attiva "Installa app sconosciute").
Per il Play Store serve una build firmata (`./gradlew bundleRelease` con un keystore vostro).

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
