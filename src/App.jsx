import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Clock3, Grid2X2, House, Maximize2 } from 'lucide-react'
import Header from './components/Header'
import PwaStatus from './components/PwaStatus'
import SeoHead from './components/SeoHead'
import StudioHome from './components/StudioHome'
import ToolLayout from './components/ToolLayout'
import { infoPages } from './utils/infoPages'
import { tools } from './utils/tools'
import { useTheme } from './hooks/useTheme'
import { recordToolVisit } from './utils/localHistory'

const toolPages = {
  '/resize': lazy(() => import('./pages/ResizePage')),
  '/compress': lazy(() => import('./pages/CompressPage')),
  '/crop': lazy(() => import('./pages/CropPage')),
  '/rotate': lazy(() => import('./pages/RotatePage')),
  '/convert': lazy(() => import('./pages/ConvertPage')),
  '/batch': lazy(() => import('./pages/BatchPage')),
  '/passport-photo': lazy(() => import('./pages/PassportPhotoPage')),
  '/document-tools': lazy(() => import('./pages/DocumentToolsPage')),
  '/ocr': lazy(() => import('./pages/OcrPage')),
  '/image-to-pdf': lazy(() => import('./pages/ImageToPdfPage')),
  '/pdf-tools': lazy(() => import('./pages/PdfToolsPage')),
  '/watermark': lazy(() => import('./pages/WatermarkPage')),
  '/photo-editor': lazy(() => import('./pages/PhotoEditorPage')),
  '/screenshot-editor': lazy(() => import('./pages/ScreenshotEditorPage')),
  '/background-remover': lazy(() => import('./pages/BackgroundRemoverPage')),
  '/metadata': lazy(() => import('./pages/MetadataPage')),
  '/collage': lazy(() => import('./pages/CollagePage')),
}

const HistoryPage = lazy(() => import('./pages/HistoryPage'))
const InformationPage = lazy(() => import('./pages/InformationPage'))

function ScrollToLocation() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView())
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

function TrackToolVisits() {
  const { pathname } = useLocation()
  useEffect(() => { if (tools.some(tool => tool.path === pathname && tool.available)) recordToolVisit(pathname) }, [pathname])
  return null
}

function StudioApp() {
  const { theme, changeTheme } = useTheme()
  return <div id="top" className="min-h-screen bg-[#fafbfe] pb-16 text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:pb-0">
    <SeoHead />
    <ScrollToLocation />
    <TrackToolVisits />
    <a href="#main-content" className="skip-link">Skip to content</a>
    <Header theme={theme} onThemeChange={changeTheme} />
    <PwaStatus />
    <main id="main-content" tabIndex={-1}>
      <Suspense fallback={<div role="status" className="mx-auto max-w-6xl px-5 py-20 text-sm text-slate-600 dark:text-slate-300">Loading workspace…</div>}>
      <Routes>
        <Route path="/" element={<div className="mx-auto max-w-6xl px-5 sm:px-8"><StudioHome /></div>} />
        <Route path="/history" element={<HistoryPage />} />
        {Object.keys(infoPages).map(path => <Route key={path} path={path} element={<InformationPage path={path} />} />)}
        {tools.map(tool => {
          const Page = toolPages[tool.path]
          return <Route key={tool.path} path={tool.path} element={<ToolLayout tool={tool}>{Page ? <Page /> : null}</ToolLayout>} />
        })}
        <Route path="*" element={<div className="mx-auto max-w-6xl px-5 py-24 sm:px-8"><h1 className="studio-heading">Page not found</h1><Link to="/" className="mt-5 inline-block text-indigo-600">Back to home</Link></div>} />
      </Routes>
      </Suspense>
    </main>
    <footer className="border-t border-slate-200 dark:border-slate-800"><div className="mx-auto grid max-w-6xl gap-6 px-5 py-9 text-sm text-slate-500 dark:text-slate-400 sm:px-8 md:grid-cols-[1fr_2fr]"><div><Link to="/" className="font-semibold text-slate-800 dark:text-slate-200">PixelFit Studio</Link><p className="mt-2">Private image tools in your browser.</p></div><nav className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3" aria-label="Footer navigation"><Link to="/#tools">Tools</Link><Link to="/history">History</Link><Link to="/about">About Us</Link><Link to="/contact">Contact</Link><Link to="/privacy">Privacy Policy</Link><Link to="/terms">Terms of Use</Link><Link to="/faq">FAQ</Link><Link to="/help">Help &amp; Support</Link></nav></div></footer>
    <nav aria-label="Mobile quick navigation" className="mobile-bottom-nav md:hidden">{[["/", House, "Home"], ["/#tools", Grid2X2, "Tools"], ["/resize", Maximize2, "Resize"], ["/history", Clock3, "History"]].map(([path, Icon, label]) => <NavLink key={label} to={path} className={({ isActive }) => `mobile-bottom-link ${isActive && path !== '/#tools' ? 'mobile-bottom-link-active' : ''}`}><Icon size={20} aria-hidden="true" /><span>{label}</span></NavLink>)}</nav>
  </div>
}

export default function App() {
  return <BrowserRouter><StudioApp /></BrowserRouter>
}
