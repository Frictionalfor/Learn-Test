import path from 'path'

/**
 * Tracks file paths approved by the native open dialog so the main process can
 * verify that a renderer-supplied import path originated from a user selection.
 * Approvals are single-use and expire to avoid stale grants accumulating.
 */
export class FileImportAuthorization {
  private readonly approved = new Map<string, number>()

  constructor(private readonly ttlMs = 10 * 60 * 1000) {}

  approve(filePath: string): void {
    this.prune()
    this.approved.set(path.resolve(filePath), Date.now())
  }

  consume(filePath: string): boolean {
    this.prune()
    const resolved = path.resolve(filePath)
    const approvedAt = this.approved.get(resolved)
    if (approvedAt === undefined) return false
    this.approved.delete(resolved)
    return true
  }

  private prune(): void {
    const cutoff = Date.now() - this.ttlMs
    for (const [approvedPath, approvedAt] of this.approved) {
      if (approvedAt < cutoff) {
        this.approved.delete(approvedPath)
      }
    }
  }
}
