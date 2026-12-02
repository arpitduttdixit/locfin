import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function WhatsNewView() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="text-3xl font-bold tracking-tight">What's new in Locfin</h1>
      <Card>
        <CardHeader>
          <CardTitle>A new look for your ledger</CardTitle>
          <CardDescription>Locfin has its own identity and a refreshed light and dark theme.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Use the Transactions screen to search and filter your imported records.</li>
            <li>Union Bank savings PDFs support split debit and credit headings and direction markers.</li>
            <li>Open Data Health to see which statement periods you have covered.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
