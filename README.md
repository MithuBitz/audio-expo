# expo-audio playground

A small [Expo](https://expo.dev) (SDK 55) app for trying out [`expo-audio`](https://docs.expo.dev/versions/v55.0.0/sdk/audio/), the Expo module for audio playback and recording. It uses Expo Router with native bottom tabs and runs on Android, iOS and the web.

## Tech stack

- Expo SDK 55, React Native 0.83, React 19.2, TypeScript
- Expo Router (file-based routing, typed routes) with `NativeTabs`
- React Compiler enabled (`experiments.reactCompiler` in `app.json`)
- `expo-audio` ~55.0 for sound
- EAS Build for cloud builds (`eas.json`)

## Project structure

```
src/
  app/                  # routes: every file is a screen
    _layout.tsx         # root layout: theme provider, splash overlay, tabs
    index.tsx           # Home tab
    explore.tsx         # Explore tab
    audio.tsx           # Audio tab: the expo-audio demo
  components/           # shared UI (app-tabs, themed-text, themed-view, ...)
  constants/theme.ts    # colors and fonts
  hooks/                # useColorScheme, useTheme
assets/                 # icons, splash and tab images
app.json                # app config and config plugins (expo-audio permissions live here)
eas.json                # EAS Build profiles
eslint.config.js        # ESLint config (eslint-config-expo), used by `expo lint`
```

The tabs are defined in [src/components/app-tabs.tsx](src/components/app-tabs.tsx): **Home**, **Explore** and **Audio**.

## Getting started

The project has a `bun.lock`, so Bun is the preferred package manager (npm also works).

```bash
bun install          # or: npm install
bunx expo start      # or: npx expo start
```

From the dev server you can open the app in:

- [Expo Go](https://expo.dev/go): `expo-audio` is included in Expo Go, so the Audio tab works there.
- A [development build](https://docs.expo.dev/develop/development-builds/introduction/): the project includes `expo-dev-client`. You need one when you change native config (for example the `expo-audio` plugin options) or add a library with native code.
- An Android emulator, iOS simulator, or the web (`w` in the dev server).

### Scripts

| Command | What it does |
| --- | --- |
| `bun run start` | Start the dev server |
| `bun run android` / `ios` / `web` | Start and open on that platform |
| `bun run lint` | Run `expo lint` |
| `bunx tsc --noEmit` | Type-check |
| `bun run reset-project` | Move the starter code aside and start from a blank `app` folder (this also removes the audio demo from `src/app`) |

## Using expo-audio in this project

### Installation

The package was added with the SDK-aware installer, which picks the version that matches the Expo SDK:

```bash
bunx expo install expo-audio
```

### Configuration (`app.json`)

`expo-audio` ships a config plugin that sets native permissions and background modes at build time:

```json
[
  "expo-audio",
  {
    "microphonePermission": "Allow $(PRODUCT_NAME) to access your microphone for audio recording.",
    "recordAudioAndroid": true,
    "enableBackgroundPlayback": false,
    "enableBackgroundRecording": false
  }
]
```

| Option | Platform | Meaning |
| --- | --- | --- |
| `microphonePermission` | iOS | Text of the microphone permission prompt (`NSMicrophoneUsageDescription`). |
| `recordAudioAndroid` | Android | Adds the `RECORD_AUDIO` permission. |
| `enableBackgroundPlayback` | both | Keeps audio playing when the app is in the background. The plugin's default is `true`; this project turns it **off**. |
| `enableBackgroundRecording` | both | Allows recording in the background (Android shows a persistent notification). Off here; it costs battery. |

Plugin changes only take effect in a new native build (a development build or `eas build`), not by reloading JavaScript.

### Playback: the Audio tab

[src/app/audio.tsx](src/app/audio.tsx) downloads a full-length song (about 7.4 MB) before it plays. While the file downloads, the tab shows a spinner. When the song is ready, it shows one Play/Pause button and the position as `current / duration`. "Track finished" appears when the song ends.

```tsx
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";

const SONG =
  "https://raw.githubusercontent.com/MithuBitz/song-lib/main/assets/song1.mp3";

const player = useAudioPlayer(SONG, { downloadFirst: true });
const status = useAudioPlayerStatus(player);

if (!status.isLoaded) {
  // still downloading: show <ActivityIndicator /> and "Downloading song…"
}

// status.playing, status.currentTime, status.duration, status.didJustFinish
const toggle = () => (status.playing ? player.pause() : player.play());
```

How it works:

- **`useAudioPlayer(source, options)`** creates an `AudioPlayer` and releases it automatically when the screen unmounts, so no manual cleanup is needed. `source` can be a remote URL (as here), a local file via `require('./assets/sound.mp3')`, or `null`.
- **`downloadFirst: true`** downloads the whole file before loading it, so a long song plays without buffering. `status.isLoaded` stays `false` until the download finishes, which is why the screen can wait on it.
- **`useAudioPlayerStatus(player)`** re-renders the screen as playback changes. It also gives `isBuffering`.
- **Remote URLs must point to the raw file.** A GitHub `/blob/` link returns an HTML page, not audio. Use `raw.githubusercontent.com/<user>/<repo>/<branch>/<path>` instead. On the web, the server must also send CORS headers.
- **The download is not kept.** On Android and iOS the file goes to a temporary folder the system can clear, and on the web it stays in memory. So the song downloads again each time the screen opens. To keep it, save it yourself with `expo-file-system` and play the local file.
- **Replay:** call `player.seekTo(0)` and then `player.play()` to start the song over.

Other `AudioPlayer` members you can use:

| Member | Purpose |
| --- | --- |
| `volume` | 0.0 to 1.0 |
| `loop` | `true` to repeat |
| `muted` | mute without changing the volume |
| `setPlaybackRate(rate)` | speed up or slow down |
| `replace(source)` | swap to another sound on the same player |
| `currentTime`, `duration` | position and length, in seconds |

#### Audio mode

`setAudioModeAsync` controls how the app shares audio with the system and other apps. For example, to play even when the iPhone's silent switch is on:

```ts
import { setAudioModeAsync } from "expo-audio";

await setAudioModeAsync({
  playsInSilentMode: true,
  interruptionMode: "duckOthers", // or "mixWithOthers" | "doNotMix"
});
```

### Recording

The project is already configured for recording (microphone permission and `RECORD_AUDIO` in `app.json`), but the Audio tab only plays sound for now. A minimal recorder looks like this:

```tsx
import { useEffect } from "react";
import { Alert, Button } from "react-native";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";

export default function Recorder() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder);

  useEffect(() => {
    (async () => {
      const { granted } = await AudioModule.requestRecordingPermissionsAsync();
      if (!granted) Alert.alert("Microphone permission was denied");
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
    })();
  }, []);

  const start = async () => {
    await recorder.prepareToRecordAsync();
    recorder.record();
  };

  const stop = async () => {
    await recorder.stop();
    console.log("Saved to", recorder.uri); // play it back with useAudioPlayer(recorder.uri)
  };

  return (
    <Button
      title={state.isRecording ? "Stop recording" : "Start recording"}
      onPress={state.isRecording ? stop : start}
    />
  );
}
```

`RecordingPresets.HIGH_QUALITY` records `.m4a` at 44.1 kHz, stereo, 128 kbps. `LOW_QUALITY` makes smaller files.

### Platform notes

- **Web:** recording needs a secure (HTTPS) context. Chrome's WebM recordings have no duration metadata.
- **Headphones:** playback stops automatically when wired or Bluetooth headphones disconnect.
- **Background audio** is disabled in this project. To enable it, set `enableBackgroundPlayback: true` in `app.json`, call `setAudioModeAsync({ shouldPlayInBackground: true })`, and make a new build.

## Building with EAS

`eas.json` defines three profiles:

| Profile | Use |
| --- | --- |
| `development` | Development client, internal distribution |
| `preview` | Internal test build |
| `production` | Store build with an auto-incremented version |

```bash
bunx eas-cli build --profile development --platform android
bunx eas-cli build --profile production --platform all
```

The `android/` and `ios/` folders are generated (Continuous Native Generation), so don't edit them by hand. Change native behaviour in `app.json` and its config plugins.

## Other installed modules

`package.json` and `app.json` also include camera, media library, location, contacts, battery, network, document picker and file system modules, with their permissions. No screen uses them yet; they are available for future demos.

## Learn more

- [expo-audio reference (SDK 55)](https://docs.expo.dev/versions/v55.0.0/sdk/audio/)
- [Expo Router](https://docs.expo.dev/router/introduction/)
- [Development builds](https://docs.expo.dev/develop/development-builds/introduction/)
- [EAS Build](https://docs.expo.dev/build/introduction/)
