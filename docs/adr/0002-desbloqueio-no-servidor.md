# Desbloqueio do tema secreto no servidor

O repositório e o APK são públicos, então uma senha conferida no aplicativo poderia ser extraída, e as imagens do tema não devem ser distribuídas com ele. Uma função do banco confere a senha e registra o desbloqueio por conta. As imagens ficam em um bucket privado, legível apenas por contas desbloqueadas.

## Consequências

- O primeiro desbloqueio exige internet.
- A senha e as imagens são cadastradas direto no Supabase e não aparecem nas migrations.
- A função não diz se a senha está certa. Uma resposta diferente permitiria testar senhas sem gastar tentativas, forçando a transação a ser desfeita. O aplicativo descobre o resultado consultando `theme_unlocks` em seguida.
- Acertar a senha também conta como tentativa e não zera o contador. Se zerasse, uma chamada seguinte na mesma transação revelaria o acerto.
- O limite de tentativas é por conta. Várias contas multiplicam as tentativas, então a força da senha ainda importa.
