import { File, UploadType } from 'expo-file-system';
import { create } from 'zustand';

import { sendMessage, startUpload } from '@/api/chat.api';
import { ApiError } from '@/api/errors';
import { localUri } from '@/features/notes/files';

import type { LocalChatFile } from './files';

/** No byte moved for this long: the internet is gone, try again later. */
const STUCK_MS = 45_000;

/** The server takes no bigger picture of a video (chat.validator.js). */
const MAX_PREVIEW_CHARS = 200_000;

/** How much of each file is sent, 0 to 1. */
export const useUploadProgress = create<Record<string, number>>(() => ({}));

/** Sends the file straight to the storage, then makes it a message. Safe to call again: nothing is sent or saved twice. */
export async function sendChatFile(circleId: string, chatWith: string, id: string, file: LocalChatFile, replyTo?: string) {
  const { fileName, previewName, kind, name, size, durationSeconds } = file;
  // Only something nice to have: the video goes without it if it is gone.
  const picture = previewName ? await new File(localUri(previewName)).base64().catch(() => undefined) : undefined;
  const preview = picture && picture.length <= MAX_PREVIEW_CHARS ? picture : undefined;
  const { uploadUrl, headers } = await startUpload(circleId, chatWith, { id, kind, name, size, durationSeconds, preview });
  if (uploadUrl) await upload(id, new File(localUri(fileName)), uploadUrl, headers);
  await sendMessage(circleId, chatWith, { id, file: true, replyTo });
}

async function upload(id: string, file: File, url: string, headers: Record<string, string>) {
  if (!file.exists) throw new ApiError(400, 'FILE_GONE', 'The file is not on this phone any more');
  const stop = new AbortController();
  let timer = setTimeout(() => stop.abort(), STUCK_MS);
  let shown = 0;
  let status = 0;
  try {
    const result = await file.upload(url, {
      httpMethod: 'PUT',
      uploadType: UploadType.BINARY_CONTENT,
      headers,
      signal: stop.signal,
      onProgress: ({ bytesSent, totalBytes }) => {
        clearTimeout(timer);
        timer = setTimeout(() => stop.abort(), STUCK_MS);
        const part = totalBytes > 0 ? bytesSent / totalBytes : 0;
        // Every 5 % is enough to look at.
        if (part - shown < 0.05) return;
        shown = part;
        useUploadProgress.setState({ [id]: part });
      },
    });
    status = result.status;
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'The file could not be sent');
  } finally {
    clearTimeout(timer);
    useUploadProgress.setState((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)), true);
  }
  if (status >= 300) throw new ApiError(status, 'UPLOAD_REFUSED', `Storage answered ${status}`);
}
