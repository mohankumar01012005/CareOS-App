/* Test setup: stand-ins for phone-only storage so app code can be tested on a computer. */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
