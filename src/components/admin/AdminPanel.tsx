import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'

import { AdminHeader } from '@/components/admin/AdminHeader'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { CodeViewerModal } from '@/components/admin/CodeViewerModal'
import { HeatmapModal } from '@/components/admin/HeatmapModal'
import { useAdminStore } from '@/store/adminStore'

export function AdminPanel() {
  const fetchCandidates = useAdminStore((s) => s.fetchCandidates)

  useEffect(() => {
    void fetchCandidates()
  }, [fetchCandidates])
  return (
    <div className="flex h-full w-full overflow-hidden bg-background font-sans text-foreground">
      {/* 5-Item Navigation Sidebar */}
      <AdminSidebar />

      {/* Main Admin Content Container */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Header with Breadcrumb & Quick Actions */}
        <AdminHeader />

        {/* Dynamic Route View rendered by Router Outlet */}
        <main className="flex-1 overflow-y-auto bg-surface/40">
          <Outlet />
        </main>
      </div>

      {/* Reusable Modals */}
      <CodeViewerModal />
      <HeatmapModal />
    </div>
  )
}
