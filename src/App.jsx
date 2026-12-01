import { useEffect } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Clock3, Grid2X2, House, Maximize2 } from 'lucide-react'
import Header from './components/Header'
import PwaStatus from './components/PwaStatus'
import StudioHome from './components/StudioHome'
import ToolLayout from './components/ToolLayout'
import ResizePage from './pages/ResizePage'
import CompressPage from './pages/CompressPage'
import CropPage from './pages/CropPage'
import RotatePage from './pages/RotatePage'
import ConvertPage from './pages/ConvertPage'
import BatchPage from './pages/BatchPage'
import PassportPhotoPage from './pages/PassportPhotoPage'
import DocumentToolsPage from './pages/DocumentToolsPage'
import ImageToPdfPage from './pages/ImageToPdfPage'
import WatermarkPage from './pages/WatermarkPage'
import PhotoEditorPage from './pages/PhotoEditorPage'
import BackgroundRemoverPage from './pages/BackgroundRemoverPage'
import MetadataPage from './pages/MetadataPage'
import CollagePage from './pages/CollagePage'
import HistoryPage from './pages/HistoryPage'
import { tools } from './utils/tools'
import { useTheme } from './hooks/useTheme'
import { recordToolVisit } from './utils/localHistory'

const toolPages = {
  '/resize': ResizePage,
  '/compress': CompressPage,
  '/crop': CropPage,
  '/rotate': RotatePage,
  '/convert': ConvertPage,
  '/batch': BatchPage,
  '/passport-photo': PassportPhotoPage,
  '/document-tools': DocumentToolsPage,
  '/image-to-pdf': ImageToPdfPage,
  '/watermark': WatermarkPage,
  '/photo-editor': PhotoEditorPage,
  '/background-remover': BackgroundRemoverPage,
  '/metadata': MetadataPage,
  '/collage': CollagePage,
}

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
    <ScrollToLocation />
    <TrackToolVisits />
    <a href="#main-content" className="skip-link">Skip to content</a>
    <Header theme={theme} onThemeChange={changeTheme} />
    <PwaStatus />
    <main id="main-content" tabIndex={-1}>
      <Routes>
        <Route path="/" element={<div className="mx-auto max-w-6xl px-5 sm:px-8"><StudioHome /></div>} />
        <Route path="/history" element={<HistoryPage />} />
        {tools.map(tool => {
          const Page = toolPages[tool.path]
          return <Route key={tool.path} path={tool.path} element={<ToolLayout tool={tool}>{Page ? <Page /> : null}</ToolLayout>} />
        })}
        <Route path="*" element={<div className="mx-auto max-w-6xl px-5 py-24 sm:px-8"><h1 className="studio-heading">Page not found</h1><Link to="/" className="mt-5 inline-block text-indigo-600">Back to home</Link></div>} />
      </Routes>
    </main>
    <footer className="border-t border-slate-200 dark:border-slate-800"><div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-8"><Link to="/" className="font-semibold text-slate-800 dark:text-slate-200">PixelFit Studio</Link><nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Footer navigation"><Link to="/#tools">Tools</Link><Link to="/history">History</Link><Link to="/#privacy">Privacy</Link><Link to="/#how-it-works">How it works</Link><Link to="/#faq">FAQ</Link></nav><span>Made for images that fit.</span></div></footer>
    <nav aria-label="Mobile quick navigation" className="mobile-bottom-nav md:hidden">{[["/", House, "Home"], ["/#tools", Grid2X2, "Tools"], ["/resize", Maximize2, "Resize"], ["/history", Clock3, "History"]].map(([path, Icon, label]) => <NavLink key={label} to={path} className={({ isActive }) => `mobile-bottom-link ${isActive && path !== '/#tools' ? 'mobile-bottom-link-active' : ''}`}><Icon size={20} aria-hidden="true" /><span>{label}</span></NavLink>)}</nav>
  </div>
}

export default function App() {
  return <BrowserRouter><StudioApp /></BrowserRouter>
}
