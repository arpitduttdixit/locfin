import { useId, useState, type ComponentProps } from 'react'
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Info, Plus, Save, Sparkles, X } from 'lucide-react'
import { createRule, fetchCategories, fetchTransaction, reapplyRules } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import type { Transaction } from '@/types'
import type { useTransactionUpdate } from '@/hooks/use-transaction-update'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PrivacyAmount } from '@/components/ui/privacy-amount'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface TransactionDetailsDialogProps {
  transaction: Transaction | null
  onClose: () => void
  finalFocus?: ComponentProps<typeof DialogContent>['finalFocus']
  updateTxMutation: ReturnType<typeof useTransactionUpdate>
  rulePromptTx?: { tx: Transaction; newCategoryName: string } | null
  onDismissRulePrompt?: () => void
}

export function TransactionDetailsDialog({
  transaction,
  onClose,
  finalFocus,
  updateTxMutation,
  rulePromptTx,
  onDismissRulePrompt,
}: TransactionDetailsDialogProps) {
  const fieldId = useId()
  const queryClient = useQueryClient()
  const [notesDraft, setNotesDraft] = useState<string | null>(null)
  const [tagsDraft, setTagsDraft] = useState<string | null>(null)
  const { data: details } = useQuery({
    queryKey: ['transaction', transaction?.id],
    queryFn: transaction ? () => fetchTransaction(transaction.id) : skipToken,
  })
  const selectedTx = details ?? transaction
  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
    enabled: !!transaction || !!rulePromptTx,
  })

  const [showQuickRuleModal, setShowQuickRuleModal] = useState(false)
  const [quickRulePattern, setQuickRulePattern] = useState('')
  const [quickRuleField, setQuickRuleField] = useState('cleaned_payee')
  const [quickRuleCategory, setQuickRuleCategory] = useState('')
  const [quickRuleSuccessMsg, setQuickRuleSuccessMsg] = useState('')

  const createRuleQuickMutation = useMutation({
    mutationFn: async () => {
      await createRule({
        match_field: quickRuleField,
        match_type: 'CONTAINS',
        match_pattern: quickRulePattern,
        target_category_id: quickRuleCategory,
        priority: 60,
        is_active: true,
      })
      return reapplyRules()
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['transaction'] })
      queryClient.invalidateQueries({ queryKey: ['rules'] })
      queryClient.invalidateQueries({ queryKey: ['analytics'] })
      setQuickRuleSuccessMsg(`Rule created! Re-categorized ${data.updated_count} transactions.`)
      setTimeout(() => {
        setQuickRuleSuccessMsg('')
        setShowQuickRuleModal(false)
      }, 2000)
    },
  })

  const handleOpenQuickRule = (tx: Transaction) => {
    setQuickRulePattern(tx.cleaned_payee || tx.raw_narration)
    setQuickRuleField(tx.cleaned_payee ? 'cleaned_payee' : 'raw_narration')
    setQuickRuleCategory(tx.category_id || categoriesData?.[0]?.id || '')
    setQuickRuleSuccessMsg('')
    setShowQuickRuleModal(true)
  }

  const quickRuleDialog = (
    <Dialog open={showQuickRuleModal} onOpenChange={setShowQuickRuleModal}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold flex items-center gap-2">
            <Sparkles className="size-4 text-primary" /> Create Auto-Categorization Rule
          </DialogTitle>
          <DialogDescription className="text-xs">
            Future and existing transactions matching this pattern will be categorized
            automatically
          </DialogDescription>
        </DialogHeader>

        {quickRuleSuccessMsg ? (
          <div className="py-6 flex flex-col items-center justify-center gap-2 text-center">
            <CheckCircle2 className="size-8 text-success" />
            <p className="text-xs font-semibold text-foreground">{quickRuleSuccessMsg}</p>
          </div>
        ) : (
          <FieldGroup className="flex flex-col gap-3 py-2 text-xs">
            <Field className="flex flex-col gap-1">
              <FieldLabel htmlFor={`${fieldId}-match-field`} className="font-semibold text-foreground">
                Target Field
              </FieldLabel>
              <Select
                value={quickRuleField}
                onValueChange={(val) => setQuickRuleField(val || 'cleaned_payee')}
              >
                <SelectTrigger id={`${fieldId}-match-field`} className="h-8.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="cleaned_payee">Cleaned Payee Name</SelectItem>
                    <SelectItem value="raw_narration">Raw Statement Narration</SelectItem>
                    <SelectItem value="upi_vpa">UPI VPA</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <Field className="flex flex-col gap-1">
              <FieldLabel htmlFor={`${fieldId}-match-pattern`} className="font-semibold text-foreground">
                Pattern / Match Keyword *
              </FieldLabel>
              <Input
                id={`${fieldId}-match-pattern`}
                value={quickRulePattern}
                onChange={(e) => setQuickRulePattern(e.target.value)}
                className="h-8.5"
                placeholder="e.g. SWIGGY"
              />
            </Field>

            <Field className="flex flex-col gap-1">
              <FieldLabel htmlFor={`${fieldId}-rule-category`} className="font-semibold text-foreground">
                Assign Category *
              </FieldLabel>
              <Select
                value={quickRuleCategory}
                onValueChange={(val) => setQuickRuleCategory(val || '')}
              >
                <SelectTrigger id={`${fieldId}-rule-category`} className="h-8.5">
                  <SelectValue placeholder="Select Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {categoriesData?.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <DialogFooter className="gap-2 pt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowQuickRuleModal(false)}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => createRuleQuickMutation.mutate()}
                disabled={
                  createRuleQuickMutation.isPending ||
                  !quickRulePattern.trim() ||
                  !quickRuleCategory
                }
                className="gap-1.5 cursor-pointer"
              >
                <Plus data-icon="inline-start" />
                {createRuleQuickMutation.isPending
                  ? 'Saving & Applying...'
                  : 'Create & Apply Rule'}
              </Button>
            </DialogFooter>
          </FieldGroup>
        )}
      </DialogContent>
    </Dialog>
  )

  return (
    <>
      <Dialog
        open={!!transaction}
        onOpenChange={(open) => {
          if (!open) {
            setNotesDraft(null)
            setTagsDraft(null)
            onClose()
          }
        }}
      >
        <DialogContent className="max-w-md" finalFocus={finalFocus}>
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <Info className="size-4 text-primary" /> Transaction Details
            </DialogTitle>
            <DialogDescription className="text-xs">
              Complete raw metadata and parsed financial fields
            </DialogDescription>
          </DialogHeader>
          {selectedTx && (
            <div className="flex flex-col gap-3 pt-2 text-xs">
              <div className="rounded-lg border p-3 bg-muted/30 flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Amount:</span>
                  <span className="font-bold font-mono text-base text-foreground">
                    <PrivacyAmount
                      amount={selectedTx.amount}
                      prefix={selectedTx.tx_type === 'CREDIT' ? '+ ' : '- '}
                      className={
                        selectedTx.tx_type === 'CREDIT' ? 'text-success' : 'text-destructive'
                      }
                    />
                  </span>
                </div>
                {selectedTx.splitwise_entry_id && <div className="flex justify-between items-center"><span>{selectedTx.is_split ? 'Split · your expense:' : 'Splitwise settlement · your expense:'}</span><PrivacyAmount amount={selectedTx.personal_expense_amount ?? 0} /></div>}
                {selectedTx.running_balance !== undefined && selectedTx.running_balance !== null && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Running Balance:</span>
                    <span className="font-mono text-xs font-semibold text-foreground">
                      <PrivacyAmount amount={selectedTx.running_balance} />
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date:</span>
                  <span className="font-mono text-foreground">
                    {formatDate(selectedTx.tx_date)}
                  </span>
                </div>
                {selectedTx.value_date && selectedTx.value_date !== selectedTx.tx_date && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Value Date:</span>
                    <span className="font-mono text-foreground">
                      {formatDate(selectedTx.value_date)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Type:</span>
                  <Badge variant={selectedTx.tx_type === 'CREDIT' ? 'default' : 'secondary'}>
                    {selectedTx.tx_type}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Payment Mode:</span>
                  <span className="font-medium text-foreground">{selectedTx.payment_mode}</span>
                </div>
                {selectedTx.account_name && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Account:</span>
                    <span className="font-medium text-foreground">{selectedTx.account_name}</span>
                  </div>
                )}
                <div className="flex justify-between items-center py-0.5">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    Category:
                    {selectedTx.is_manual_category && (
                      <Badge variant="outline" className="px-1.5 py-0">
                        Manual
                      </Badge>
                    )}
                  </span>
                  <Select
                    value={selectedTx.category_id || 'UNSET'}
                    onValueChange={(val) => {
                      const newCatId = val === 'UNSET' ? '' : val
                      updateTxMutation.mutate({
                        id: selectedTx.id,
                        payload: { category_id: newCatId },
                      })
                    }}
                    disabled={updateTxMutation.isPending && updateTxMutation.variables.id === selectedTx.id}
                  >
                    <SelectTrigger
                      aria-label="Select Category"
                      className="h-8 w-48 sm:w-56 cursor-pointer"
                    >
                      <SelectValue placeholder="Select Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="UNSET">
                          <span className="text-muted-foreground italic">Uncategorized</span>
                        </SelectItem>
                        {categoriesData?.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            <div className="flex items-center gap-2">
                              <span
                                className="size-2 rounded-full shrink-0"
                                style={{ backgroundColor: cat.color_hex }}
                              />
                              <span>{cat.name}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
                {selectedTx.cleaned_payee && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Cleaned Payee:</span>
                    <span className="font-semibold text-foreground">
                      {selectedTx.cleaned_payee}
                    </span>
                  </div>
                )}
                {selectedTx.upi_vpa && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">UPI VPA:</span>
                    <span className="font-mono text-foreground">{selectedTx.upi_vpa}</span>
                  </div>
                )}
                {selectedTx.card_last4 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Card Swiped:</span>
                    <span className="font-mono text-foreground">•••• {selectedTx.card_last4}</span>
                  </div>
                )}
                {selectedTx.reference_number && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Ref / UTR:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-foreground">
                        {selectedTx.reference_number}
                      </span>
                      <CopyButton value={selectedTx.reference_number} label="Copy Ref / UTR" />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Raw Statement Narration
                  </p>
                  <CopyButton value={selectedTx.raw_narration} label="Copy Narration" />
                </div>
                <div className="p-2.5 rounded-md bg-muted font-mono text-[11px] text-foreground break-all border">
                  {selectedTx.raw_narration}
                </div>
              </div>

              {updateTxMutation.isError && updateTxMutation.variables?.id === selectedTx.id && (
                <Alert variant="destructive"><AlertDescription>
                  Could not save changes. Your draft is still here. Try Save again.
                </AlertDescription></Alert>
              )}
              {/* Notes & Tags Editor */}
              <div className="flex flex-col gap-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Notes & Tags
                  </p>
                  {(notesDraft !== null || tagsDraft !== null) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-6 px-2.5 gap-1 cursor-pointer"
                      disabled={updateTxMutation.isPending}
                      onClick={() => {
                        updateTxMutation.mutate({
                          id: selectedTx.id,
                          payload: {
                            ...(notesDraft !== null ? { notes: notesDraft } : {}),
                            ...(tagsDraft !== null ? { tags: tagsDraft } : {}),
                          },
                        }, {
                          onSuccess: () => {
                            setNotesDraft(null)
                            setTagsDraft(null)
                          },
                        })
                      }}
                    >
                      <Save data-icon="inline-start" /> Save Notes & Tags
                    </Button>
                  )}
                </div>
                <FieldGroup className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Field>
                    <FieldLabel
                      htmlFor={`${fieldId}-notes`}
                      className="text-[10px] text-muted-foreground block mb-0.5 font-medium"
                    >
                      Custom Notes
                    </FieldLabel>
                    <Input
                      id={`${fieldId}-notes`}
                      disabled={updateTxMutation.isPending}
                      placeholder="Add private note..."
                      className="h-8"
                      value={notesDraft ?? selectedTx.notes ?? ''}
                      onChange={(event) => setNotesDraft(event.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel
                      htmlFor={`${fieldId}-tags`}
                      className="text-[10px] text-muted-foreground block mb-0.5 font-medium"
                    >
                      Tags (comma-separated)
                    </FieldLabel>
                    <Input
                      id={`${fieldId}-tags`}
                      disabled={updateTxMutation.isPending}
                      placeholder="e.g. tax, business, personal"
                      className="h-8"
                      value={tagsDraft ?? selectedTx.tags ?? ''}
                      onChange={(event) => setTagsDraft(event.target.value)}
                    />
                  </Field>
                </FieldGroup>
              </div>

              {/* Quick Action: Create Auto-Categorization Rule */}
              <div className="pt-2 border-t flex justify-end">
                <Button
                  size="sm"
                  onClick={() => handleOpenQuickRule(selectedTx)}
                  className="gap-1.5 w-full sm:w-auto cursor-pointer"
                >
                  <Sparkles data-icon="inline-start" className="text-primary-foreground" /> Create
                  Auto-Rule from Payee
                </Button>
              </div>
            </div>
          )}
          {transaction && quickRuleDialog}
        </DialogContent>
      </Dialog>

      {!transaction && quickRuleDialog}

      {/* Smart Rule Suggestion Floating Prompt */}
      {rulePromptTx && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md rounded-xl border border-primary/30 bg-card p-4 shadow-xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-primary font-semibold text-xs">
              <Sparkles className="size-4" />
              <span>Create Auto-Rule for Future Transactions?</span>
            </div>
            <Button
              variant="ghost"
              onClick={() => onDismissRulePrompt?.()}
              className="cursor-pointer"
            >
              <X data-icon="inline-start" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
            You categorized this transaction as{' '}
            <strong className="text-foreground">{rulePromptTx.newCategoryName}</strong>. Would you
            like to automatically assign this category to all future transactions from{' '}
            <strong className="text-foreground">{rulePromptTx.tx.cleaned_payee}</strong>?
          </p>
          <div className="mt-3 flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 cursor-pointer"
              onClick={() => onDismissRulePrompt?.()}
            >
              Dismiss
            </Button>
            <Button
              size="sm"
              className="h-7 gap-1.5 cursor-pointer"
              onClick={() => {
                handleOpenQuickRule(rulePromptTx.tx)
                onDismissRulePrompt?.()
              }}
            >
              <Sparkles data-icon="inline-start" />
              Create Rule
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
