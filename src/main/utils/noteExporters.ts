import zlib from 'zlib'
import type { NoteExportFormat } from '@shared/types/sync'

export interface ExportableNote {
  title: string
  content: string
  updatedAt?: string | number
}

interface FormattedBlock {
  kind: 'h1' | 'h2' | 'h3' | 'quote' | 'bullet' | 'code' | 'body' | 'spacer'
  text: string
}

export function sanitizeExportFilename(name: string, ext: NoteExportFormat): string {
  const base = (name || 'notes')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64)
  return `${base || 'notes'}.${ext}`
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/_(.+?)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
}

function parseNotesToBlocks(documentTitle: string, notes: ExportableNote[]): FormattedBlock[] {
  const blocks: FormattedBlock[] = [
    { kind: 'h1', text: documentTitle || 'Learn&Test Notes' },
    { kind: 'body', text: `Exported on ${new Date().toLocaleString()}` },
    { kind: 'spacer', text: '' }
  ]

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i]
    if (notes.length > 1 || note.title !== documentTitle) {
      blocks.push({ kind: 'h2', text: note.title || 'Untitled Note' })
    }
    if (note.updatedAt) {
      const d = new Date(note.updatedAt)
      if (!Number.isNaN(d.getTime())) {
        blocks.push({ kind: 'body', text: `Last updated: ${d.toLocaleString()}` })
      }
    }
    blocks.push({ kind: 'spacer', text: '' })

    const lines = (note.content || '').replace(/\r\n/g, '\n').split('\n')
    let inCode = false
    for (const rawLine of lines) {
      const trimmed = rawLine.trim()
      if (trimmed.startsWith('```')) {
        inCode = !inCode
        blocks.push({ kind: 'spacer', text: '' })
        continue
      }
      if (inCode) {
        blocks.push({ kind: 'code', text: rawLine })
        continue
      }
      if (!trimmed) {
        blocks.push({ kind: 'spacer', text: '' })
        continue
      }
      if (trimmed.startsWith('### ')) {
        blocks.push({ kind: 'h3', text: stripInlineMarkdown(trimmed.slice(4)) })
      } else if (trimmed.startsWith('## ')) {
        blocks.push({ kind: 'h2', text: stripInlineMarkdown(trimmed.slice(3)) })
      } else if (trimmed.startsWith('# ')) {
        blocks.push({ kind: 'h1', text: stripInlineMarkdown(trimmed.slice(2)) })
      } else if (trimmed.startsWith('> ')) {
        blocks.push({ kind: 'quote', text: stripInlineMarkdown(trimmed.slice(2)) })
      } else if (/^[-*+]\s+/.test(trimmed)) {
        blocks.push({ kind: 'bullet', text: stripInlineMarkdown(trimmed.replace(/^[-*+]\s+/, '')) })
      } else if (/^\d+\.\s+/.test(trimmed)) {
        blocks.push({ kind: 'bullet', text: stripInlineMarkdown(trimmed) })
      } else {
        blocks.push({ kind: 'body', text: stripInlineMarkdown(trimmed) })
      }
    }

    if (i < notes.length - 1) {
      blocks.push({ kind: 'spacer', text: '' })
      blocks.push({ kind: 'body', text: '------------------------------------------------------------' })
      blocks.push({ kind: 'spacer', text: '' })
    }
  }

  return blocks
}

/**
 * Plain-text (.txt) exporter.
 */
export function exportNotesToTxt(documentTitle: string, notes: ExportableNote[]): Buffer {
  const blocks = parseNotesToBlocks(documentTitle, notes)
  const out: string[] = []
  for (const b of blocks) {
    switch (b.kind) {
      case 'h1':
        out.push(b.text.toUpperCase())
        out.push('='.repeat(Math.min(60, Math.max(12, b.text.length))))
        break
      case 'h2':
        out.push(b.text)
        out.push('-'.repeat(Math.min(50, Math.max(8, b.text.length))))
        break
      case 'h3':
        out.push(`### ${b.text}`)
        break
      case 'quote':
        out.push(`  | ${b.text}`)
        break
      case 'bullet':
        out.push(`  • ${b.text}`)
        break
      case 'code':
        out.push(`    ${b.text}`)
        break
      case 'spacer':
        out.push('')
        break
      default:
        out.push(b.text)
    }
  }
  return Buffer.from(out.join('\n').trimEnd() + '\n', 'utf8')
}

function pdfEscapeText(input: string): string {
  // Replace common Unicode punctuation with clean ASCII/WinAnsi equivalents for Type1 Helvetica
  const normalized = input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/\t/g, '  ')
    .replace(/[^\x20-\x7E]/g, '?')
  return normalized.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

function wrapText(text: string, maxChars: number): string[] {
  if (!text) return ['']
  const words = text.split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    if (!current) {
      if (word.length <= maxChars) {
        current = word
      } else {
        for (let i = 0; i < word.length; i += maxChars) {
          lines.push(word.slice(i, i + maxChars))
        }
      }
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word
    } else {
      lines.push(current)
      if (word.length <= maxChars) {
        current = word
      } else {
        current = ''
        for (let i = 0; i < word.length; i += maxChars) {
          lines.push(word.slice(i, i + maxChars))
        }
      }
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : ['']
}

/**
 * Valid multi-page PDF 1.4 exporter using standard Type1 fonts (zero native deps).
 * Uses A4 page size (595 x 842 pt).
 */
export function exportNotesToPdf(documentTitle: string, notes: ExportableNote[]): Buffer {
  const PAGE_W = 595
  const PAGE_H = 842
  const MARGIN_X = 50
  const TOP_Y = 792
  const BOTTOM_Y = 56
  const CONTENT_W = PAGE_W - MARGIN_X * 2

  const blocks = parseNotesToBlocks(documentTitle, notes)
  const pages: string[][] = []
  let cmds: string[] = []
  let y = TOP_Y

  const newPage = () => {
    if (cmds.length > 0) pages.push(cmds)
    cmds = []
    y = TOP_Y
  }

  const ensureSpace = (needed: number) => {
    if (y - needed < BOTTOM_Y) {
      newPage()
    }
  }

  const drawText = (
    text: string,
    x: number,
    fontKey: 'F1' | 'F2' | 'F3',
    fontSize: number,
    rgb: [number, number, number]
  ) => {
    const [r, g, b] = rgb
    cmds.push(
      `BT /${fontKey} ${fontSize} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${pdfEscapeText(text)}) Tj ET`
    )
  }

  for (const block of blocks) {
    if (block.kind === 'spacer') {
      y -= 8
      if (y < BOTTOM_Y) newPage()
      continue
    }

    let fontKey: 'F1' | 'F2' | 'F3' = 'F1'
    let fontSize = 10.5
    let leading = 15
    let indent = 0
    let rgb: [number, number, number] = [0.14, 0.16, 0.19]
    let prefix = ''

    switch (block.kind) {
      case 'h1':
        fontKey = 'F2'
        fontSize = 18
        leading = 24
        rgb = [0.05, 0.34, 0.25] // emerald ink
        ensureSpace(34)
        y -= 4
        break
      case 'h2':
        fontKey = 'F2'
        fontSize = 14
        leading = 19
        rgb = [0.09, 0.11, 0.14]
        ensureSpace(28)
        y -= 6
        break
      case 'h3':
        fontKey = 'F2'
        fontSize = 12
        leading = 16
        rgb = [0.12, 0.16, 0.2]
        ensureSpace(22)
        y -= 4
        break
      case 'quote':
        indent = 16
        rgb = [0.3, 0.34, 0.38]
        prefix = '| '
        break
      case 'bullet':
        indent = 14
        prefix = '* '
        break
      case 'code':
        fontKey = 'F3'
        fontSize = 9
        leading = 13
        indent = 10
        rgb = [0.15, 0.2, 0.24]
        break
      default:
        break
    }

    const avgCharWidth = fontKey === 'F3' ? fontSize * 0.6 : fontSize * 0.51
    const maxChars = Math.max(24, Math.floor((CONTENT_W - indent) / avgCharWidth))
    const wrapped = wrapText(prefix + block.text, maxChars)
    for (const line of wrapped) {
      ensureSpace(leading)
      drawText(line, MARGIN_X + indent, fontKey, fontSize, rgb)
      y -= leading
    }
    if (block.kind === 'h1') {
      ensureSpace(10)
      cmds.push(`0.05 0.34 0.25 RG 1.2 w ${MARGIN_X} ${(y + 4).toFixed(1)} m ${(PAGE_W - MARGIN_X).toFixed(1)} ${(y + 4).toFixed(1)} l S`)
      y -= 8
    }
  }

  if (cmds.length > 0 || pages.length === 0) {
    pages.push(cmds)
  }

  // Add page numbers footer
  pages.forEach((pageCmds, idx) => {
    const label = `Learn&Test  |  Page ${idx + 1} of ${pages.length}`
    pageCmds.push(
      `BT /F1 8.5 Tf 0.45 0.48 0.52 rg 1 0 0 1 ${MARGIN_X} 28 Tm (${pdfEscapeText(label)}) Tj ET`
    )
  })

  // Build PDF object table:
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, 5: F3 Courier
  // Then for each page i: (6 + 2*i) Page, (7 + 2*i) Content stream
  const objects: string[] = []
  const pageObjNums: number[] = []

  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'
  objects[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>'

  pages.forEach((pageCmds, idx) => {
    const pageNum = 6 + idx * 2
    const contentNum = pageNum + 1
    pageObjNums.push(pageNum)
    const stream = pageCmds.join('\n')
    const streamBytes = Buffer.byteLength(stream, 'utf8')
    objects[pageNum] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentNum} 0 R >>`
    objects[contentNum] = `<< /Length ${streamBytes} >>\nstream\n${stream}\nendstream`
  })

  objects[2] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>`

  const chunks: Buffer[] = []
  const offsets: number[] = [0]
  let cursor = 0
  const push = (str: string) => {
    const buf = Buffer.from(str, 'utf8')
    chunks.push(buf)
    cursor += buf.length
  }

  push('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n')
  const totalObjs = objects.length - 1
  for (let i = 1; i <= totalObjs; i++) {
    offsets[i] = cursor
    push(`${i} 0 obj\n${objects[i]}\nendobj\n`)
  }

  const xrefStart = cursor
  push(`xref\n0 ${totalObjs + 1}\n`)
  push('0000000000 65535 f \n')
  for (let i = 1; i <= totalObjs; i++) {
    push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  push(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  )

  return Buffer.concat(chunks)
}

function xmlEscape(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

// CRC-32 for standard ZIP entries
const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c >>> 0
  }
  return table
})()

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function buildZip(entries: Array<{ name: string; content: Buffer }>): Buffer {
  const localParts: Buffer[] = []
  const centralParts: Buffer[] = []
  let offset = 0

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8')
    const raw = entry.content
    const compressed = zlib.deflateRawSync(raw)
    const crc = crc32(raw)

    // Local file header
    const localHeader = Buffer.alloc(30 + nameBuf.length)
    localHeader.writeUInt32LE(0x04034b50, 0) // signature
    localHeader.writeUInt16LE(20, 4) // version needed
    localHeader.writeUInt16LE(0, 6) // flags
    localHeader.writeUInt16LE(8, 8) // method: deflate
    localHeader.writeUInt16LE(0, 10) // mod time
    localHeader.writeUInt16LE(0x5421, 12) // mod date
    localHeader.writeUInt32LE(crc, 14)
    localHeader.writeUInt32LE(compressed.length, 18)
    localHeader.writeUInt32LE(raw.length, 22)
    localHeader.writeUInt16LE(nameBuf.length, 26)
    localHeader.writeUInt16LE(0, 28) // extra length
    nameBuf.copy(localHeader, 30)

    localParts.push(localHeader, compressed)

    // Central directory header
    const central = Buffer.alloc(46 + nameBuf.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4) // version made by
    central.writeUInt16LE(20, 6) // version needed
    central.writeUInt16LE(0, 8) // flags
    central.writeUInt16LE(8, 10) // deflate
    central.writeUInt16LE(0, 12)
    central.writeUInt16LE(0x5421, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(compressed.length, 20)
    central.writeUInt32LE(raw.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt16LE(0, 30) // extra length
    central.writeUInt16LE(0, 32) // comment length
    central.writeUInt16LE(0, 34) // disk number
    central.writeUInt16LE(0, 36) // internal attrs
    central.writeUInt32LE(0, 38) // external attrs
    central.writeUInt32LE(offset, 42)
    nameBuf.copy(central, 46)
    centralParts.push(central)

    offset += localHeader.length + compressed.length
  }

  const centralBuf = Buffer.concat(centralParts)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralBuf.length, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)

  return Buffer.concat([...localParts, centralBuf, eocd])
}

/**
 * Valid Office Open XML (.docx) exporter (zero external deps).
 */
export function exportNotesToDocx(documentTitle: string, notes: ExportableNote[]): Buffer {
  const blocks = parseNotesToBlocks(documentTitle, notes)
  const paragraphs = blocks.map((b) => {
    if (b.kind === 'spacer') {
      return '<w:p/>'
    }
    const escaped = xmlEscape(b.text)
    switch (b.kind) {
      case 'h1':
        return `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="0F5940"/><w:sz w:val="36"/></w:rPr><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`
      case 'h2':
        return `<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`
      case 'h3':
        return `<w:p><w:pPr><w:pStyle w:val="Heading3"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`
      case 'quote':
        return `<w:p><w:pPr><w:ind w:left="480"/></w:pPr><w:r><w:rPr><w:i/><w:color w:val="4B5563"/></w:rPr><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`
      case 'bullet':
        return `<w:p><w:pPr><w:ind w:left="420"/></w:pPr><w:r><w:t xml:space="preserve">&#x2022; ${escaped}</w:t></w:r></w:p>`
      case 'code':
        return `<w:p><w:pPr><w:ind w:left="360"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`
      default:
        return `<w:p><w:r><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`
    }
  })

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/></w:style>
</w:styles>`

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.join('\n    ')}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/></w:sectPr>
  </w:body>
</w:document>`

  return buildZip([
    { name: '[Content_Types].xml', content: Buffer.from(contentTypes, 'utf8') },
    { name: '_rels/.rels', content: Buffer.from(rels, 'utf8') },
    { name: 'word/_rels/document.xml.rels', content: Buffer.from(docRels, 'utf8') },
    { name: 'word/styles.xml', content: Buffer.from(styles, 'utf8') },
    { name: 'word/document.xml', content: Buffer.from(documentXml, 'utf8') }
  ])
}

export function exportNotesBuffer(
  documentTitle: string,
  notes: ExportableNote[],
  format: NoteExportFormat
): { buffer: Buffer; filename: string } {
  const filename = sanitizeExportFilename(documentTitle, format)
  if (format === 'txt') {
    return { buffer: exportNotesToTxt(documentTitle, notes), filename }
  }
  if (format === 'pdf') {
    return { buffer: exportNotesToPdf(documentTitle, notes), filename }
  }
  return { buffer: exportNotesToDocx(documentTitle, notes), filename }
}
