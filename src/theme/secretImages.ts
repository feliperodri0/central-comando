import { Directory, File, Paths } from 'expo-file-system';

import { supabase } from '@/lib/supabase';

import { IMAGE_KEYS, type ImageKey } from './imageKeys';

export type SecretImages = Partial<Record<ImageKey, string>>;

const BUCKET = 'secret-theme';
const LINK_SECONDS = 300;

const folderOf = (accountId: string) => new Directory(Paths.document, BUCKET, accountId);

/** Images already on this device, by key. */
export function savedImages(accountId: string): SecretImages {
  const folder = folderOf(accountId);
  const images: SecretImages = {};
  for (const key of IMAGE_KEYS) {
    const file = new File(folder, `${key}.jpg`);
    if (file.exists) images[key] = file.uri;
  }
  return images;
}

/** Saves the images this device does not have yet. What fails is left for the next try, and nothing is saved after an abort. */
export async function downloadImages(accountId: string, signal: AbortSignal): Promise<SecretImages> {
  const saved = savedImages(accountId);
  const missing = IMAGE_KEYS.filter((key) => !saved[key]);
  if (missing.length === 0) return saved;
  const { data } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(missing.map((key) => `${key}.jpg`), LINK_SECONDS);
  if (signal.aborted) return {};
  const folder = folderOf(accountId);
  folder.create({ intermediates: true, idempotent: true });
  await Promise.allSettled(
    missing.map(async (key, index) => {
      const url = data?.[index]?.signedUrl;
      if (!url) return;
      // A download cut in half must never look like a finished image.
      const partial = new File(folder, `${key}.part`);
      if (partial.exists) partial.delete();
      await File.downloadFileAsync(url, partial, { signal });
      if (signal.aborted) return;
      partial.moveSync(new File(folder, `${key}.jpg`));
    }),
  );
  return savedImages(accountId);
}

export function deleteImages(accountId: string): void {
  const folder = folderOf(accountId);
  if (folder.exists) folder.delete();
}
