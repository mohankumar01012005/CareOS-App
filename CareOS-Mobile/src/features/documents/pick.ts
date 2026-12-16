import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import type { PickedFile } from '@/api/documents.api';

/** The online backend accepts up to 4 MB (hosting limit); keep in step with MAX_DOCUMENT_FILE_SIZE_MB. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** File types the backend accepts. */
const ACCEPTED_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
];

export type PickResult = { file: PickedFile } | { error: 'denied' | 'tooBig' } | null;

function check(file: PickedFile): PickResult {
  if (file.size && file.size > MAX_UPLOAD_BYTES) return { error: 'tooBig' };
  return { file };
}

/** Opens the camera. Photos are compressed so they upload on slow networks. */
export async function takePhoto(): Promise<PickResult> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return { error: 'denied' };
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 });
  if (result.canceled || !result.assets?.length) return null;
  const a = result.assets[0];
  return check({
    uri: a.uri,
    name: a.fileName ?? `photo-${Date.now()}.jpg`,
    mimeType: a.mimeType ?? 'image/jpeg',
    size: a.fileSize,
  });
}

/** Opens the phone's files (PDF, photo, Word…). */
export async function chooseFile(): Promise<PickResult> {
  const result = await DocumentPicker.getDocumentAsync({ type: ACCEPTED_TYPES, copyToCacheDirectory: true });
  if (result.canceled || !result.assets?.length) return null;
  const a = result.assets[0];
  return check({
    uri: a.uri,
    name: a.name,
    mimeType: a.mimeType ?? 'application/octet-stream',
    size: a.size,
  });
}
