import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import type { NoteFileKind } from '@/api/notes.api';

/** A photo or voice message picked for a note, kept on this phone until the server has it. */
export type LocalNoteFile = {
  kind: NoteFileKind;
  /** Name inside the app's own folder (the folder's full path can change when the app is updated). */
  fileName: string;
  mimeType: string;
  durationSeconds?: number;
};

/** Big enough to read a prescription, small enough for 2G. */
const PHOTO_MAX_PX = 1600;

const folder = () => new Directory(Paths.document, 'note-files');
const fileOf = (fileName: string) => new File(folder(), fileName);

/** Bytes of a file on this phone. */
export const sizeOf = (uri: string) => new File(uri).size;

export const localUri = (fileName: string) => fileOf(fileName).uri;

/** Moves a new photo or recording out of the cache, which Android may empty at any time. */
export async function keepFile(uri: string, extension: string) {
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const fileName = `${Date.now()}-${Math.floor(Math.random() * 1e9)}${extension}`;
  // A file of another app (content:) is copied; the person's own file stays where it is.
  if (uri.startsWith('content:')) await new File(uri).copy(fileOf(fileName));
  else await new File(uri).move(fileOf(fileName));
  return fileName;
}

/** Never throws: a file that is already gone is fine. */
export function dropFile(fileName: string) {
  try {
    const file = fileOf(fileName);
    if (file.exists) file.delete();
  } catch {
    // Left behind; it is inside the app's own folder and goes when the app is removed.
  }
}

export type PhotoResult = LocalNoteFile | 'denied' | null;

/** Camera or gallery → upright JPEG of at most `maxPx`, in the cache. `square` lets the person choose the part first. */
export async function pickJpeg(from: 'camera' | 'gallery', maxPx: number, square = false): Promise<string | 'denied' | null> {
  if (from === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return 'denied';
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: square, aspect: [1, 1] };
  const picked =
    from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  const photo = picked.canceled ? null : picked.assets[0];
  if (!photo) return null;

  return toJpeg(photo, maxPx);
}

/** Upright JPEG of at most `maxPx`, in the cache. */
export async function toJpeg(photo: Pick<ImagePicker.ImagePickerAsset, 'uri' | 'width' | 'height'>, maxPx = PHOTO_MAX_PX) {
  const context = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > maxPx) {
    context.resize(photo.width >= photo.height ? { width: maxPx } : { height: maxPx });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  return saved.uri;
}

export async function pickPhoto(from: 'camera' | 'gallery'): Promise<PhotoResult> {
  const uri = await pickJpeg(from, PHOTO_MAX_PX);
  if (uri === 'denied') return 'denied';
  if (!uri) return null;
  return { kind: 'PHOTO', fileName: await keepFile(uri, '.jpg'), mimeType: 'image/jpeg' };
}
