import { supabase } from '@/lib/supabase';

import { IMAGE_KEYS } from './imageKeys';

const mockFiles = new Set<string>();
const mockLater = () => new Promise((resolve) => setTimeout(resolve, 3));

jest.mock('expo-file-system', () => {
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');
    }
    get exists() {
      return [...mockFiles].some((uri) => uri === this.uri || uri.startsWith(`${this.uri}/`));
    }
    create() {
      mockFiles.add(this.uri);
    }
    delete() {
      for (const uri of [...mockFiles]) if (uri === this.uri || uri.startsWith(`${this.uri}/`)) mockFiles.delete(uri);
    }
  }
  class File extends Directory {
    static async downloadFileAsync(_url: string, to: File) {
      await mockLater();
      mockFiles.add(to.uri);
    }
    moveSync(to: File) {
      if (!mockFiles.delete(this.uri)) throw new Error('missing file');
      mockFiles.add(to.uri);
    }
    async move(to: File) {
      await mockLater();
      this.moveSync(to);
    }
  }
  return { Directory, File, Paths: { document: 'file:///documents' } };
});

const { deleteImages, downloadImages, savedImages } =
  jest.requireActual<typeof import('./secretImages')>('./secretImages');

const signal = () => new AbortController().signal;

beforeEach(() => {
  mockFiles.clear();
  jest.spyOn(supabase.storage, 'from').mockReturnValue({
    createSignedUrls: async (paths: string[]) => {
      await mockLater();
      return { data: paths.map((path) => ({ signedUrl: `https://example.com/${path}` })), error: null };
    },
  } as never);
});

it('devolve todas as imagens já salvas no aparelho', async () => {
  const images = await downloadImages('ana', signal());
  expect(Object.keys(images).sort()).toEqual([...IMAGE_KEYS].sort());
  expect(savedImages('ana')).toEqual(images);
  expect(savedImages('bia')).toEqual({});
});

it('um download cancelado não deixa imagens depois de apagar', async () => {
  for (const wait of [0, 4]) {
    const controller = new AbortController();
    const download = downloadImages('ana', controller.signal);
    await new Promise((resolve) => setTimeout(resolve, wait));
    controller.abort();
    deleteImages('ana');
    await download;
    expect(savedImages('ana')).toEqual({});
  }
});
