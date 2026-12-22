import { QueryClient } from '@tanstack/react-query';

/** Instância única: o cliente da API também usa para atualizar o jogador quando uma resposta traz XP novo. */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 15_000 } },
});
