# Getting started

[Project overview](../README.md) · [Development](development.md)

## Choose a version

| Platform | Download | Requirements |
| --- | --- | --- |
| AYN Thor and ARM64 Android devices | [PokeHelper-AYN.apk](https://github.com/lealk0/pokehelper/releases/latest/download/PokeHelper-AYN.apk) | Android 7+ for manual use, Android 10+ for capture |
| Other Android devices | [PokeHelper-demo.apk](https://github.com/lealk0/pokehelper/releases/latest/download/PokeHelper-demo.apk) | Same Android requirements |
| Browser | [Web app](https://pokehelper-ten.vercel.app) | Manual selection |

The original demo builds through 0.32.0 used temporary keys. Moving to the first stable signature requires one reinstall. Save your settings and custom files first. Uninstalling clears local data. For later updates, install the newer signed APK over the existing app. Check [release files](https://github.com/lealk0/pokehelper/releases) for APK checksums and the signing certificate fingerprint.

## In-app tutorial

Tap **!** beside Settings. Use Next and Previous to move between steps, or Back to return to the battle. The Android guide includes screen sharing, framing, and correcting a match. The web guide covers manual use.

## Language

Open **Settings → Language** (the gear icon) to choose Español, English, or Português (Brasil). The app remembers the selection on this device.

## Compare Pokémon

Use **Switch** to choose a Pokémon for either side. Open a Pokémon’s card for details or to select an alternate form. Stats are species base values. Type matchups exclude abilities, held items, and battle effects.

## Enable live recognition on Android

1. Start a single battle. On a dual-screen device, open PokeHelper on the lower screen.
2. Select **Scan → Automatic AI**. Approve Android screen sharing and select the game if available.
3. Check the preview. Frame your Pokémon’s back sprite and the opponent’s front sprite separately. Leave room for movement and keep menus out of the boxes.
4. Select **Start detection**. Each side updates independently once the reader confirms a match.

The initial boxes assume a centered 4:3 game. Adjust them for other layouts. If the preview is black or shows the wrong screen, stop sharing and check that the game allows capture.

### Recognition tips

- For nicknamed Pokémon, use sprite recognition or map party nicknames to species through **Scan → Nuzlocke · Read party**. Refresh the team after an evolution.
- For name recognition, frame only the name. Exclude level and HP text.
- If only one side is unreliable, use **Switch** to lock that side and leave the other on automatic detection.
- Temporary effects can hide a sprite. Wait for the battle view to return before changing the capture boxes.

Screen analysis runs on the device. PokeHelper does not save screen captures. Browser and Android preferences are stored separately.
