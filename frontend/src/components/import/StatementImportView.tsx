import { StatementUploader } from './StatementUploader'

export function StatementImportView() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Statement Import</h1>
        <p className="mt-1 text-sm text-muted-foreground">Upload bank and credit card statements.</p>
      </div>
      <StatementUploader />
    </div>
  )
}
