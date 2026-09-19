import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import type { SourceRepository } from '../database/repositories/SourceRepository'
import type { DocumentRepository } from '../database/repositories/DocumentRepository'
import type { ChunkRepository } from '../database/repositories/ChunkRepository'
import type { ParserRegistry } from '../rag/parsers/ParserRegistry'
import type { DocumentChunker } from '../rag/chunker'
import type { Source, ImportSourceDTO } from '@shared/types/source'
import { PathValidator } from '../security/pathValidator'

export class SourceService {
  constructor(
    private sourceRepo: SourceRepository,
    private docRepo: DocumentRepository,
    private chunkRepo: ChunkRepository,
    private parserRegistry: ParserRegistry,
    private chunker: DocumentChunker,
    private storageBaseDir: string
  ) {}

  list(workspaceId: string): Source[] {
    return this.sourceRepo.list(workspaceId)
  }

  get(id: string): Source | null {
    return this.sourceRepo.get(id)
  }

  async importSource(dto: ImportSourceDTO): Promise<Source> {
    const id = crypto.randomUUID()
    const sanitizedName = PathValidator.sanitizeFilename(dto.fileName)
    const ext = path.extname(sanitizedName).toLowerCase()

    // Workspace storage directory: {storageBaseDir}/workspaces/{workspaceId}/sources
    const workspaceSourceDir = path.join(
      this.storageBaseDir,
      'workspaces',
      dto.workspaceId,
      'sources'
    )
    if (!fs.existsSync(workspaceSourceDir)) {
      fs.mkdirSync(workspaceSourceDir, { recursive: true })
    }

    const targetStoredPath = path.join(workspaceSourceDir, `${id}_${sanitizedName}`)

    let fileSize = 0
    let mimeType = 'text/plain'
    if (ext === '.pdf') mimeType = 'application/pdf'
    else if (ext === '.md') mimeType = 'text/markdown'

    // Write file or copy from input
    if (dto.filePath && fs.existsSync(dto.filePath)) {
      const stats = fs.statSync(dto.filePath)
      fileSize = stats.size
      fs.copyFileSync(dto.filePath, targetStoredPath)
    } else if (dto.rawContent !== undefined) {
      fs.writeFileSync(targetStoredPath, dto.rawContent, 'utf8')
      fileSize = Buffer.byteLength(dto.rawContent, 'utf8')
    } else {
      throw new Error('No valid file or content provided for source import')
    }

    // Step 1: Create queued source record
    const source = this.sourceRepo.create({
      id,
      workspaceId: dto.workspaceId,
      name: sanitizedName,
      type: dto.sourceType,
      originalPath: dto.filePath || null,
      storedPath: targetStoredPath,
      mimeType,
      fileSize,
      status: 'queued',
      errorMessage: null
    })

    // Run processing pipeline asynchronously
    this.processPipeline(source).catch((err) => {
      const msg = err instanceof Error ? err.message : String(err)
      this.sourceRepo.updateStatus(source.id, 'failed', msg)
    })

    return source
  }

  private async processPipeline(source: Source): Promise<void> {
    try {
      if (!source.storedPath || !fs.existsSync(source.storedPath)) {
        throw new Error('Stored source file not found')
      }

      // Step 2: Parsing
      this.sourceRepo.updateStatus(source.id, 'parsing')
      const parsed = await this.parserRegistry.parse(
        source.storedPath,
        source.mimeType || undefined
      )

      if (!parsed.content || !parsed.content.trim()) {
        throw new Error('Extracted document content is empty')
      }

      // Step 3: Store Document
      this.sourceRepo.updateStatus(source.id, 'extracted')
      const docId = crypto.randomUUID()
      this.docRepo.create({
        id: docId,
        sourceId: source.id,
        title: parsed.title || source.name,
        textContent: parsed.content,
        pageCount: parsed.pageCount
      })

      // Step 4: Chunking
      this.sourceRepo.updateStatus(source.id, 'chunking')
      const chunks = this.chunker.chunk(parsed, {
        documentId: docId,
        sourceId: source.id,
        workspaceId: source.workspaceId
      })

      // Step 5: Indexing in SQLite & FTS5
      this.sourceRepo.updateStatus(source.id, 'indexing')
      this.chunkRepo.insertBatch(chunks)

      // Step 6: Ready
      this.sourceRepo.updateStatus(source.id, 'ready')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      this.sourceRepo.updateStatus(source.id, 'failed', msg)
      throw err
    }
  }

  delete(id: string): boolean {
    const source = this.sourceRepo.get(id)
    if (source?.storedPath && fs.existsSync(source.storedPath)) {
      try {
        fs.unlinkSync(source.storedPath)
      } catch {}
    }
    return this.sourceRepo.delete(id)
  }
}
