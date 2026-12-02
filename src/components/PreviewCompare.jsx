import { useRef, useState, useEffect } from 'react'

export default function PreviewCompare({ originalUrl, resizedUrl, originalDims, resizedDims }) {
  const [pos, setPos] = useState(50)
  const containerRef = useRef(null)
  const dragging = useRef(false)
  const [containerWidth, setContainerWidth] = useState(0)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setContainerWidth(entry.contentRect.width))
    if (containerRef.current) observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [])

  const setFromClientX = (clientX) => {
    const rect = containerRef.current.getBoundingClientRect()
    const pct = ((clientX - rect.left) / rect.width) * 100
    setPos(Math.min(100, Math.max(0, pct)))
  }

  return (
    <div className="glass rounded-3xl p-5 md:p-6">
      <div className="flex items-center justify-between mb-4 text-sm">
        <span className="font-mono text-slate-600 dark:text-slate-300">
          {originalDims.width}&times;{originalDims.height}
        </span>
        <span className="text-xs uppercase tracking-wider font-medium text-indigo-500">Before / After</span>
        <span className="font-mono text-indigo-500 font-medium">
          {resizedDims.width}&times;{resizedDims.height}
        </span>
      </div>

      <div
        ref={containerRef}
        className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden select-none bg-[repeating-conic-gradient(#00000008_0%_25%,transparent_0%_50%)] bg-[length:20px_20px] cursor-ew-resize"
        onMouseDown={(e) => {
          dragging.current = true
          setFromClientX(e.clientX)
        }}
        onMouseMove={(e) => dragging.current && setFromClientX(e.clientX)}
        onMouseUp={() => (dragging.current = false)}
        onMouseLeave={() => (dragging.current = false)}
        onTouchStart={(e) => setFromClientX(e.touches[0].clientX)}
        onTouchMove={(e) => setFromClientX(e.touches[0].clientX)}
      >
        <img
          src={originalUrl}
          alt="Original"
          className="absolute inset-0 w-full h-full object-contain"
          draggable={false}
        />
        <div className="absolute inset-0 overflow-hidden" style={{ width: `${pos}%` }}>
          <img
            src={resizedUrl}
            alt="Resized"
            className="absolute inset-0 h-full object-contain"
            style={{ width: containerWidth || '100%' }}
            draggable={false}
          />
        </div>
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(91,76,230,0.4)]"
          style={{ left: `${pos}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 left-1/2 w-9 h-9 rounded-full bg-white shadow-glass-lg flex items-center justify-center">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#5B4CE6" strokeWidth="2.5" strokeLinecap="round">
              <path d="M8 5l-6 7 6 7M16 5l6 7-6 7" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  )
}
