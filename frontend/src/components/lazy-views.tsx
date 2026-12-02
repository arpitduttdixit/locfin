import { lazy } from 'react'

export const TransactionTable = lazy(() =>
  import('@/components/transactions/TransactionTable').then((module) => ({
    default: module.TransactionTable,
  }))
)
export const StatementImportView = lazy(() =>
  import('@/components/import/StatementImportView').then((module) => ({
    default: module.StatementImportView,
  }))
)
export const CalendarView = lazy(() =>
  import('@/components/calendar/CalendarView').then((module) => ({ default: module.CalendarView }))
)
export const SettingsView = lazy(() =>
  import('@/components/settings/SettingsView').then((module) => ({ default: module.SettingsView }))
)
export const GuideView = lazy(() =>
  import('@/components/guide/GuideView').then((module) => ({ default: module.GuideView }))
)
export const WhatsNewView = lazy(() =>
  import('@/components/whatsnew/WhatsNewView').then((module) => ({ default: module.WhatsNewView }))
)
export const DataHealthView = lazy(() =>
  import('@/components/data-health/DataHealthView').then((module) => ({
    default: module.DataHealthView,
  }))
)
