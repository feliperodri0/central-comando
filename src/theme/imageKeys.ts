export const IMAGE_KEYS = ['rotina', 'estudos', 'criancas', 'financas', 'rede-social'] as const;
export type ImageKey = (typeof IMAGE_KEYS)[number];
