import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { GitPullRequest, Search, Grid3x3 } from 'lucide-react'
import clsx from 'clsx'

function VistaLogo() {
  return (
    <svg width="18" height="16" viewBox="0 0 18 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Left side */}
      <line x1="9" y1="0" x2="0" y2="16" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
      {/* Right side */}
      <line x1="9" y1="0" x2="18" y2="16" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
      {/* Bottom */}
      <line x1="0" y1="16" x2="18" y2="16" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

const navItems = [
  { to: '/browse', icon: Grid3x3, label: 'Browse' },
  { to: '/pr', icon: GitPullRequest, label: 'PR Review', beta: true },
  { to: '/search', icon: Search, label: 'Search' },
]

export default function Layout({ children }) {
  const location = useLocation()

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top nav */}
      <header className="border-b border-stone-200 bg-white/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2 text-stone-800 font-medium">
            <VistaLogo />
            <span className="tracking-tight">Vista</span>
          </Link>

          <nav className="flex items-center gap-1 ml-2">
            {navItems.map(({ to, icon: Icon, label, beta }) => (
              <Link
                key={to}
                to={to}
                className={clsx(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors',
                  location.pathname.startsWith(to)
                    ? 'bg-stone-100 text-stone-800 font-medium'
                    : 'text-stone-500 hover:text-stone-700 hover:bg-stone-50'
                )}
              >
                <Icon size={14} />
                {label}
                {beta && (
                  <span className="text-[10px] font-medium px-1 py-0.5 rounded bg-amber-100 text-amber-600 leading-none">
                    beta
                  </span>
                )}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8">
        {children}
      </main>
    </div>
  )
}
