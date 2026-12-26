/* Test setup: stand-ins for phone-only storage so app code can be tested on a computer. */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

/* Photos and recordings live in the phone's storage. */
jest.mock('@/features/notes/files', () => ({ localUri: (name: string) => `file:///notes/${name}`, dropFile: jest.fn(), keepFile: jest.fn(), pickPhoto: jest.fn() }));

/* Touches the phone's notification system as soon as it is imported. */
jest.mock('@/features/notifications/device', () => ({ unregisterForPush: jest.fn(), setupMedicineChannel: jest.fn(), dismissChatNotifications: jest.fn() }));
