import { presetGroups } from '../utils/presets'

export default function PresetGrid({ activePreset, onSelect }) {
  return (
    <div className="space-y-4">
      {presetGroups.map((group) => (
        <div key={group.label}>
          <p className="text-xs font-mono uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
            {group.label}
          </p>
          <div className="flex flex-wrap gap-2">
            {group.items.map((item) => {
              const active =
                activePreset && activePreset.name === item.name && activePreset.group === group.label
              return (
                <button
                  key={item.name}
                  onClick={() => onSelect({ ...item, group: group.label })}
                  className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all border ${
                    active
                      ? 'bg-gradient-to-br from-indigo-500 to-cobalt-500 text-white border-transparent shadow-glass'
                      : 'glass border-white/60 dark:border-white/10 hover:border-indigo-300 dark:hover:border-indigo-400/40'
                  }`}
                >
                  {item.name}
                  <span className={`ml-1.5 font-mono text-[11px] ${active ? 'text-white/80' : 'text-slate-600 dark:text-slate-300'}`}>
                    {item.width}&times;{item.height}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
