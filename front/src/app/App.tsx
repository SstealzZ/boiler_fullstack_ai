import { Languages, Menu, Moon, Sun, X } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { useDismiss } from '@/hooks/use-dismiss'
import { useLanguage } from '@/hooks/useLanguage'
import { useTheme } from '@/hooks/useTheme'
import { useAuthStore } from '@/lib/auth-store'
import { cn } from '@/lib/utils'

/** Grid column shared by the header, main, and footer. */
const CONTENT_WIDTH = 'mx-auto w-full max-w-5xl'

/** Primary navigation entries, shared by the desktop bar and the mobile menu. */
const NAV_LINKS = [
  { to: '/', labelKey: 'nav.home' },
  { to: '/items', labelKey: 'nav.items' },
] as const

/** Account-aware navigation entries appended after the public links. */
function accountLinks(isAuthenticated: boolean) {
  return isAuthenticated
    ? [{ to: '/dashboard', labelKey: 'common.dashboard' }] as const
    : ([
        { to: '/login', labelKey: 'common.signIn' },
        { to: '/register', labelKey: 'common.signUp' },
      ] as const)
}

/**
 * Application shell: skip-link, sticky header, routed main, and footer.
 *
 * Holds no business data; child routes render into the `<Outlet />`.
 */
export function App() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only rounded-sm text-background focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-foreground focus:px-4 focus:py-2 focus:shadow-card"
      >
        {t('common.skipToContent')}
      </a>
      <SiteHeader />
      <main id="main-content" className={cn(CONTENT_WIDTH, 'flex-1 px-6 py-16')}>
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}

/** Sticky site header: brand mark, desktop nav, theme + language toggles, and mobile menu. */
function SiteHeader() {
  const status = useAuthStore((state) => state.status)
  const isAuthenticated = status === 'authenticated'
  const { t } = useTranslation()

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className={cn(CONTENT_WIDTH, 'flex items-center justify-between px-6 py-4')}>
        <NavLink
          to="/"
          className="flex items-center gap-2 font-heading text-base font-semibold tracking-tight text-foreground"
        >
          <span aria-hidden className="size-3 rounded-xs bg-accent" />
          {t('common.appName')}
        </NavLink>
        <div className="flex items-center gap-1">
          <nav aria-label={t('common.mainNav')} className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} className={navLinkClass}>
                {t(link.labelKey)}
              </NavLink>
            ))}
            {accountLinks(isAuthenticated).map((link) => (
              <NavLink key={link.to} to={link.to} className={navLinkClass}>
                {t(link.labelKey)}
              </NavLink>
            ))}
            {isAuthenticated && <LogoutButton className="ml-1" />}
          </nav>
          <ThemeToggle />
          <LanguageToggle />
          <MobileNav isAuthenticated={isAuthenticated} />
        </div>
      </div>
    </header>
  )
}

/** Theme toggle button: switches the `.dark` class and persists the choice. */
function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const { t } = useTranslation()
  const target = theme === 'dark' ? 'common.themeLight' : 'common.themeDark'
  const toggleLabel = t('common.switchTheme', { target: t(target) })

  return (
    <Button variant="outline" size="icon" aria-label={toggleLabel} onClick={toggle}>
      {theme === 'dark' ? <Sun /> : <Moon />}
    </Button>
  )
}

/** Language toggle button: cycles the UI language between supported locales. */
function LanguageToggle() {
  const { toggle } = useLanguage()
  const { t } = useTranslation()
  return (
    <Button variant="outline" size="icon" aria-label={t('common.switchLanguage')} onClick={toggle}>
      <Languages />
    </Button>
  )
}

/** Sign-out control rendered in the header for authenticated users. */
function LogoutButton({ className }: { className?: string }) {
  const logout = useAuthStore((state) => state.logout)
  const { t } = useTranslation()
  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      onClick={() => {
        void logout()
      }}
    >
      {t('common.signOut')}
    </Button>
  )
}

/** Disclosure panel: nav links and a sign-out action, shown when the menu opens. */
function MobileNavPanel({
  isAuthenticated,
  onClose,
}: {
  isAuthenticated: boolean
  onClose: () => void
}) {
  const logout = useAuthStore((state) => state.logout)
  const { t } = useTranslation()

  return (
    <nav id="mobile-nav" className="absolute inset-x-0 top-full z-50 border-b border-border bg-background md:hidden">
      <div className={cn(CONTENT_WIDTH, 'flex flex-col gap-1 px-6 py-4')}>
        {NAV_LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} className={mobileLinkClass} onClick={onClose}>
            {t(link.labelKey)}
          </NavLink>
        ))}
        {accountLinks(isAuthenticated).map((link) => (
          <NavLink key={link.to} to={link.to} className={mobileLinkClass} onClick={onClose}>
            {t(link.labelKey)}
          </NavLink>
        ))}
        {isAuthenticated && (
          <Button
            variant="ghost"
            className="mt-1 justify-start"
            onClick={() => {
              onClose()
              void logout()
            }}
          >
            {t('common.signOut')}
          </Button>
        )}
      </div>
    </nav>
  )
}

/** Mobile navigation: a hamburger disclosure for viewports below the `md` breakpoint. */
function MobileNav({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLSpanElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const { t } = useTranslation()

  useDismiss(open, close, containerRef)

  return (
    <span ref={containerRef} className="contents">
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        aria-label={open ? t('common.closeMenu') : t('common.openMenu')}
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? <X /> : <Menu />}
      </Button>
      {open && <MobileNavPanel isAuthenticated={isAuthenticated} onClose={close} />}
    </span>
  )
}

/** Site footer: muted credit line, aligned to the content grid. */
function SiteFooter() {
  const { t } = useTranslation()
  return (
    <footer className="border-t border-border">
      <div className={cn(CONTENT_WIDTH, 'flex items-center justify-between px-6 py-8 text-sm text-muted')}>
        <span>{t('common.appName')}</span>
        <span>{t('common.brandTagline')}</span>
      </div>
    </footer>
  )
}

/** Resolve the className for a desktop nav link from its active state. */
function navLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
    isActive ? 'text-accent' : 'text-muted hover:bg-surface hover:text-foreground',
  )
}

/** Resolve the className for a mobile nav link from its active state. */
function mobileLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'rounded-md px-3 py-2.5 text-base font-medium transition-colors',
    isActive ? 'bg-surface text-accent' : 'text-foreground hover:bg-surface hover:text-accent',
  )
}
