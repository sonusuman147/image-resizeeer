export default function Header({ dark, onToggleDark }) {
  return (
    <header className="relative z-10 flex items-center justify-between px-6 md:px-10 py-6">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-cobalt-500 flex items-center justify-center shadow-glass">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path
              d="M1 4h2M1 8h1M1 12h2M13 4h2M14 8h1M13 12h2M4 1v2M8 1v1M12 1v2M4 13v2M8 14v1M12 13v2"
              stroke="white"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <rect x="4.5" y="4.5" width="7" height="7" rx="1" stroke="white" strokeWidth="1.4" />
          </svg>
        </div>
        <span className="font-display font-semibold text-lg tracking-tight">PixelFit</span>
      </div>

      <button
        onClick={onToggleDark}
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="glass rounded-full px-3.5 py-2 text-sm font-medium flex items-center gap-2 hover:shadow-glass-lg transition-shadow"
      >
        {dark ? (
          <>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </svg>
            Light
          </>
        ) : (
          <>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12.8A9 9 0 1111.2 3 7.2 7.2 0 0021 12.8z" />
            </svg>
            Dark
          </>
        )}
      </button>
    </header>
  )
}
