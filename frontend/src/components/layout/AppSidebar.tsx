import { cn } from '@/lib/utils'
import React from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  LayoutDashboard,
  ReceiptText,
  Calendar,
  UploadCloud,
  Settings,
  ShieldCheck,
  Sparkles,
  Database,
  BookOpen,
} from 'lucide-react'
import { ModeToggle } from '@/components/mode-toggle'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'

interface NavItem {
  title: string
  url: string
  icon: React.ComponentType<{ className?: string }>
}

const mainNavItems: NavItem[] = [
  {
    title: 'Overview',
    url: '/',
    icon: LayoutDashboard,
  },
  {
    title: 'Transactions',
    url: '/transactions',
    icon: ReceiptText,
  },
  {
    title: 'Calendar',
    url: '/calendar',
    icon: Calendar,
  },
]

const systemNavItems: NavItem[] = [
  { title: 'Data Health', url: '/data-health', icon: ShieldCheck },
  {
    title: 'Import Statements',
    url: '/import',
    icon: UploadCloud,
  },
  {
    title: 'Settings & Rules',
    url: '/settings',
    icon: Settings,
  },
]

const helpNavItems: NavItem[] = [
  {
    title: 'User Guide',
    url: '/guide',
    icon: BookOpen,
  },
  {
    title: "What's New",
    url: '/whats-new',
    icon: Sparkles,
  },
]

export const AppSidebar: React.FC = () => {
  const routerState = useRouterState()
  const currentPath = routerState.location.pathname

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-sidebar-border bg-sidebar text-sidebar-foreground"
    >
      {/* Sidebar Header: Brand - aligned with the workspace header */}
      <SidebarHeader className="h-16 border-b border-sidebar-border px-3.5 flex justify-center group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:justify-center">
        <Link
          to="/"
          aria-label="Locfin overview"
          className="flex items-center gap-3 rounded-lg p-1 transition-colors hover:bg-sidebar-accent group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:justify-center"
        >
          <img
            src="/favicon.svg"
            alt=""
            className="size-8 shrink-0 rounded-[10px] shadow-sm select-none"
          />
          <span className="truncate text-xl font-bold tracking-[-0.055em] text-sidebar-foreground group-data-[collapsible=icon]:hidden">
            Locfin
          </span>
        </Link>
      </SidebarHeader>

      {/* Sidebar Navigation Groups */}
      <SidebarContent className="px-2.5 py-5 flex flex-col gap-5">
        {/* Main Ledger */}
        <SidebarGroup className="p-0">
          <SidebarGroupLabel className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground group-data-[collapsible=icon]:hidden">
            Main Ledger
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.map((item) => {
                const Icon = item.icon
                const isActive = currentPath === item.url
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      render={<Link to={item.url} />}
                      isActive={isActive}
                      tooltip={item.title}
                      className={cn(
                        'h-9 gap-3 rounded-lg px-2.5 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold ring-1 ring-inset ring-primary/12'
                          : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                      )}
                    >
                      <Icon
                        className={cn(
                          'size-4 shrink-0',
                          isActive ? 'text-primary' : 'text-muted-foreground'
                        )}
                      />
                      <span className="truncate">{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Data & Settings */}
        <SidebarGroup className="p-0">
          <SidebarGroupLabel className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground group-data-[collapsible=icon]:hidden">
            Data &amp; Tools
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {systemNavItems.map((item) => {
                const Icon = item.icon
                const isActive = currentPath === item.url
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      render={<Link to={item.url} />}
                      isActive={isActive}
                      tooltip={item.title}
                      className={cn(
                        'h-9 gap-3 rounded-lg px-2.5 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold ring-1 ring-inset ring-primary/12'
                          : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                      )}
                    >
                      <Icon
                        className={cn(
                          'size-4 shrink-0',
                          isActive ? 'text-primary' : 'text-muted-foreground'
                        )}
                      />
                      <span className="truncate">{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Help & Resources */}
        <SidebarGroup className="p-0">
          <SidebarGroupLabel className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground group-data-[collapsible=icon]:hidden">
            Help
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {helpNavItems.map((item) => {
                const Icon = item.icon
                const isActive = currentPath === item.url
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      render={<Link to={item.url} />}
                      isActive={isActive}
                      tooltip={item.title}
                      className={cn(
                        'h-9 gap-3 rounded-lg px-2.5 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold ring-1 ring-inset ring-primary/12'
                          : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                      )}
                    >
                      <Icon
                        className={cn(
                          'size-4 shrink-0',
                          isActive ? 'text-primary' : 'text-muted-foreground'
                        )}
                      />
                      <span className="truncate">{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Sidebar Footer: System Status & Dark Mode Toggle */}
      <SidebarFooter className="border-t border-sidebar-border p-3 group-data-[collapsible=icon]:p-2 group-data-[collapsible=icon]:justify-center">
        <div className="flex items-center justify-between gap-2 group-data-[collapsible=icon]:justify-center">
          <div className="flex items-center gap-2 overflow-hidden group-data-[collapsible=icon]:hidden">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-success/10 text-success">
              <Database className="size-3.5" />
            </div>
            <span className="truncate text-xs font-medium text-muted-foreground">Stored on this device</span>
          </div>
          <ModeToggle />
        </div>
      </SidebarFooter>

      {/* Drag & Hover Rail for Collapsing */}
      <SidebarRail />
    </Sidebar>
  )
}
