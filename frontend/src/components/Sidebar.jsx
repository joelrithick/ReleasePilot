import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Package, Rocket, Heart, RotateCcw, Bell, Server
} from 'lucide-react'

const nav = [
  { to: '/',             icon: LayoutDashboard, label: 'Overview' },
  { to: '/releases',     icon: Package,         label: 'Releases' },
  { to: '/deployments',  icon: Rocket,          label: 'Deployments' },
  { to: '/health',       icon: Heart,           label: 'Health Monitor' },
  { to: '/rollbacks',    icon: RotateCcw,       label: 'Rollbacks' },
  { to: '/notifications',icon: Bell,            label: 'Notifications' },
  { to: '/system',       icon: Server,          label: 'System Health' },
]

export default function Sidebar() {
  return (
    <aside className="w-60 shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col h-screen sticky top-0">
      <div className="px-5 py-4 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
            <Rocket size={15} className="text-white" />
          </div>
          <span className="font-semibold text-white text-sm">ReleasePilot</span>
        </div>
        <p className="text-xs text-gray-500 mt-0.5">Deployment Orchestration</p>
      </div>
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {nav.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? 'bg-blue-600/20 text-blue-400 font-medium'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
              }`
            }
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="px-5 py-3 border-t border-gray-800 text-xs text-gray-600">
        BITS WILP · Assignment 2
      </div>
    </aside>
  )
}
