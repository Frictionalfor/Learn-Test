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
import { createAppError } from '@shared/types/error'

const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024 // 100MB
const PIPELINE_TIMEOUT_MS = 5 * 60 * 1000 // 5 minutes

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
    else if (ext === '.docx') mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

    // Write file or copy from input
    if (dto.filePath) {
      const resolvedPath = path.resolve(dto.filePath)
      if (!fs.existsSync(resolvedPath)) {
        throw createAppError('FILESYSTEM', `Source file not found at path: ${dto.filePath}`)
      }
      const stats = fs.statSync(resolvedPath)
      if (stats.size > MAX_FILE_SIZE_BYTES) {
        throw createAppError(
          'VALIDATION',
          `File size (${(stats.size / 1024 / 1024).toFixed(1)}MB) exceeds maximum limit of 100MB`
        )
      }
      fileSize = stats.size
      fs.copyFileSync(resolvedPath, targetStoredPath)
    } else if (dto.rawContent !== undefined) {
      const rawBytes = Buffer.byteLength(dto.rawContent, 'utf8')
      if (rawBytes > MAX_FILE_SIZE_BYTES) {
        throw createAppError(
          'VALIDATION',
          `Content size (${(rawBytes / 1024 / 1024).toFixed(1)}MB) exceeds maximum limit of 100MB`
        )
      }
      fs.writeFileSync(targetStoredPath, dto.rawContent, 'utf8')
      fileSize = rawBytes
    } else {
      throw createAppError('VALIDATION', 'No valid file or content provided for source import')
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

  async reindex(id: string): Promise<Source> {
    const source = this.sourceRepo.get(id)
    if (!source) {
      throw createAppError('DATABASE', `Source ${id} not found`)
    }
    if (!source.storedPath || !fs.existsSync(source.storedPath)) {
      throw createAppError('FILESYSTEM', 'Underlying stored source file not found for re-indexing')
    }

    // Clean up existing chunks and document records
    this.chunkRepo.deleteBySource(id)
    this.docRepo.deleteBySourceId(id)

    // Reset status to queued
    this.sourceRepo.updateStatus(id, 'queued', null)
    const updatedSource = this.sourceRepo.get(id)!

    // Re-run pipeline asynchronously
    this.processPipeline(updatedSource).catch((err) => {
      const msg = err instanceof Error ? err.message : String(err)
      this.sourceRepo.updateStatus(id, 'failed', msg)
    })

    return updatedSource
  }

  private async processPipeline(source: Source): Promise<void> {
    const pipelineWork = async (): Promise<void> => {
      if (!source.storedPath || !fs.existsSync(source.storedPath)) {
        throw createAppError('FILESYSTEM', 'Stored source file not found')
      }

      // Step 2: Parsing
      this.sourceRepo.updateStatus(source.id, 'parsing')
      const parsed = await this.parserRegistry.parse(
        source.storedPath,
        source.mimeType || undefined
      )

      if (!parsed.content || !parsed.content.trim()) {
        throw createAppError('PARSING', 'Extracted document content is empty')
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
    }

    let timeoutTimer: NodeJS.Timeout | undefined
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutTimer = setTimeout(() => {
        reject(createAppError('UNKNOWN', 'Document processing pipeline timed out after 5 minutes'))
      }, PIPELINE_TIMEOUT_MS)
    })

    try {
      await Promise.race([pipelineWork(), timeoutPromise])
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      this.sourceRepo.updateStatus(source.id, 'failed', msg)
      throw err
    } finally {
      if (timeoutTimer) clearTimeout(timeoutTimer)
    }
  }

  delete(id: string): boolean {
    const source = this.sourceRepo.get(id)
    if (source?.storedPath && fs.existsSync(source.storedPath)) {
      try {
        fs.unlinkSync(source.storedPath)
      } catch {}
    }
    this.chunkRepo.deleteBySource(id)
    this.docRepo.deleteBySourceId(id)
    return this.sourceRepo.delete(id)
  }
}

