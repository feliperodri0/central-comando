# SQLite local com fila de envio própria

A pessoa precisa ler e editar sem internet. O aplicativo grava primeiro em SQLite, põe a mudança em uma fila e sincroniza com o Supabase quando há rede. Se a mesma linha for editada em dois aparelhos, a última edição vence.

## Alternativas consideradas

- **PowerSync**: entrega a sincronização pronta, mas acrescenta um serviço e uma conta para quatro conceitos simples.
- **Cache somente de leitura**: mais simples, mas impede editar sem internet.

## Consequências

- Em edições simultâneas, uma delas se perde por inteiro, sem mesclar campos.
- A ordem depende do relógio do celular. O servidor limita horários no futuro ao seu próprio relógio, para que um aparelho adiantado não vença para sempre.
- A última edição vale por linha. Se um aparelho exclui uma página e outro, sem saber, a renomeia depois, a página volta sem os itens excluídos.
- Exclusões são marcadas em `deleted_at`, porque uma linha apagada não teria como chegar aos outros aparelhos.
- Com o relógio adiantado, reenviar a mesma edição recebe um horário novo e pode vencer uma edição posterior de outro aparelho.
- O servidor ignora uma edição antiga sem devolver erro. O aplicativo precisa reconhecer a resposta vazia e baixar a linha de novo.
- As regras que dependem do tipo da página são conferidas no aplicativo. Uma recusa do servidor viraria um erro permanente na fila.
