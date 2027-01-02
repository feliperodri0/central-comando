import type { PostStatus } from '@/data/organizer';

export const POST_STATUSES: readonly { value: PostStatus; label: string }[] = [
  { value: 'ideia', label: 'Ideia' },
  { value: 'rascunho', label: 'Rascunho' },
  { value: 'publicado', label: 'Publicado' },
];
