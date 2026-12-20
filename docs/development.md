# Development

[Project overview](../README.md) · [Setup guide](guide.md)

## Web

Use Node.js 24 and npm. The React and TypeScript app builds with Vite and requires no API keys.

```sh
npm ci
npm test
npm run dev
```

## Android

Install JDK 21 and Android SDK 35, then run the following from the repository root after installing npm dependencies.

```sh
npm run build
npm run android:prepare
cd android
bash gradlew assembleDebug
```

Capacitor generates the Android project. Keep native changes in [native](../native/) and [prepare-android.mjs](../prepare-android.mjs). Debug APKs appear under `android/app/build/outputs/apk/debug/`. The [Android workflow](../.github/workflows/android.yml) runs tests, builds both APKs, and verifies packaged assets.

## Recognition

The Android reader uses ONNX Runtime and OpenCV for sprites, and ML Kit for text. Each side has its own capture region and confirmation state. The web app supports manual comparisons.

The [Mega Evolution](../pruebas-megas.csv) and [legendary form](../pruebas-legendarios.csv) reports cover simulated scenes built from reference artwork. Results can vary with game graphics, animation frames, and cropping. See the [archived v0.30.0 technical notes in Spanish](technical-notes.es.md) for reference generation, calibration, and custom sprite formats.

## Credits

- Species data comes from [PokéAPI](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv).
- [PMD SpriteCollab](https://sprites.pmdcollab.org/) community artwork is distributed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). See [species credits](../src/CREDITOS.txt) and [form credits](../src/formCredits.txt) for individual contributors.
- Additional sprites and recognition references come from [Pokémon Showdown](https://play.pokemonshowdown.com/sprites/) and the [Generation 9 Pack](https://eeveeexpo.com/resources/1101/).
- Jersey 25 is distributed through Fontsource under the [SIL Open Font License](../public/Jersey-25-LICENSE.txt).

## Release signing

The Android workflow builds unsigned release APKs first. Only the publication job on main receives the signing secret. Without the secret, the job skips publication. Local debug builds are separate and must never be published as upgrades.

The repository administrator sets the Actions repository secret `ANDROID_SIGNING_KEY` once. Its value is a base64-encoded, unencrypted PKCS#8 DER RSA private key of at least 3072 bits. Keep an encrypted backup outside GitHub. Never put the key in a commit, issue, workflow input, or chat.

After adding the secret, run **Actions → Android release → Run workflow** on main. The first signed release follows demo-35-1. Later runs verify the signing certificate against the previous release's `SIGNING-SHA256.txt` before publication. Keep the certificate parameters, package ID, and key unchanged. Increase both the Android version code and package version for every release.
