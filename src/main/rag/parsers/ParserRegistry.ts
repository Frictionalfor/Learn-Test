import path from 'path'
import type { DocumentParser, ParsedDocument } from './DocumentParser'
import { TextParser } from './TextParser'
import { MarkdownParser } from './MarkdownParser'
import { PdfParser } from './PdfParser'
import { DocxParser } from './DocxParser'

export class ParserRegistry {
  private parsers: DocumentParser[] = []

  constructor() {
    this.parsers.push(new PdfParser())
    this.parsers.push(new DocxParser())
    this.parsers.push(new MarkdownParser())
    this.parsers.push(new TextParser())
  }

  getParser(filePath: string, mimeType?: string): DocumentParser {
    const ext = path.extname(filePath).toLowerCase()
    for (const p of this.parsers) {
      if (p.supports(mimeType, ext)) {
        return p
      }
    }
    // Default fallback to text parser
    return new TextParser()
  }

  async parse(filePath: string, mimeType?: string, buffer?: Buffer): Promise<ParsedDocument> {
    const parser = this.getParser(filePath, mimeType)
    return parser.parse(filePath, buffer)
  }
}
