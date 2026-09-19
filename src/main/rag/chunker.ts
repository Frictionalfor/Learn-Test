import crypto from 'crypto'
import type { DocumentChunk } from '@shared/types/source'
import type { ParsedDocument } from './parsers/DocumentParser'

export interface ChunkOptions {
  targetChunkSize?: number
  chunkOverlap?: number
}

export class DocumentChunker {
  private targetSize: number
  private overlap: number

  constructor(options?: ChunkOptions) {
    this.targetSize = options?.targetChunkSize || 1000
    this.overlap = options?.chunkOverlap || 150
  }

  chunk(
    doc: ParsedDocument,
    metadata: {
      documentId: string
      sourceId: string
      workspaceId: string
    }
  ): DocumentChunk[] {
    const chunks: DocumentChunk[] = []
    const now = new Date().toISOString()
    let chunkIndex = 0

    if (doc.sections && doc.sections.length > 0) {
      // Chunk per section
      for (const sec of doc.sections) {
        const text = sec.content.trim()
        if (!text) continue

        const secChunks = this.splitText(text)
        let offset = 0
        for (const c of secChunks) {
          chunks.push({
            id: crypto.randomUUID(),
            documentId: metadata.documentId,
            sourceId: metadata.sourceId,
            workspaceId: metadata.workspaceId,
            chunkIndex: chunkIndex++,
            content: c,
            pageNumber: sec.page || null,
            section: sec.title || null,
            startOffset: offset,
            endOffset: offset + c.length,
            createdAt: now
          })
          offset += c.length
        }
      }
    } else {
      // Chunk full text
      const fullText = doc.content.trim()
      const textChunks = this.splitText(fullText)
      let offset = 0
      for (const c of textChunks) {
        chunks.push({
          id: crypto.randomUUID(),
          documentId: metadata.documentId,
          sourceId: metadata.sourceId,
          workspaceId: metadata.workspaceId,
          chunkIndex: chunkIndex++,
          content: c,
          pageNumber: null,
          section: null,
          startOffset: offset,
          endOffset: offset + c.length,
          createdAt: now
        })
        offset += c.length
      }
    }

    return chunks
  }

  private splitText(text: string): string[] {
    if (text.length <= this.targetSize) {
      return [text]
    }

    const chunks: string[] = []
    // Split by paragraphs first
    const paragraphs = text.split(/\n{2,}/)
    let currentChunk = ''

    for (const p of paragraphs) {
      const trimmed = p.trim()
      if (!trimmed) continue

      if (currentChunk.length + trimmed.length + 2 <= this.targetSize) {
        currentChunk = currentChunk ? `${currentChunk}\n\n${trimmed}` : trimmed
      } else {
        if (currentChunk) {
          chunks.push(currentChunk)
          // Keep overlap from end of current chunk
          const words = currentChunk.split(' ')
          const overlapWords = words.slice(-Math.floor(this.overlap / 6)).join(' ')
          currentChunk = overlapWords ? `${overlapWords}\n\n${trimmed}` : trimmed
        } else {
          // Paragraph itself is larger than targetSize, split by sentence or hard boundary
          let start = 0
          while (start < trimmed.length) {
            const end = Math.min(start + this.targetSize, trimmed.length)
            chunks.push(trimmed.slice(start, end))
            start += this.targetSize - this.overlap
          }
        }
      }
    }

    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim())
    }

    return chunks
  }
}
