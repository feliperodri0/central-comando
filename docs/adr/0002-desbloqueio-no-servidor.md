# Desbloqueio do tema secreto no servidor

O repositório e o APK são públicos, então uma senha conferida no aplicativo poderia ser extraída, e as imagens do tema não devem ser distribuídas com ele. Uma função do banco confere a senha e registra o desbloqueio por conta. As imagens ficam em um bucket privado, legível apenas por contas desbloqueadas.

## Consequências

- O primeiro desbloqueio exige internet.
- A senha e as imagens são cadastradas direto no Supabase e não aparecem nas migrations.
