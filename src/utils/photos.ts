import { Directory, File, Paths } from 'expo-file-system';
import { v4 as uuidv4 } from 'uuid';
import { getPhotoExtension } from './photo-file-utils';

/** Photos picked or shared to use as pictures. Older chat pics given to people are in "person-pics". */
const PHOTO_DIR = 'photos';

/** Copies a picture into the app's own files, so it stays, and returns its file:// uri. */
export async function savePhoto(sourceUri: string, name = sourceUri): Promise<string> {
  const dir = new Directory(Paths.document, PHOTO_DIR);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const target = new File(dir, `${uuidv4()}${getPhotoExtension(name)}`);
  await new File(sourceUri).copy(target);
  return target.uri;
}

/** Deletes the chat notification pics that older versions saved. Pictures given to people are kept elsewhere. */
export function deleteChatPicsCache(): void {
  try {
    const dir = new Directory(Paths.document, 'chat-pics');
    if (dir.exists) dir.delete();
  } catch {
    // Tried again on the next start.
  }
}
