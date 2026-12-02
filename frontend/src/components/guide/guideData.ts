import React from 'react'
import {
  UploadCloud,
  Layers,
  ReceiptText,
  Target,
  CreditCard,
  Sparkles,
  Store,
  ArrowLeftRight,
  Settings,
  Building2,
} from 'lucide-react'

export interface GuideStep {
  number: number
  title: string
  content: string
  proTip?: string
  calloutType?: 'tip' | 'warning' | 'security' | 'info'
  sampleData?: {
    label: string
    rows: { key: string; value: string }[]
  }
}

export interface GuideTopic {
  id: string
  title: string
  category: 'Getting Started' | 'Financial Intelligence' | 'Daily Tracking' | 'System & Storage'
  shortTitle: string
  readTime: string
  icon: React.ComponentType<{ className?: string }>
  iconColor: string
  summary: string
  ctaText: string
  ctaUrl: string
  steps: GuideStep[]
  footerNotes?: string
}

export const GUIDE_CATEGORIES = [
  'Getting Started',
  'Financial Intelligence',
  'Daily Tracking',
  'System & Storage',
] as const

export const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'providers',
    title: 'Supported Banks & Statement Formats',
    shortTitle: 'Supported Providers',
    category: 'Getting Started',
    readTime: '3 min read',
    icon: Building2,
    iconColor: '#3B82F6',
    summary:
      'Complete catalog of all Indian banks, credit cards, file formats, and password recipes natively supported by the Locfin offline parser engine.',
    ctaText: 'Test Statement Ingestion',
    ctaUrl: '/import',
    steps: [
      {
        number: 1,
        title: 'Overview of Indian Bank Statement Support',
        content:
          'Locfin includes a modular bank adapter registry that automatically inspects file headers, byte signatures, and table column layouts to detect the bank issuer and statement type with high confidence. No cloud parser or third-party scraper is ever contacted.',
        calloutType: 'security',
        proTip:
          'All PDF password decryption happens in volatile memory using pure Go. Your passwords and PDF contents are never written to disk or sent across a network.',
      },
      {
        number: 2,
        title: 'HDFC Bank (Savings, Current & Credit Cards)',
        content:
          'HDFC Bank statements are supported in PDF, Excel (.xls/.xlsx), and CSV formats across both net banking downloads and email statements.',
        sampleData: {
          label: 'HDFC Bank Formats & Passwords',
          rows: [
            { key: 'Savings Account (PDF)', value: 'Password is your 8-to-9 digit NetBanking Customer ID.' },
            { key: 'Savings Account (Excel / CSV)', value: 'Exported directly from HDFC NetBanking > Enquire > Download Statement.' },
            { key: 'Credit Card (PDF)', value: 'First 4 letters of your name (in lowercase) followed by DOB in DDMM format (e.g., rahul1508).' },
            { key: 'Credit Card (CSV)', value: 'Exported from HDFC Cards NetBanking portal without password.' },
          ],
        },
      },
      {
        number: 3,
        title: 'ICICI Bank (Credit Cards & Savings)',
        content:
          'ICICI Bank statements in PDF and CSV format are sniffed automatically, with native support for popular co-branded cards like Amazon Pay ICICI, Coral, Sapphiro, and Rubyx.',
        sampleData: {
          label: 'ICICI Bank Formats & Passwords',
          rows: [
            { key: 'Credit Card (PDF)', value: 'First 4 characters of name in lowercase + Date & Month of Birth in DDMM (e.g. amit0407).' },
            { key: 'Amazon Pay ICICI Card', value: 'Supported natively including cashback earned metrics and statement billing dates.' },
            { key: 'Account CSV', value: 'Direct CSV download from ICICI Internet Banking > Detailed Statement.' },
          ],
        },
      },
      {
        number: 4,
        title: 'Axis Bank (Credit Cards & Savings)',
        content:
          'Axis Bank statements (including Axis Flipkart, Ace, Magnus, Atlas, and Neo) are recognized via transaction line signatures and summary blocks.',
        sampleData: {
          label: 'Axis Bank Formats & Passwords',
          rows: [
            { key: 'Credit Card (PDF)', value: 'First 4 letters of name in ALL CAPS/lowercase + last 4 digits of credit card number.' },
            { key: 'Savings Account (CSV/PDF)', value: 'Axis NetBanking e-statement export.' },
          ],
        },
      },
      {
        number: 5,
        title: 'State Bank of India (SBI) & Generic CSV Extractor',
        content:
          'Locfin includes a universal CSV sniffer that automatically identifies column delimiters (comma, semicolon, tab, pipe), removes UTF-8 and UTF-16 Byte Order Marks (BOM), and extracts date, narration, reference number, withdrawal, and deposit fields from SBI and any standard bank format.',
        proTip:
          'If your bank is not yet in the pre-configured registry, simply export your statement as a CSV. The generic extractor can parse it automatically.',
      },
    ],
    footerNotes:
      'Want support for Kotak Mahindra, IDFC First, IndusInd, or Amex India? Additional parsers can be plugged directly into the modular parser registry.',
  },
  {
    id: 'importing',
    title: 'How to Import Statements (Step-by-Step)',
    shortTitle: 'Statement Ingestion',
    category: 'Getting Started',
    readTime: '4 min read',
    icon: UploadCloud,
    iconColor: '#10B981',
    summary:
      'A complete step-by-step walkthrough to downloading, decrypting, previewing, and importing bank and card statements into your local ledger.',
    ctaText: 'Open Statement Importer',
    ctaUrl: '/import',
    steps: [
      {
        number: 1,
        title: 'Download Clean Statements from Your Bank Portal',
        content:
          'Log in to your bank’s official NetBanking portal or mobile app and download your statements in PDF, Excel (.xls/.xlsx), or CSV. For the best accuracy, choose digital statements rather than scanned image copies.',
        calloutType: 'tip',
        proTip:
          'You can download overlapping monthly statement cycles without worry. Locfin checks every single transaction hash before saving to prevent duplicate entries.',
      },
      {
        number: 2,
        title: 'Drag and Drop into the Ingestion Dropzone',
        content:
          'Navigate to the Import Statements page (/import). Drag and drop one or multiple statement files directly onto the upload zone. You can also click the dropzone to browse your local files.',
      },
      {
        number: 3,
        title: 'Unlock Protected PDF Statements in Memory',
        content:
          'If a PDF statement is password-protected, Locfin will prompt you with an inline password field. Enter the statement password (such as your NetBanking customer ID or name + DOB recipe). The file is decrypted purely in memory.',
        calloutType: 'security',
        proTip:
          'Your password is never saved to the SQLite database or written anywhere. Once the file is parsed into structured records, the password is discarded.',
      },
      {
        number: 4,
        title: 'Inspect the Interactive Pre-Commit Audit Table',
        content:
          'Before any transactions are committed to your database, Locfin opens an interactive preview table showing: detected bank name, account type, statement date range, opening/closing balance, total debits, total credits, and a live breakdown of new vs already-imported duplicate transactions.',
      },
      {
        number: 5,
        title: 'Commit Transactions to Local SQLite Database',
        content:
          'Review the preview summary and click "Commit to Database". All new transactions are immediately indexed, categorized using your prioritization rules, and linked to payment accounts.',
      },
    ],
    footerNotes:
      'Test without real files: Click "Load Sample Statement" on the Import page to try out sample HDFC, ICICI, and Axis statements pre-loaded with sample Indian transactions.',
  },
  {
    id: 'transactions',
    title: 'Transactions Ledger & Indian UPI Cleaner',
    shortTitle: 'Transactions Ledger',
    category: 'Daily Tracking',
    readTime: '4 min read',
    icon: ReceiptText,
    iconColor: '#6366F1',
    summary:
      'High-performance ledger with specialized Indian banking narration cleaner, UPI VPA extraction, time window filters, and 1-click rule creation.',
    ctaText: 'Open Ledger',
    ctaUrl: '/transactions',
    steps: [
      {
        number: 1,
        title: 'How the Indian Narration Cleaner Works',
        content:
          'Indian bank statement lines are notoriously cryptic (e.g., "UPI/DR/423589214781/SWIGGY BANGA/PYTM/UPI/"). Locfin runs an offline regex engine that extracts the clean payee ("Swiggy"), strips bank routing prefixes, isolates the 12-digit UTR reference number, and preserves the UPI VPA handle.',
      },
      {
        number: 2,
        title: 'Quick Time Window Preset Filters',
        content:
          'Switch instantly between time horizons using the top preset pills: All Time, Today, Yesterday, This Week, This Month, This Year, or Custom Date Range with HTML5 date pickers.',
      },
      {
        number: 3,
        title: 'Transaction Details Inspector Modal',
        content:
          'Click any transaction row to open the inspector dialog. View the raw unedited bank narration, cleaned payee, payment mode (UPI, POS, IMPS, NEFT, CC), transaction date and value date, card last 4 digits, and associated bank account.',
      },
      {
        number: 4,
        title: '1-Click "Create Auto-Rule from Payee"',
        content:
          'Need to categorize a recurring merchant automatically? Tap "Create Auto-Rule from Payee" inside the transaction modal. It pre-populates a prioritized match rule with the merchant pattern, ready to save with one click.',
      },
    ],
  },
  {
    id: 'rules-and-data',
    title: 'Auto-Rules, Database Backups & 100% Offline Privacy',
    shortTitle: 'Rules & Database',
    category: 'System & Storage',
    readTime: '4 min read',
    icon: Settings,
    iconColor: '#64748B',
    summary:
      'Manage custom categorization rules, download standalone SQLite snapshots with WAL checkpoint, export CSV/JSON dumps, and maintain 100% offline privacy.',
    ctaText: 'Open Settings',
    ctaUrl: '/settings',
    steps: [
      {
        number: 1,
        title: 'Custom Categories & Categorization Rules',
        content:
          'Define your own spending taxonomy with custom category names and theme colors. Create prioritized match rules using contains or regex patterns against cleaned payee or raw narration.',
        proTip:
          'Rules have priority weights (1 to 100). Higher priority rules match first, allowing specific merchants to override broader general categories.',
      },
      {
        number: 2,
        title: '1-Click Re-Application to Historical Records',
        content:
          'When you create or update a categorization rule, tap "Re-Apply Rules to Transactions". Locfin immediately re-evaluates all historical ledger records in your database while strictly preserving any manual category edits you have made.',
      },
      {
        number: 3,
        title: '1-Click Standalone SQLite Backup Download',
        content:
          'In Settings > Data & Storage, click "Download SQLite DB (.db)". Locfin executes PRAGMA wal_checkpoint to flush memory buffers and downloads a standalone SQLite database snapshot directly to your device.',
        calloutType: 'security',
      },
      {
        number: 4,
        title: 'Clean CSV and Full JSON Data Exports',
        content:
          'Need to run calculations in Excel or store structured archives? Download a clean CSV ledger export or a full JSON database dump with all accounts, bills, statements, and rules.',
      },
    ],
    footerNotes:
      'Zero Cloud Guarantee: Locfin will never send telemetry, ping an external API, or connect to remote servers. All your financial data lives exclusively on your local disk.',
  },
]
