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

---

<div align="center">

# 🎙️ Record & Listen update

**Record your voice, play it back, and switch to a sample song, all on one screen.**

![Expo SDK](https://img.shields.io/badge/Expo-SDK%2055-000020?style=for-the-badge&logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.83-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![expo-audio](https://img.shields.io/badge/expo--audio-~55.0-4F46E5?style=for-the-badge)
![Platforms](https://img.shields.io/badge/Android%20%7C%20iOS%20%7C%20Web-16A34A?style=for-the-badge)

</div>

> [!NOTE]
> The **Recording** section above says the Audio tab only plays sound. That was true on `main` at `c48492d`. Since the `record-audio` and `record-listen` branches, the Audio tab records and plays back too. The new behaviour is described below.

## 🌿 Git branches

| Branch | Tip | What it adds | Link |
| --- | --- | --- | --- |
| 🟦 `main` | `5ff084d` | Stable app. Playback demo, then PR #1 merged in the recorder | [tree/main](https://github.com/MithuBitz/audio-expo/tree/main) |
| 🟥 `record-audio` | `8f1fd4d` | First recorder: start/stop with a live timer, shows the saved file URI | [tree/record-audio](https://github.com/MithuBitz/audio-expo/tree/record-audio) |
| 🟩 `record-listen` | `e6b05c5` | Recorder + player on one screen: play your recording or the sample song | [tree/record-listen](https://github.com/MithuBitz/audio-expo/tree/record-listen) |

Merged work: [PR #1 · record-listen → main](https://github.com/MithuBitz/audio-expo/pull/1)

```mermaid
gitGraph
  commit id: "4bf5572 Initial commit"
  commit id: "ff2ad06 first commit"
  commit id: "c36f597 Update the readme"
  commit id: "c48492d Audio player status"
  branch record-audio
  checkout record-audio
  commit id: "8f1fd4d Record audio"
  branch record-listen
  checkout record-listen
  commit id: "e6b05c5 Record and listen"
  checkout main
  merge record-listen id: "5ff084d PR #1"
```

Check out a branch to see that stage of the app:

```bash
git fetch origin
git switch record-audio    # recorder only
git switch record-listen   # recorder + player
git switch main            # latest merged app (run `git pull` if your local main is behind)
```

## 🧭 How the app evolved

| Step | Commit | Screen in `src/app/audio.tsx` |
| --- | --- | --- |
| 1️⃣ Play | `c48492d` | Downloads a song first, Play/Pause, shows `current / duration` |
| 2️⃣ Record | `8f1fd4d` | `RecordScreen`: asks for the mic, records `.m4a`, shows the URI |
| 3️⃣ Record + Listen | `e6b05c5` | `RecordAndPlayScreen`: one player and one recorder working together |

## 🎧 The Record & Listen screen

[src/app/audio.tsx](src/app/audio.tsx) now holds **one player and one recorder**:

```
┌──────────────────────────────┐
│  Player : Playing            │
│  [        Pause         ]    │  ← pause / resume whatever is loaded
│  [     Play sample      ]    │  ← the downloaded song, from 0:00
│  [  Play my recording   ]    │  ← disabled until you record
│  Recorder: 🔴 . 4s           │  ← live state + seconds
│  [    Stop recording    ]    │  ← green to start, red to stop
│  file:///…/recording.m4a     │  ← selectable URI of the last take
└──────────────────────────────┘
```

### ⚙️ How it works

```mermaid
flowchart LR
  A[Open Audio tab] --> B{Mic permission?}
  B -- granted --> C[setAudioModeAsync<br/>allowsRecording + playsInSilentMode]
  B -- denied --> D[Alert on Start recording]
  C --> E[Start recording]
  E --> F[recorder.stop]
  F --> G[Save recorder.uri in state]
  G --> H[Play my recording<br/>player.replace uri]
  C --> I[Play sample<br/>player.replace SAMPLE_URI]
```

- **One player, many sources.** `useAudioPlayer(SAMPLE_URI, { downloadFirst: true })` creates a single player. The buttons use `player.replace(source)` to swap between the sample song and your recording, so only one sound plays at a time.
- **Recorder state.** `useAudioRecorder(RecordingPresets.HIGH_QUALITY)` records `.m4a`, and `useAudioRecorderState(recorder)` gives `isRecording` and `durationMillis` for the live 🔴/🟢 timer.
- **Permission at two points.** The screen asks for the microphone on mount and sets the audio mode. `ensureMic()` asks again before each recording, so if you denied it the first time you see an alert instead of a silent failure.
- **The recording is kept in state.** After `recorder.stop()`, `recorder.uri` goes into `recordingUri`. That turns on **Play my recording** and shows the path on screen.
- **Replay the sample.** **Play sample** calls `seekTo(0)` and then `play()`, so it always starts from the beginning.
- **`Btn` component.** A small `Pressable` inside the screen with a colour, a pressed state and a disabled state (`accessibilityRole="button"`).

```tsx
const stopRecording = async () => {
  await recorder.stop();
  if (recorder.uri) setRecordingUri(recorder.uri);
};

const playRecording = () => {
  if (!recordingUri) return Alert.alert("No recording", "Record something first");
  player.replace(recordingUri);
  player.play();
};
```

### 🧪 Try it

1. `bunx expo start` and open the **Audio** tab.
2. Allow microphone access.
3. Tap **Start recording**, say something, then tap **Stop recording**.
4. Tap **Play my recording** 🎧, then **Play sample** 🎵 to switch to the song.

> [!TIP]
> On iOS, `playsInSilentMode: true` lets you hear the recording even when the silent switch is on.

> [!WARNING]
> Recordings are saved in the app's cache folder and are **not** kept between sessions. Copy `recordingUri` somewhere permanent with `expo-file-system` if you want to keep them. On the web, recording needs HTTPS.

<details>
<summary>🗺️ <b>Ideas for next branches</b></summary>

- Save recordings with `expo-file-system` and list them
- Show a progress bar for the player (`currentTime / duration`)
- Pick a recording quality (`HIGH_QUALITY` / `LOW_QUALITY`)
- Share a recording with `expo-sharing`

</details>

<div align="center">

Made with ❤️ using **Expo** and **expo-audio**

</div>
