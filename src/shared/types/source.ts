export type SourceType = 'pdf' | 'txt' | 'markdown' | 'docx' | 'url' | 'other'

export type SourceStatus =
  | 'queued'
  | 'parsing'
  | 'extracted'
  | 'chunking'
  | 'indexing'
  | 'ready'
  | 'failed'

export interface Source {
  id: string
  workspaceId: string
  name: string
  type: SourceType
  originalPath?: string | null
  storedPath?: string | null
  mimeType?: string | null
  fileSize?: number | null
  status: SourceStatus
  errorMessage?: string | null
  chunkCount?: number
  createdAt: string
  updatedAt: string
}

export interface Document {
  id: string
  sourceId: string
  title?: string | null
  textContent: string
  pageCount?: number | null
  createdAt: string
  updatedAt: string
}

export interface DocumentChunk {
  id: string
  documentId: string
  sourceId: string
  workspaceId: string
  chunkIndex: number
  content: string
  pageNumber?: number | null
  section?: string | null
  startOffset?: number | null
  endOffset?: number | null
  createdAt: string
}

export interface ImportSourceDTO {
  workspaceId: string
  filePath?: string
  rawContent?: string
  fileName: string
  sourceType: SourceType
}
