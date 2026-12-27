import React, { useEffect, useState } from 'react'
import {
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Check,
  X,
  Copy,
  Smartphone,
  Loader2,
  AlertCircle
} from 'lucide-react'
import { useWorkspaceStore } from '../../../core/workspaceStore'
import type { SyncMode, SyncStatus } from '@shared/types/sync'

export const DeviceSyncPanel: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
  const [status, setStatus] = useState<SyncStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pairingInput, setPairingInput] = useState('')
  const [otpInput, setOtpInput] = useState('')
  const [copied, setCopied] = useState(false)

  const refresh = async () => {
    try {
      const s = await window.learnTest.sync.getStatus()
      setStatus(s)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sync status')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  const handleModeChange = async (mode: SyncMode) => {
    setWorking(true)
    setError(null)
    try {
      const next = await window.learnTest.sync.setMode(mode)
      setStatus(next)
      setNotice(
        mode === 'auto'
          ? 'Sync mode set to: Sync whenever connected.'
          : 'Sync mode set to: Ask before syncing.'
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update sync mode')
    } finally {
      setWorking(false)
    }
  }

  const handleStartPairing = async () => {
    setWorking(true)
    setError(null)
    setNotice(null)
    try {
      await window.learnTest.sync.startPairing()
      await refresh()
      setNotice('Pairing QR & 6-digit OTP ready. Scan or copy the pairing code on your other device.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start pairing session')
    } finally {
      setWorking(false)
    }
  }

  const handleCopyUri = async () => {
    const uri = status?.activePairing?.pairingUri
    if (!uri) return
    try {
      await navigator.clipboard.writeText(uri)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setError('Could not copy to clipboard')
    }
  }

  const handlePairWithPeer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeWorkspace) {
      setError('Select or create a workspace before pairing.')
      return
    }
    setWorking(true)
    setError(null)
    setNotice(null)
    try {
      const res = await window.learnTest.sync.pairWithPeer(
        pairingInput.trim(),
        otpInput.trim(),
        activeWorkspace.id
      )
      setStatus(res.status)
      setPairingInput('')
      setOtpInput('')
      if (res.queued) {
        setNotice('Paired! Incoming changes are waiting for your approval below.')
      } else if (res.summary) {
        setNotice(
          `Paired & synced: +${res.summary.notesAdded} notes, ~${res.summary.notesUpdated} updated, +${res.summary.flashcardsAdded} cards.`
        )
      } else {
        setNotice('Device paired successfully.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pairing failed')
    } finally {
      setWorking(false)
    }
  }

  const handleSyncNow = async (peerId: string) => {
    if (!activeWorkspace) {
      setError('Select a workspace before syncing.')
      return
    }
    setWorking(true)
    setError(null)
    setNotice(null)
    try {
      const res = await window.learnTest.sync.syncNow(peerId, activeWorkspace.id)
      setStatus(res.status)
      if (res.queued) {
        setNotice('Incoming changes received — review and approve below.')
      } else if (res.summary) {
        setNotice(
          `Synced with ${res.summary.peerName}: +${res.summary.notesAdded} notes, ~${res.summary.notesUpdated} updated, +${res.summary.flashcardsAdded} cards.`
        )
      } else {
        setNotice('Sync complete.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed')
    } finally {
      setWorking(false)
    }
  }

  const handleApprove = async (requestId: string) => {
    if (!activeWorkspace) return
    setWorking(true)
    setError(null)
    try {
      const res = await window.learnTest.sync.approvePending(requestId, activeWorkspace.id)
      setStatus(res.status)
      setNotice(
        `Applied sync from ${res.summary.peerName}: +${res.summary.notesAdded} notes, ~${res.summary.notesUpdated} updated, +${res.summary.flashcardsAdded} cards.`
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve sync')
    } finally {
      setWorking(false)
    }
  }

  const handleReject = async (requestId: string) => {
    setWorking(true)
    try {
      const next = await window.learnTest.sync.rejectPending(requestId)
      setStatus(next)
      setNotice('Pending sync request declined.')
    } finally {
      setWorking(false)
    }
  }

  const handleRemovePeer = async (peerId: string) => {
    setWorking(true)
    try {
      const next = await window.learnTest.sync.removePeer(peerId)
      setStatus(next)
    } finally {
      setWorking(false)
    }
  }

  if (loading && !status) {
    return (
      <div className="flex items-center justify-center py-12 text-xs font-mono text-[var(--text-tertiary)] gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
        <span>Loading Device Sync...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6 select-text">
      {/* Header & Security Note */}
      <div className="flex items-start justify-between gap-4 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
            Device Sync (Phone ↔ Laptop ↔ Any)
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Sync notes, flashcards, quiz attempts, and study sessions over your local network using QR pairing, a shared 6-digit OTP, and AES-256-GCM encryption.
          </p>
        </div>
        <button
          onClick={refresh}
          disabled={working}
          className="p-1.5 rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0 disabled:opacity-60"
          title="Refresh sync status"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${working ? 'animate-spin text-[var(--accent)]' : ''}`} />
        </button>
      </div>

      {working && (
        <div
          className="rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-subtle)] px-3 py-2.5 space-y-2"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--color-local)] shrink-0" />
            <span>Syncing encrypted notes &amp; progress…</span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--surface-hover)]">
            <div className="h-full w-2/3 rounded-full bg-[var(--accent)] animate-pulse" />
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg border border-red-500/30 bg-red-500/10 text-xs text-red-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-400">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Sync Mode Selector (2 options) */}
      <div className="space-y-2">
        <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
          Sync Behavior
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={working}
            onClick={() => handleModeChange('auto')}
            className={`text-left p-3 rounded-lg border transition-all cursor-pointer ${
              status?.syncMode === 'auto'
                ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                : 'border-[var(--border-subtle)] bg-[var(--surface-raised)] hover:border-[var(--border-default)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Sync whenever
              </span>
              {status?.syncMode === 'auto' && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              Automatically merge incoming notes & progress from paired devices.
            </p>
          </button>

          <button
            type="button"
            disabled={working}
            onClick={() => handleModeChange('ask')}
            className={`text-left p-3 rounded-lg border transition-all cursor-pointer ${
              status?.syncMode === 'ask'
                ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                : 'border-[var(--border-subtle)] bg-[var(--surface-raised)] hover:border-[var(--border-default)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Ask before syncing
              </span>
              {status?.syncMode === 'ask' && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              Hold incoming changes for your review and approval before applying.
            </p>
          </button>
        </div>
      </div>

      {/* Pending Requests (Ask mode) */}
      {status && status.pendingRequests.length > 0 && (
        <div className="space-y-2">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--color-warning)]">
            Pending Approval ({status.pendingRequests.length})
          </div>
          {status.pendingRequests.map((req) => (
            <div
              key={req.id}
              className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  {req.peerName} wants to sync
                </div>
                <div className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
                  {req.noteCount} notes · {req.flashcardCount} cards · {req.sessionCount} sessions · {req.quizAttemptCount} quizzes
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleApprove(req.id)}
                  disabled={working}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                >
                  <Check className="w-3 h-3" />
                  Approve
                </button>
                <button
                  onClick={() => handleReject(req.id)}
                  disabled={working}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-default)] text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Host QR & OTP Pairing */}
      <div className="p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-raised)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[var(--accent)]" />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Show QR & Shared OTP
            </span>
          </div>
          <button
            onClick={handleStartPairing}
            disabled={working}
            className="px-3 py-1 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-mono uppercase tracking-wider cursor-pointer disabled:opacity-50"
          >
            {status?.activePairing ? 'Regenerate QR' : 'Generate QR'}
          </button>
        </div>

        {status?.activePairing && (
          <div className="flex flex-col sm:flex-row items-center gap-5 pt-2">
            <img
              src={status.activePairing.qrDataUrl}
              alt="Device Sync Pairing QR Code"
              className="w-40 h-40 rounded-lg border border-[var(--border-subtle)] bg-white p-1.5 shrink-0"
            />
            <div className="space-y-2.5 min-w-0 flex-1">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)]">
                  Common 6-Digit OTP
                </div>
                <div className="text-2xl font-mono font-bold tracking-[0.28em] text-[var(--text-primary)]">
                  {status.activePairing.otp}
                </div>
              </div>
              <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                Address: {status.activePairing.host}:{status.activePairing.port}
              </div>
              <button
                type="button"
                onClick={handleCopyUri}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--border-default)] text-xs font-mono text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied pairing URI' : 'Copy pairing URI'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pair with Another Device */}
      <form
        onSubmit={handlePairWithPeer}
        className="p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-raised)] space-y-3"
      >
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-[var(--accent)]" />
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Connect to Another Device
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={pairingInput}
            onChange={(e) => setPairingInput(e.target.value)}
            placeholder="Paste learntest-sync://pair?..."
            className="sm:col-span-2 px-3 py-1.5 rounded-md border border-[var(--border-default)] bg-[var(--surface)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            required
          />
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otpInput}
            onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit OTP"
            className="px-3 py-1.5 rounded-md border border-[var(--border-default)] bg-[var(--surface)] text-xs font-mono tracking-widest text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            required
          />
        </div>
        <button
          type="submit"
          disabled={working || !pairingInput.trim() || otpInput.length !== 6}
          className="px-3.5 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-mono uppercase tracking-wider cursor-pointer disabled:opacity-50"
        >
          Pair & Sync
        </button>
      </form>

      {/* Paired Devices */}
      <div className="space-y-2">
        <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
          Paired Devices ({status?.pairedDevices.length || 0})
        </div>
        {!status || status.pairedDevices.length === 0 ? (
          <div className="text-xs text-[var(--text-tertiary)] italic py-2">
            No paired devices yet. Generate a QR code or paste one from your phone.
          </div>
        ) : (
          <div className="space-y-2">
            {status.pairedDevices.map((peer) => (
              <div
                key={peer.id}
                className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-raised)]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {peer.name}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-tertiary)]">
                    {peer.host}:{peer.port} ·{' '}
                    {peer.lastSyncedAt
                      ? `Synced ${new Date(peer.lastSyncedAt).toLocaleString()}`
                      : 'Not synced yet'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleSyncNow(peer.id)}
                    disabled={working}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-default)] text-xs font-mono text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3 h-3 ${working ? 'animate-spin text-[var(--color-local)]' : ''}`} />
                    {working ? 'Syncing' : 'Sync'}
                  </button>
                  <button
                    onClick={() => handleRemovePeer(peer.id)}
                    disabled={working}
                    className="p-1.5 rounded-md text-[var(--text-tertiary)] hover:text-red-400 hover:bg-[var(--surface-hover)] cursor-pointer"
                    title="Unpair device"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
