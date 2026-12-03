import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Overview from './pages/Overview'
import Releases from './pages/Releases'
import Deployments from './pages/Deployments'
import HealthMonitor from './pages/HealthMonitor'
import Rollbacks from './pages/Rollbacks'
import Notifications from './pages/Notifications'
import SystemHealth from './pages/SystemHealth'

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-gray-950">
        <Sidebar />
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-6 py-6">
            <Routes>
              <Route path="/"              element={<Overview />} />
              <Route path="/releases"      element={<Releases />} />
              <Route path="/deployments"   element={<Deployments />} />
              <Route path="/health"        element={<HealthMonitor />} />
              <Route path="/rollbacks"     element={<Rollbacks />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/system"        element={<SystemHealth />} />
            </Routes>
          </div>
        </main>
      </div>
    </BrowserRouter>
  )
}
