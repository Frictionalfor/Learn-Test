import mammoth from 'mammoth'
import path from 'path'
import type { DocumentParser, ParsedDocument } from './DocumentParser'

export class DocxParser implements DocumentParser {
  supports(mimeType?: string, extension?: string): boolean {
    const ext = extension?.toLowerCase().replace('.', '')
    return (
      ext === 'docx' ||
      mimeType ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    )
  }

  async parse(filePath: string, buffer?: Buffer): Promise<ParsedDocument> {
    const title = path.basename(filePath)
    const result = buffer
      ? await mammoth.extractRawText({ buffer })
      : await mammoth.extractRawText({ path: filePath })

    return {
      title,
      content: result.value.trim(),
      pageCount: 1
    }
  }
}
