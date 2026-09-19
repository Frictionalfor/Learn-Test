import crypto from 'crypto'
import type { NoteRepository } from '../database/repositories/NoteRepository'
import type { Note, CreateNoteDTO, UpdateNoteDTO } from '@shared/types/note'

export class NoteService {
  constructor(private noteRepo: NoteRepository) {}

  list(workspaceId: string): Note[] {
    return this.noteRepo.list(workspaceId)
  }

  get(id: string): Note | null {
    return this.noteRepo.get(id)
  }

  create(dto: CreateNoteDTO): Note {
    const now = new Date().toISOString()
    const note: Note = {
      id: crypto.randomUUID(),
      workspaceId: dto.workspaceId,
      title: dto.title.trim() || 'Untitled Note',
      content: dto.content,
      createdAt: now,
      updatedAt: now
    }
    this.noteRepo.create(note)
    return note
  }

  update(id: string, dto: UpdateNoteDTO): Note {
    return this.noteRepo.update(id, dto.title?.trim(), dto.content)
  }

  delete(id: string): boolean {
    return this.noteRepo.delete(id)
  }
}
