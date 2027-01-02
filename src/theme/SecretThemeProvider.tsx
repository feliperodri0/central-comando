import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { withTimeout } from '@/lib/withTimeout';

import { deleteImages, downloadImages, savedImages, type SecretImages } from './secretImages';
import * as server from './secretUnlock';
import { SecretColors, useTheme } from './ThemeProvider';

type SecretTheme = {
  unlocked: boolean;
  /** Unlocked and chosen. */
  active: boolean;
  images: SecretImages;
  unlock: (password: string) => Promise<server.UnlockResult>;
  /** Gives false when the server could not be reached, and then nothing changes. */
  lock: () => Promise<boolean>;
  /** Removes from the device what belongs to this account. */
  forget: () => Promise<void>;
};

const Context = createContext<SecretTheme | null>(null);
/** How long the congratulations wait for the images. Slower ones show up when they arrive. */
const IMAGES_WAIT_MS = 4_000;
const keyOf = (accountId: string) => `secret-theme-${accountId}`;

/** The unlock belongs to the account, so it is checked again on each start and kept for use without internet. */
export function SecretThemeProvider({ accountId, children }: { accountId: string; children: ReactNode }) {
  const { appearance, choose } = useTheme();
  const [unlocked, setUnlocked] = useState<boolean>();
  const [images, setImages] = useState<SecretImages>({});
  const download = useRef<AbortController>(undefined);

  const fetchImages = useCallback(async () => {
    download.current?.abort();
    const { signal } = (download.current = new AbortController());
    const found = await downloadImages(accountId, signal).catch(() => savedImages(accountId));
    if (!signal.aborted) setImages(found);
  }, [accountId]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const saved = (await AsyncStorage.getItem(keyOf(accountId)).catch(() => null)) !== null;
      if (!mounted) return;
      setUnlocked(saved);
      if (saved) setImages(savedImages(accountId));

      const current = await server.readUnlock().catch(() => null);
      if (!mounted) return;
      if (current === false && saved) {
        await AsyncStorage.removeItem(keyOf(accountId));
        deleteImages(accountId);
        if (mounted) setUnlocked(false);
        return;
      }
      if (current && !saved) {
        await AsyncStorage.setItem(keyOf(accountId), 'unlocked');
        if (mounted) setUnlocked(true);
      }
      if (current) await fetchImages();
    })();
    return () => {
      mounted = false;
      download.current?.abort();
    };
  }, [accountId, fetchImages]);

  if (unlocked === undefined) return null;

  const forget = async () => {
    download.current?.abort();
    await AsyncStorage.removeItem(keyOf(accountId));
    deleteImages(accountId);
    setUnlocked(false);
    setImages({});
  };

  const unlock = async (password: string) => {
    const result = await server.unlock(password);
    if (result !== 'unlocked') return result;
    await AsyncStorage.setItem(keyOf(accountId), 'unlocked');
    setUnlocked(true);
    choose({ secret: true });
    await withTimeout(fetchImages(), IMAGES_WAIT_MS, () => undefined);
    return result;
  };

  const lock = async () => {
    if (!(await server.lock())) return false;
    await forget();
    choose({ secret: false });
    return true;
  };

  const active = unlocked && appearance.secret;
  return (
    <Context value={{ unlocked, active, images, unlock, lock, forget }}>
      <SecretColors active={active}>{children}</SecretColors>
    </Context>
  );
}

export function useSecretTheme(): SecretTheme {
  const value = use(Context);
  if (!value) throw new Error('useSecretTheme must be used inside SecretThemeProvider');
  return value;
}
