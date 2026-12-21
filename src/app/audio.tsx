import { ThemedText } from "@/components/themed-text";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import React from "react";
import { ActivityIndicator, Button, StyleSheet, Text, View } from "react-native";

const SAMPLE_URL =
  "https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3";

const SONG = "https://raw.githubusercontent.com/MithuBitz/song-lib/main/assets/song1.mp3";

function formatTime(second: number) {
  if (!Number.isFinite(second) || second < 0) return "0:00";
  const m = Math.floor(second / 60);
  const s = Math.floor(second % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function PlaybackStatusScreen() {
  const player = useAudioPlayer(SONG, { downloadFirst: true });
  const status = useAudioPlayerStatus(player);

  const toggle = () => {
    if (status.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  // downloadFirst: the whole file downloads before isLoaded turns true
  if (!status.isLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 12 }}>
        <ActivityIndicator />
        <ThemedText>Downloading song…</ThemedText>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, justifyContent: "center", gap: 12, padding: 24 }}>
      <ThemedText>
        {status.playing ? "Playing" : "Paused"} .{" "}
        {formatTime(status.currentTime)}/ {formatTime(status.duration)}
      </ThemedText>
      <Button title={status.playing ? "Playing" : "Play"} onPress={toggle} />
      {status.didJustFinish && <Text>Track finished</Text>}
    </View>
  );
}

const styles = StyleSheet.create({});
