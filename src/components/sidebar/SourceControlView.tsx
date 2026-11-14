import { useShallow } from 'zustand/react/shallow'
import { Check, SaveAll } from 'lucide-react'

import { saveAllFiles } from '@/actions/ideActions'
import { openFile } from '@/actions/workspaceActions'
import { LanguageBadge } from '@/components/common/LanguageBadge'
import { SectionHeader } from '@/components/sidebar/SectionHeader'
import { Button } from '@/components/ui/button'
import { editorBridge } from '@/editor/editorBridge'
import { useWorkspaceStore } from '@/store/workspaceStore'

/**
 * Phase 1: lists files with unsaved changes. Real version control
 * (snapshots, diffs against the starter code) arrives with the backend.
 */
export function SourceControlView() {
  const changed = useWorkspaceStore(
    useShallow((s) => Object.keys(s.dirtyFileIds).map((id) => s.files[id]).filter(Boolean)),
  )

  return (
    <div className="flex flex-col">
      <SectionHeader
        title="Changes"
        count={changed.length}
        action={
          <Button
            variant="ghost"
            size="sm"
            disabled={changed.length === 0}
            onClick={() => void saveAllFiles()}
            className="h-5 px-1.5 text-[11px]"
          >
            <SaveAll className="size-3" />
            Save all
          </Button>
        }
      />
      {changed.length === 0 ? (
        <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
          <Check className="size-3.5" />
          No unsaved changes
        </div>
      ) : (
        <ul className="py-0.5">
          {changed.map((file) => (
            <li key={file.id}>
              <button
                type="button"
                onClick={() => {
                  openFile(file.id)
                  editorBridge.focus()
                }}
                className="flex h-6 w-full items-center gap-2 px-3 text-left text-xs outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <LanguageBadge language={file.language} />
                <span className="flex-1 truncate">{file.name}</span>
                <span className="font-mono text-[10px] font-semibold text-warning" title="Modified">
                  M
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 border-t border-border px-3 pt-3 text-[11px] leading-relaxed text-muted-foreground">
        Changes are saved locally in this browser. Server-side history will be available once the workspace service is
        connected.
      </p>
    </div>
  )
}
