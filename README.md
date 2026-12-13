# Legeaftale

En lille Expo/React Native-app til at planlægge op til 5 leg-aftaler om dagen med børnene.
Alt gemmes lokalt på telefonen (AsyncStorage). Kun hvis en forælder forbinder appen til Techtree
med forældrekoden, sendes klarede opgaver til techtree.villadsclaes.dk.

## Installér på telefonen

Den nyeste APK ligger altid her:
**https://github.com/VilladsClaes/Legeaftale/releases/latest/download/legeaftale.apk**

Åbn linket på Android-telefonen, tryk på den hentede fil og tillad installation fra browseren,
hvis telefonen spørger. En ny version installeres oven på den gamle; data bevares.

## Vis dagen på en skærm (Nest Hub / Chromecast)

Tryk på cast-knappen øverst i appen og vælg skærmen. Appen starter DashCast-modtageren på skærmen og
viser `cast/index.html` (udgivet på https://villadsclaes.github.io/Legeaftale/) med dagens lege og
opgaver. Siden opdateres, når noget krydses af, så længe telefonen er forbundet. Planen ligger kun i
sidens adresse; der gemmes intet på en server.

## Udvikling

```bash
pnpm install
pnpm start          # Expo dev-server (Expo Go / web)
pnpm typecheck
pnpm lint
```

## Byg Android-app

Kræver JDK 17+ og Android SDK (platform 36, build-tools 36, NDK 27.1) med `ANDROID_HOME` sat.

```bash
pnpm build:apk   # -> android/app/build/outputs/apk/release/app-release.apk   (til direkte installation)
pnpm build:aab   # -> android/app/build/outputs/bundle/release/app-release.aab (til Google Play)
```

`android/` genereres af `expo prebuild` og er ikke i git.

### Signering

Release-builds signeres med en upload-nøgle, hvis disse variabler er sat (som env-variabler
eller i `~/.gradle/gradle.properties`); ellers bruges debug-nøglen (kun til test):

```
LEGEAFTALE_UPLOAD_STORE_FILE=/sti/til/upload.jks
LEGEAFTALE_UPLOAD_STORE_PASSWORD=...
LEGEAFTALE_UPLOAD_KEY_ALIAS=upload
LEGEAFTALE_UPLOAD_KEY_PASSWORD=...
```

Opret en upload-nøgle (gem den og kodeordene sikkert — **aldrig i git**):

```bash
keytool -genkeypair -v -storetype JKS -keyalg RSA -keysize 2048 -validity 10000 \
  -alias upload -keystore upload.jks
```

### GitHub Actions

`.github/workflows/android.yml` bygger APK + AAB ved push til `main`, tags `v*` eller manuelt
(Actions → Android build → Run workflow). Filerne ligger som artifact på kørslen, og ved push til
`main` udgives APK'en også som nyeste release (linket ovenfor). Byggenummeret bruges som
`versionCode`, så hver build kan installeres som opdatering.
Tilføj disse repository-secrets for at signere med upload-nøglen:
`ANDROID_KEYSTORE_BASE64` (`base64 -w0 upload.jks`), `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

### Ny version

CI sætter `versionCode` og `version` ud fra byggenummeret. Ved lokale byg til Google Play skal
`versionCode` i `app.json` være højere end den seneste uploadede.
