import fs from 'fs'
import path from 'path'
import type { DocumentParser, ParsedDocument, ParsedSection } from './DocumentParser'

export class MarkdownParser implements DocumentParser {
  supports(_mimeType?: string, extension?: string): boolean {
    const ext = extension?.toLowerCase().replace('.', '')
    return ext === 'md' || ext === 'markdown'
  }

  async parse(filePath: string, buffer?: Buffer): Promise<ParsedDocument> {
    const content = buffer ? buffer.toString('utf8') : fs.readFileSync(filePath, 'utf8')
    const title = path.basename(filePath)

    // Extract sections by markdown headings
    const sections: ParsedSection[] = []
    const lines = content.split('\n')
    let currentHeading = 'Introduction'
    let currentContent: string[] = []

    for (const line of lines) {
      const match = line.match(/^(#{1,3})\s+(.*)$/)
      if (match) {
        if (currentContent.length > 0) {
          sections.push({
            title: currentHeading,
            content: currentContent.join('\n').trim()
          })
          currentContent = []
        }
        currentHeading = match[2].trim()
      } else {
        currentContent.push(line)
      }
    }

    if (currentContent.length > 0) {
      sections.push({
        title: currentHeading,
        content: currentContent.join('\n').trim()
      })
    }

    return {
      title,
      content,
      pageCount: 1,
      sections: sections.length > 0 ? sections : undefined
    }
  }
}
