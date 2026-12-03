import { useMutation, useQueryClient } from '@tanstack/react-query'
import { updateTransaction, type UpdateTransactionPayload } from '@/lib/api'
import type { Transaction } from '@/types'

export function useTransactionUpdate(onCategoryChange?: (transaction: Transaction) => void) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateTransactionPayload }) =>
      updateTransaction(id, payload),
    onSuccess: async (transaction, { payload }) => {
      const queryKey = ['transaction', transaction.id]
      await queryClient.cancelQueries({ queryKey, exact: true })
      queryClient.setQueryData(queryKey, transaction)
      void queryClient.invalidateQueries({ queryKey: ['transactions'] })
      void queryClient.invalidateQueries({ queryKey: ['analytics'] })
      void queryClient.invalidateQueries({ queryKey: ['budgets'] })
      if (payload.category_id) onCategoryChange?.(transaction)
    },
    onError: (error) => {
      console.error('Failed to update transaction:', error)
    },
  })
}
