import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import type { ChatFileKind } from '@/api/chat.api';
import { dropFile, keepFile, localUri, sizeOf, toJpeg } from '@/features/notes/files';

import { videoPicture } from './video-picture';

/** A file picked for the chat, kept in the app's own folder until the server has it. */
export type LocalChatFile = {
  kind: ChatFileKind;
  /** Name inside the app's folder. */
  fileName: string;
  /** Name the others see. */
  name: string;
  size: number;
  durationSeconds?: number;
  /** Picture from a video, in the same folder. */
  previewName?: string;
};

export function dropChatFile({ fileName, previewName }: LocalChatFile) {
  dropFile(fileName);
  if (previewName) dropFile(previewName);
}

const MB = 1024 * 1024;
/** Same limits as the server (chatFile.controller.js). */
export const MAX_SIZE: Record<ChatFileKind, number> = { PHOTO: 10 * MB, VOICE: 10 * MB, VIDEO: 50 * MB, DOCUMENT: 20 * MB };
const TYPES: Record<string, { kind: ChatFileKind; extension: string }> = {
  'image/jpeg': { kind: 'PHOTO', extension: '.jpg' },
  'image/png': { kind: 'PHOTO', extension: '.png' },
  'video/mp4': { kind: 'VIDEO', extension: '.mp4' },
  'video/3gpp': { kind: 'VIDEO', extension: '.3gp' },
  'video/quicktime': { kind: 'VIDEO', extension: '.mov' },
  'video/webm': { kind: 'VIDEO', extension: '.webm' },
  'application/pdf': { kind: 'DOCUMENT', extension: '.pdf' },
  'application/msword': { kind: 'DOCUMENT', extension: '.doc' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { kind: 'DOCUMENT', extension: '.docx' },
  'application/vnd.ms-excel': { kind: 'DOCUMENT', extension: '.xls' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { kind: 'DOCUMENT', extension: '.xlsx' },
  'text/plain': { kind: 'DOCUMENT', extension: '.txt' },
};
const EXTENSIONS: Record<string, string> = { '.jpeg': 'image/jpeg', '.m4v': 'video/mp4' };
for (const [type, { extension }] of Object.entries(TYPES)) EXTENSIONS[extension] = type;

/** What may be sent, by type or else by the end of the name (some phones send no type). */
export function fileType(name: string, mimeType?: string | null) {
  const extension = /\.[a-z0-9]+$/i.exec(name)?.[0].toLowerCase() ?? '';
  return TYPES[mimeType ?? ''] ?? TYPES[EXTENSIONS[extension] ?? ''] ?? null;
}

/** 1258291 → "1.2 MB" */
export function fileSize(bytes: number) {
  return bytes < 1024 * 100 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MB).toFixed(bytes < 10 * MB ? 1 : 0)} MB`;
}

/** Null: closed without choosing. */
export type Picked = LocalChatFile | 'camera' | 'tooBig' | 'unsupported' | null;
export type Source = 'photo' | 'video' | 'gallery' | 'document';

type Chosen = { uri: string; name: string; mimeType?: string | null; size?: number | null; milliseconds?: number | null };

async function keep({ uri, name: givenName, mimeType, size: saidSize, milliseconds }: Chosen): Promise<Picked> {
  const type = fileType(givenName, mimeType);
  if (!type) return 'unsupported';
  // Before copying a huge file; the real size is counted afterwards.
  if (saidSize && saidSize > MAX_SIZE[type.kind]) return 'tooBig';
  const fileName = await keepFile(uri, type.extension);
  const size = sizeOf(localUri(fileName));
  if (size > MAX_SIZE[type.kind]) {
    dropFile(fileName);
    return 'tooBig';
  }
  // The server goes by the end of the name.
  const name = fileType(givenName)?.kind === type.kind ? givenName : givenName + type.extension;
  const durationSeconds = milliseconds ? Math.round(milliseconds / 100) / 10 : undefined;
  const previewName = type.kind === 'VIDEO' ? await videoPicture(fileName, durationSeconds) : undefined;
  return { kind: type.kind, fileName, name, size, durationSeconds, previewName };
}

export async function pickFile(from: Source): Promise<Picked> {
  if (from === 'document') {
    const picked = await DocumentPicker.getDocumentAsync({ type: Object.keys(TYPES).filter((t) => !t.startsWith('video/')), copyToCacheDirectory: false });
    const doc = picked.canceled ? null : picked.assets[0];
    return doc ? keep(doc) : null;
  }
  if (from !== 'gallery' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'camera';
  const picked =
    from === 'gallery'
      ? await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 1 })
      : await ImagePicker.launchCameraAsync(from === 'photo' ? { mediaTypes: ['images'], quality: 1 } : { mediaTypes: ['videos'], videoMaxDuration: 60 });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;
  if (asset.type === 'video') return keep({ uri: asset.uri, name: asset.fileName ?? 'video', mimeType: asset.mimeType, size: asset.fileSize, milliseconds: asset.duration });
  return keep({ uri: await toJpeg(asset), name: 'photo.jpg', mimeType: 'image/jpeg' });
}
