/**
 * Always load LiveKit through this file (engine.ts does). With `require('livekit-client')` the app would get a second
 * copy beside the one that @livekit/react-native imports, and the two do not know each other's videos: the picture of
 * the other person then stays blurred and stands still.
 */
export * as client from 'livekit-client';
export * as native from '@livekit/react-native';
