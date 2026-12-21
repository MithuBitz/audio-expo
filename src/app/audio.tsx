import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text } from "react-native";

function Btn({
  title,
  onPress,
  disabled,
  color = "#4F46E5",
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: color, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
      ]}
    >
      <Text style={styles.btnText}>{title}</Text>
    </Pressable>
  );
}

const SAMPLE_URI =
  "https://raw.githubusercontent.com/MithuBitz/song-lib/main/assets/song1.mp3";

export default function RecordAndPlayScreen() {
  const [recordingUri, setRecordingUri] = useState<string | null>(null);

  const player = useAudioPlayer(SAMPLE_URI, { downloadFirst: true });
  const playerStatus = useAudioPlayerStatus(player);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  useEffect(() => {
    (async () => {
      const permission = await AudioModule.requestRecordingPermissionsAsync();

      if (permission.granted) {
        await setAudioModeAsync({
          playsInSilentMode: true,
          allowsRecording: true,
        });
      }
    })();
  }, []);

  const ensureMic = async () => {
    const permission = await AudioModule.requestRecordingPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Microphone required", "Grant mic access to record audio.");
      return false;
    }

    return true;
  };

  const startRecording = async () => {
    if (!(await ensureMic())) return;
    await recorder.prepareToRecordAsync();
    recorder.record();
  };

  const stopRecording = async () => {
    await recorder.stop();
    if (recorder.uri) {
      setRecordingUri(recorder.uri);
    }
    // console.log("Recording uri", recordingUri);
  };

  const playSample = () => {
    player.replace(SAMPLE_URI);
    player.seekTo(0);
    player.play();
  };

  const playRecording = () => {
    if (!recordingUri) {
      Alert.alert("No recording", "Record something first");
      return;
    }
    // console.log("Playing recording", recordingUri);
    player.replace(recordingUri);
    player.play();
  };

  return (
    <ThemedView
      style={{ flex: 1, justifyContent: "center", gap: 10, padding: 24 }}
    >
      <ThemedText>
        Player : {playerStatus.playing ? "Playing" : "Pause"}
      </ThemedText>
      <Btn
        title={playerStatus.playing ? "Pause" : "Resume"}
        onPress={() => (playerStatus.playing ? player.pause() : player.play())}
      />
      <Btn title="Play sample" onPress={playSample} />
      <Btn
        title="Play my recording"
        onPress={playRecording}
        disabled={!recordingUri}
      />
      <ThemedText>
        Recorder: {recorderState.isRecording ? "🔴" : "🟢"} .{" "}
        {Math.round(recorderState.durationMillis / 1000)}s
      </ThemedText>
      <Btn
        title={recorderState.isRecording ? "Stop recording" : "Start recording"}
        onPress={recorderState.isRecording ? stopRecording : startRecording}
        color={recorderState.isRecording ? "#DC2626" : "#16A34A"}
      />
      {recordingUri && (
        <ThemedText selectable numberOfLines={2}>
          {recordingUri}
        </ThemedText>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  btnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
