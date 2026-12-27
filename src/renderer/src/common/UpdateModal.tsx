import React from 'react'
import { Download, X } from 'lucide-react'
import type { AppUpdateInfo } from '@shared/types/update'

interface UpdateModalProps {
  update: AppUpdateInfo
  onDownload: () => void
  onLater: () => void
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  update,
  onDownload,
  onLater
}) => {
  return (
    <div
      className="fixed inset-0 z-70 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
    >
      <div className="w-full max-w-md rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="update-modal-title"
              className="font-serif text-lg font-semibold text-[var(--text-primary)]"
            >
              Update Available
            </h2>
            <p className="text-xs font-mono text-[var(--text-tertiary)] mt-1">
              v{update.currentVersion} &rarr; v{update.latestVersion}
            </p>
          </div>
          <button
            type="button"
            onClick={onLater}
            aria-label="Dismiss update dialog"
            className="p-1.5 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          A newer version of Learn&amp;Test is available on GitHub Releases. Download the latest installer to stay up to date.
        </p>

        {update.releaseNotes && (
          <div className="max-h-36 overflow-y-auto rounded-md border border-[var(--border-subtle)] bg-[var(--canvas-subtle)] p-3 text-xs text-[var(--text-secondary)] whitespace-pre-wrap">
            {update.releaseNotes}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onLater}
            className="px-3.5 py-2 rounded-md border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            Later
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-mono uppercase tracking-wider cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Update
          </button>
        </div>
      </div>
    </div>
  )
}
