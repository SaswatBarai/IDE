import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'dark' | 'light'
export type SidebarView = 'source-control' | 'run'
export type BottomPanelTab = 'terminal' | 'problems' | 'output'
export type AppMode = 'ide' | 'admin'

interface UiState {
  theme: Theme
  appMode: AppMode
  sidebarOpen: boolean
  sidebarView: SidebarView
  bottomPanelOpen: boolean
  bottomPanelTab: BottomPanelTab
  wordWrap: boolean

  setTheme: (theme: Theme) => void
  setAppMode: (mode: AppMode) => void
  toggleTheme: () => void
  toggleSidebar: () => void
  /** Activity-bar behaviour: clicking the active view closes the panel, another view switches to it. */
  toggleSidebarView: (view: SidebarView) => void
  toggleBottomPanel: () => void
  showBottomPanel: (tab: BottomPanelTab) => void
  toggleWordWrap: () => void
}

export const UI_STORAGE_KEY = 'ide.ui.v1'

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'dark',
      appMode: 'ide',
      sidebarOpen: false,
      sidebarView: 'run',
      bottomPanelOpen: true,
      bottomPanelTab: 'terminal',
      wordWrap: false,

      setTheme: (theme) => set({ theme }),
      setAppMode: (appMode) => set({ appMode }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      toggleSidebarView: (view) =>
        set((s) =>
          s.sidebarOpen && s.sidebarView === view ? { sidebarOpen: false } : { sidebarOpen: true, sidebarView: view },
        ),
      toggleBottomPanel: () => set((s) => ({ bottomPanelOpen: !s.bottomPanelOpen })),
      showBottomPanel: (tab) => set({ bottomPanelOpen: true, bottomPanelTab: tab }),
      toggleWordWrap: () => set((s) => ({ wordWrap: !s.wordWrap })),
    }),
    {
      name: UI_STORAGE_KEY,
      version: 1,
      partialize: ({ theme, appMode, sidebarOpen, sidebarView, bottomPanelOpen, bottomPanelTab, wordWrap }) => ({
        theme,
        appMode,
        sidebarOpen,
        sidebarView,
        bottomPanelOpen,
        bottomPanelTab,
        wordWrap,
      }),
    },
  ),
)
