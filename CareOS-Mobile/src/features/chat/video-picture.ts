import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { createVideoPlayer } from 'expo-video';

import { keepFile, localUri } from '@/features/notes/files';

/** Sharp in the chat, also from an upright video, and still a small file for the others to load. */
const MAX_PX = 800;

/** Saves one picture from the video, so the chat can show it without loading the video. A video without one can still be sent. */
export async function videoPicture(videoName: string, seconds?: number): Promise<string | undefined> {
  // The library takes the path as it is written, without decoding %20 and the like.
  const player = createVideoPlayer(decodeURIComponent(localUri(videoName)));
  try {
    // The very first picture is often black.
    const [frame] = await player.generateThumbnailsAsync(Math.min(1, (seconds ?? 0) / 2), { maxWidth: MAX_PX, maxHeight: MAX_PX });
    const image = await ImageManipulator.manipulate(frame).renderAsync();
    return await keepFile((await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.5 })).uri, '.jpg');
  } catch {
    return undefined;
  } finally {
    player.release();
  }
}
