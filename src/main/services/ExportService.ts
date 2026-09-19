import type { WorkspaceRepository } from '../database/repositories/WorkspaceRepository'
import type { SourceRepository } from '../database/repositories/SourceRepository'
import type { NoteRepository } from '../database/repositories/NoteRepository'
import type { FlashcardRepository } from '../database/repositories/FlashcardRepository'
import type { TestRepository } from '../database/repositories/TestRepository'

export class ExportService {
  constructor(
    private wsRepo: WorkspaceRepository,
    private srcRepo: SourceRepository,
    private noteRepo: NoteRepository,
    private flashRepo: FlashcardRepository,
    private testRepo: TestRepository
  ) {}

  exportWorkspace(workspaceId: string): { json: string; filename: string } {
    const ws = this.wsRepo.get(workspaceId)
    const sources = this.srcRepo.list(workspaceId)
    const notes = this.noteRepo.list(workspaceId)
    const flashcards = this.flashRepo.list(workspaceId)
    const tests = this.testRepo.list(workspaceId)

    const payload = {
      exportedAt: new Date().toISOString(),
      version: '1.0',
      workspace: ws,
      sources,
      notes,
      flashcards,
      tests
    }

    const cleanName = (ws?.name || 'workspace')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
    const filename = `${cleanName}_backup_${Date.now()}.json`

    return {
      json: JSON.stringify(payload, null, 2),
      filename
    }
  }

  exportNotesMarkdown(workspaceId: string): { markdown: string; filename: string } {
    const ws = this.wsRepo.get(workspaceId)
    const notes = this.noteRepo.list(workspaceId)

    const sections: string[] = [
      `# ${ws?.name || 'Workspace'} — Study Notes Compilation`,
      `*Exported on ${new Date().toLocaleDateString()}*\n`
    ]

    for (const n of notes) {
      sections.push(`## ${n.title}\n\n${n.content}\n\n---\n`)
    }

    const cleanName = (ws?.name || 'workspace')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
    const filename = `${cleanName}_notes.md`

    return {
      markdown: sections.join('\n'),
      filename
    }
  }
}
