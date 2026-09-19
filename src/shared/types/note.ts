export interface Note {
  id: string
  workspaceId: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

export interface CreateNoteDTO {
  workspaceId: string
  title: string
  content: string
}

export interface UpdateNoteDTO {
  title?: string
  content?: string
}
