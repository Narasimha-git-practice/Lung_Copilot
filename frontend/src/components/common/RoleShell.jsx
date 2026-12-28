import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Bell, Menu, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { notificationsApi } from '../../services/api'
import { PageHeaderProvider, usePageHeaderState } from './PageHeaderContext'

function RoleShellInner({
  sidebarContent,
  defaultTitle,
  notificationsPath,
  children,
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const header = usePageHeaderState()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const menuBtnRef = useRef(null)
  const drawerRef = useRef(null)
  const scrollContainerRef = useRef(null)

  // Close mobile drawer automatically on route change
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname, location.search])

  // Fetch unread notification count and subscribe to updates
  useEffect(() => {
    let active = true
    const loadUnread = () => {
      if (!user) return
      notificationsApi
        .list({ unreadOnly: true, limit: 1 })
        .then((res) => {
          if (active) {
            setUnreadCount(res.data?.unreadCount || 0)
          }
        })
        .catch(() => {
          // Keep current count silently if offline
        })
    }

    loadUnread()
    const onUpdated = () => loadUnread()
    window.addEventListener('notifications:updated', onUpdated)
    const interval = setInterval(loadUnread, 30000)

    return () => {
      active = false
      window.removeEventListener('notifications:updated', onUpdated)
      clearInterval(interval)
    }
  }, [user, location.pathname])

  // Accessible mobile drawer Escape handling + focus management
  useEffect(() => {
    if (!mobileOpen) return undefined
    const timer = setTimeout(() => {
      const closeBtn = drawerRef.current?.querySelector('button, a')
      closeBtn?.focus()
    }, 10)

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false)
        menuBtnRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [mobileOpen])

  const effectiveTitle = header.title || defaultTitle || 'Lung Co-Pilot'

  return (
    <div className="flex h-screen bg-[#FAFAF5] text-[#29382E] overflow-hidden">
      {/* Desktop Persistent Sidebar (lg+) */}
      <aside
        className="hidden lg:flex w-64 flex-shrink-0 flex-col bg-white border-r border-[#DCE5D8]"
        aria-label="Primary navigation"
      >
        {sidebarContent({ onNavigate: undefined })}
      </aside>

      {/* Mobile Navigation Drawer (< lg) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => {
              setMobileOpen(false)
              menuBtnRef.current?.focus()
            }}
          />
          <aside
            ref={drawerRef}
            className="relative z-10 w-72 max-w-[85vw] h-full bg-white border-r border-[#DCE5D8] flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-end p-2 border-b border-[#E8EDE5]">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false)
                  menuBtnRef.current?.focus()
                }}
                aria-label="Close navigation menu"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#5E6B60] hover:text-[#29382E] hover:bg-[#F3F5EF] focus:outline-none focus:ring-2 focus:ring-[#4D7C5B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {sidebarContent({ onNavigate: () => setMobileOpen(false) })}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area: Single Header + Single Scroll Region */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-white border-b border-[#E8EDE5] flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-1 rounded-xl flex items-center justify-center bg-[#F3F5EF] hover:bg-[#E8F0E5] text-[#29382E] focus:outline-none focus:ring-2 focus:ring-[#4D7C5B]"
            >
              <Menu className="w-5 h-5" />
            </button>

            {header.backTo && (
              <button
                type="button"
                onClick={() =>
                  typeof header.backTo === 'function' ? header.backTo() : navigate(header.backTo)
                }
                aria-label="Go back"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-[#F3F5EF] hover:bg-[#E8F0E5] text-[#29382E] focus:outline-none focus:ring-2 focus:ring-[#4D7C5B]"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#29382E] truncate leading-tight">
                {effectiveTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {header.actions}
            {notificationsPath && (
              <button
                type="button"
                onClick={() => navigate(notificationsPath)}
                aria-label={
                  unreadCount > 0
                    ? `Notifications (${unreadCount} unread)`
                    : 'Notifications'
                }
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 relative bg-[#F3F5EF] hover:bg-[#E8F0E5] text-[#4D7C5B] border border-[#DCE5D8] transition-colors focus:outline-none focus:ring-2 focus:ring-[#4D7C5B]"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#B54747] text-white text-[11px] font-bold">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </header>

        <main
          id="main-scroll-region"
          ref={scrollContainerRef}
          className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden"
        >
          {children || <Outlet />}
        </main>
      </div>
    </div>
  )
}

export default function RoleShell(props) {
  return (
    <PageHeaderProvider>
      <RoleShellInner {...props} />
    </PageHeaderProvider>
  )
}
