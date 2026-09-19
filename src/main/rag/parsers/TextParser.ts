import fs from 'fs'
import path from 'path'
import type { DocumentParser, ParsedDocument } from './DocumentParser'

export class TextParser implements DocumentParser {
  supports(_mimeType?: string, extension?: string): boolean {
    const ext = extension?.toLowerCase().replace('.', '')
    return ext === 'txt' || ext === 'text' || ext === 'log'
  }

  async parse(filePath: string, buffer?: Buffer): Promise<ParsedDocument> {
    const content = buffer ? buffer.toString('utf8') : fs.readFileSync(filePath, 'utf8')
    const title = path.basename(filePath)
    return {
      title,
      content,
      pageCount: 1
    }
  }
}
