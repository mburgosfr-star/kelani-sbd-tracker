import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

// Share only an exact copy of the validated export. The sheet owns the file
// until its completion callback, including when the user cancels.
export async function exportIosBackup(filename, json, title) {
  const path = filename.replace(/\.json$/, '-' + crypto.randomUUID() + '.json');
  const file = { directory: Directory.Cache, path };
  try {
    const { uri } = await Filesystem.writeFile({ ...file, encoding: Encoding.UTF8, data: json });
    const copy = await Filesystem.readFile({ ...file, encoding: Encoding.UTF8 });
    if (copy.data !== json || !uri?.startsWith('file://')) {
      throw new Error('Backup verification failed');
    }
    try {
      await Share.share({ title, files: [uri] });
      return true;
    } catch (error) {
      if (error?.message === 'Share canceled') return false;
      throw error;
    }
  } finally {
    try {
      await Filesystem.deleteFile(file);
    } catch (error) {
      console.warn('Could not remove temporary iOS backup', error);
    }
  }
}
