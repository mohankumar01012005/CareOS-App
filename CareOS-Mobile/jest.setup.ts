/* Test setup: stand-ins for phone-only storage so app code can be tested on a computer. */
import 'react-native-gesture-handler/jestSetup';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

/* Photos and recordings live in the phone's storage. */
jest.mock('@/features/notes/files', () => ({ localUri: (name: string) => `file:///notes/${name}`, dropFile: jest.fn(), keepFile: jest.fn(), pickPhoto: jest.fn(), sizeOf: () => 1000, toJpeg: jest.fn() }));

/* Touches the phone's notification system as soon as it is imported. */
jest.mock('@/features/notifications/device', () => ({ unregisterForPush: jest.fn(), setupMedicineChannel: jest.fn(), dismissChatNotifications: jest.fn() }));

/* Playing and recording need the phone. */
jest.mock('expo-audio', () => ({
  AudioQuality: {},
  IOSOutputFormat: {},
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioPlayer: () => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn() }),
  useAudioPlayerStatus: () => ({ playing: false, isLoaded: false, currentTime: 0, duration: 0 }),
  useAudioRecorder: () => ({ prepareToRecordAsync: jest.fn(), record: jest.fn(), stop: jest.fn(), uri: null }),
  useAudioRecorderState: () => ({ durationMillis: 0 }),
}));

/* The video player needs the phone. */
jest.mock('expo-video', () => ({
  createVideoPlayer: jest.fn(),
  useVideoPlayer: () => ({ status: 'readyToPlay', play: jest.fn(), replaceAsync: jest.fn(async () => undefined), addListener: () => ({ remove: jest.fn() }) }),
  VideoView: jest.requireActual('react-native').View,
}));

/* Gestures run beside the app on a phone; there is no such place on a computer. */
jest.mock('react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings', () => ({ installUIRuntimeBindings: jest.fn() }));
