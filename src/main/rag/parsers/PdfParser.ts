import fs from 'fs'
import path from 'path'
import { PDFParse } from 'pdf-parse'
import type { DocumentParser, ParsedDocument, ParsedSection } from './DocumentParser'

export class PdfParser implements DocumentParser {
  supports(mimeType?: string, extension?: string): boolean {
    const ext = extension?.toLowerCase().replace('.', '')
    return ext === 'pdf' || mimeType === 'application/pdf'
  }

  async parse(filePath: string, buffer?: Buffer): Promise<ParsedDocument> {
    const data = buffer || fs.readFileSync(filePath)
    const title = path.basename(filePath)

    const parser = new PDFParse({ data })
    try {
      await parser.load()
      const result = await parser.getText()
      const totalPages = result.total || result.pages?.length || 1

      const sections: ParsedSection[] = []
      let fullText = ''

      if (result.pages && Array.isArray(result.pages)) {
        for (const page of result.pages) {
          const pageText = (page.text || '').trim()
          if (pageText) {
            sections.push({
              title: `Page ${page.num}`,
              content: pageText,
              page: page.num
            })
            fullText += pageText + '\n\n'
          }
        }
      }

      if (!fullText && result.text) {
        fullText = result.text.trim()
      }

      return {
        title,
        content: fullText,
        pageCount: totalPages,
        sections: sections.length > 0 ? sections : undefined
      }
    } finally {
      await parser.destroy().catch(() => {})
    }
  }
}
