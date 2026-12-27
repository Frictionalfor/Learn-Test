package com.learntest.app.data

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import com.learntest.app.domain.StudyNote
import java.io.ByteArrayOutputStream
import java.text.DateFormat
import java.util.Date
import java.util.Locale
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

enum class NoteExportFormat(val ext: String, val label: String, val mimeType: String) {
    PDF("pdf", "PDF", "application/pdf"),
    DOCX("docx", "DOCX", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    TXT("txt", "TXT", "text/plain")
}

object NoteExporter {

    private enum class BlockKind { H1, H2, H3, QUOTE, BULLET, CODE, BODY, SPACER }
    private data class Block(val kind: BlockKind, val text: String)

    fun sanitizeFilename(name: String, format: NoteExportFormat): String {
        val clean = name.lowercase(Locale.US)
            .replace(Regex("[^a-z0-9]+"), "_")
            .trim('_')
            .take(64)
            .ifBlank { "notes" }
        return "$clean.${format.ext}"
    }

    private fun stripInlineMarkdown(text: String): String = text
        .replace(Regex("\\*\\*(.+?)\\*\\*"), "$1")
        .replace(Regex("__(.+?)__"), "$1")
        .replace(Regex("\\*(.+?)\\*"), "$1")
        .replace(Regex("_(.+?)_"), "$1")
        .replace(Regex("`([^`]+)`"), "$1")
        .replace(Regex("\\[([^\\]]+)]\\(([^)]+)\\)"), "$1 ($2)")

    private fun parseNotes(documentTitle: String, notes: List<StudyNote>): List<Block> {
        val blocks = mutableListOf(
            Block(BlockKind.H1, documentTitle.ifBlank { "Learn&Test Notes" }),
            Block(BlockKind.BODY, "Exported on ${DateFormat.getDateTimeInstance().format(Date())}"),
            Block(BlockKind.SPACER, "")
        )
        notes.forEachIndexed { idx, note ->
            if (notes.size > 1 || note.title != documentTitle) {
                blocks.add(Block(BlockKind.H2, note.title.ifBlank { "Untitled Note" }))
            }
            if (note.updatedAt > 0L) {
                blocks.add(
                    Block(
                        BlockKind.BODY,
                        "Last updated: ${DateFormat.getDateTimeInstance().format(Date(note.updatedAt))}"
                    )
                )
            }
            blocks.add(Block(BlockKind.SPACER, ""))

            var inCode = false
            note.content.replace("\r\n", "\n").split("\n").forEach { raw ->
                val trimmed = raw.trim()
                if (trimmed.startsWith("```")) {
                    inCode = !inCode
                    blocks.add(Block(BlockKind.SPACER, ""))
                    return@forEach
                }
                when {
                    inCode -> blocks.add(Block(BlockKind.CODE, raw))
                    trimmed.isEmpty() -> blocks.add(Block(BlockKind.SPACER, ""))
                    trimmed.startsWith("### ") -> blocks.add(Block(BlockKind.H3, stripInlineMarkdown(trimmed.drop(4))))
                    trimmed.startsWith("## ") -> blocks.add(Block(BlockKind.H2, stripInlineMarkdown(trimmed.drop(3))))
                    trimmed.startsWith("# ") -> blocks.add(Block(BlockKind.H1, stripInlineMarkdown(trimmed.drop(2))))
                    trimmed.startsWith("> ") -> blocks.add(Block(BlockKind.QUOTE, stripInlineMarkdown(trimmed.drop(2))))
                    Regex("^[-*+]\\s+").containsMatchIn(trimmed) ->
                        blocks.add(Block(BlockKind.BULLET, stripInlineMarkdown(trimmed.replace(Regex("^[-*+]\\s+"), ""))))
                    else -> blocks.add(Block(BlockKind.BODY, stripInlineMarkdown(trimmed)))
                }
            }

            if (idx < notes.lastIndex) {
                blocks.add(Block(BlockKind.SPACER, ""))
                blocks.add(Block(BlockKind.BODY, "------------------------------------------------------------"))
                blocks.add(Block(BlockKind.SPACER, ""))
            }
        }
        return blocks
    }

    fun exportToTxt(documentTitle: String, notes: List<StudyNote>): ByteArray {
        val sb = StringBuilder()
        parseNotes(documentTitle, notes).forEach { b ->
            when (b.kind) {
                BlockKind.H1 -> {
                    sb.appendLine(b.text.uppercase(Locale.US))
                    sb.appendLine("=".repeat(b.text.length.coerceIn(12, 60)))
                }
                BlockKind.H2 -> {
                    sb.appendLine(b.text)
                    sb.appendLine("-".repeat(b.text.length.coerceIn(8, 50)))
                }
                BlockKind.H3 -> sb.appendLine("### ${b.text}")
                BlockKind.QUOTE -> sb.appendLine("  | ${b.text}")
                BlockKind.BULLET -> sb.appendLine("  • ${b.text}")
                BlockKind.CODE -> sb.appendLine("    ${b.text}")
                BlockKind.SPACER -> sb.appendLine()
                BlockKind.BODY -> sb.appendLine(b.text)
            }
        }
        return sb.toString().trimEnd().plus("\n").toByteArray(Charsets.UTF_8)
    }

    private fun xmlEscape(s: String): String = s
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
        .replace("'", "&apos;")

    /**
     * Generates a valid Office Open XML (.docx) archive matching Desktop's structure.
     */
    fun exportToDocx(documentTitle: String, notes: List<StudyNote>): ByteArray {
        val paragraphs = parseNotes(documentTitle, notes).joinToString("\n    ") { b ->
            val esc = xmlEscape(b.text)
            when (b.kind) {
                BlockKind.SPACER -> "<w:p/>"
                BlockKind.H1 ->
                    """<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="0F5940"/><w:sz w:val="36"/></w:rPr><w:t xml:space="preserve">$esc</w:t></w:r></w:p>"""
                BlockKind.H2 ->
                    """<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t xml:space="preserve">$esc</w:t></w:r></w:p>"""
                BlockKind.H3 ->
                    """<w:p><w:pPr><w:pStyle w:val="Heading3"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">$esc</w:t></w:r></w:p>"""
                BlockKind.QUOTE ->
                    """<w:p><w:pPr><w:ind w:left="480"/></w:pPr><w:r><w:rPr><w:i/><w:color w:val="4B5563"/></w:rPr><w:t xml:space="preserve">$esc</w:t></w:r></w:p>"""
                BlockKind.BULLET ->
                    """<w:p><w:pPr><w:ind w:left="420"/></w:pPr><w:r><w:t xml:space="preserve">&#x2022; $esc</w:t></w:r></w:p>"""
                BlockKind.CODE ->
                    """<w:p><w:pPr><w:ind w:left="360"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">$esc</w:t></w:r></w:p>"""
                BlockKind.BODY ->
                    """<w:p><w:r><w:t xml:space="preserve">$esc</w:t></w:r></w:p>"""
            }
        }

        val contentTypes = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>"""

        val rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"""

        val docRels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>"""

        val styles = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/></w:style>
</w:styles>"""

        val docXml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    $paragraphs
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/></w:sectPr>
  </w:body>
</w:document>"""

        val baos = ByteArrayOutputStream()
        ZipOutputStream(baos).use { zos ->
            listOf(
                "[Content_Types].xml" to contentTypes,
                "_rels/.rels" to rels,
                "word/_rels/document.xml.rels" to docRels,
                "word/styles.xml" to styles,
                "word/document.xml" to docXml
            ).forEach { (name, body) ->
                zos.putNextEntry(ZipEntry(name))
                zos.write(body.toByteArray(Charsets.UTF_8))
                zos.closeEntry()
            }
        }
        return baos.toByteArray()
    }

    /**
     * Generates a valid multi-page A4 PDF using Android PdfDocument.
     */
    fun exportToPdf(documentTitle: String, notes: List<StudyNote>): ByteArray {
        val pageW = 595
        val pageH = 842
        val marginX = 48f
        val topY = 56f
        val bottomY = pageH - 54f
        val contentW = pageW - marginX * 2

        val pdf = PdfDocument()
        val blocks = parseNotes(documentTitle, notes)
        var pageNumber = 1
        var page = pdf.startPage(PdfDocument.PageInfo.Builder(pageW, pageH, pageNumber).create())
        var canvas: Canvas = page.canvas
        var y = topY

        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val rulePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(13, 87, 64)
            strokeWidth = 1.2f
        }
        val footerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(110, 118, 128)
            textSize = 8.5f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
        }

        fun finishPage() {
            canvas.drawText("Learn&Test  |  Page $pageNumber", marginX, (pageH - 26).toFloat(), footerPaint)
            pdf.finishPage(page)
        }

        fun nextPage() {
            finishPage()
            pageNumber++
            page = pdf.startPage(PdfDocument.PageInfo.Builder(pageW, pageH, pageNumber).create())
            canvas = page.canvas
            y = topY
        }

        fun wrapLines(text: String, maxWidth: Float, p: Paint): List<String> {
            if (text.isBlank()) return listOf("")
            val words = text.split(Regex("\\s+"))
            val out = mutableListOf<String>()
            var line = ""
            for (word in words) {
                val candidate = if (line.isEmpty()) word else "$line $word"
                if (p.measureText(candidate) <= maxWidth) {
                    line = candidate
                } else {
                    if (line.isNotEmpty()) out.add(line)
                    line = word
                }
            }
            if (line.isNotEmpty()) out.add(line)
            return out
        }

        for (b in blocks) {
            if (b.kind == BlockKind.SPACER) {
                y += 8f
                if (y > bottomY) nextPage()
                continue
            }
            var indent = 0f
            var leading = 15f
            var text = b.text
            when (b.kind) {
                BlockKind.H1 -> {
                    paint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
                    paint.textSize = 18f
                    paint.color = Color.rgb(13, 87, 64)
                    leading = 24f
                    if (y + 34f > bottomY) nextPage()
                }
                BlockKind.H2 -> {
                    paint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
                    paint.textSize = 14f
                    paint.color = Color.rgb(22, 28, 36)
                    leading = 19f
                    if (y + 28f > bottomY) nextPage()
                    y += 4f
                }
                BlockKind.H3 -> {
                    paint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
                    paint.textSize = 12f
                    paint.color = Color.rgb(32, 40, 50)
                    leading = 16f
                    if (y + 22f > bottomY) nextPage()
                    y += 2f
                }
                BlockKind.QUOTE -> {
                    paint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.ITALIC)
                    paint.textSize = 10.5f
                    paint.color = Color.rgb(75, 85, 99)
                    indent = 16f
                    text = "| $text"
                }
                BlockKind.BULLET -> {
                    paint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
                    paint.textSize = 10.5f
                    paint.color = Color.rgb(36, 42, 50)
                    indent = 14f
                    text = "• $text"
                }
                BlockKind.CODE -> {
                    paint.typeface = Typeface.MONOSPACE
                    paint.textSize = 9f
                    paint.color = Color.rgb(38, 52, 62)
                    leading = 13f
                    indent = 10f
                }
                BlockKind.BODY -> {
                    paint.typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
                    paint.textSize = 10.5f
                    paint.color = Color.rgb(36, 42, 50)
                }
                BlockKind.SPACER -> Unit
            }

            val lines = wrapLines(text, contentW - indent, paint)
            for (ln in lines) {
                if (y + leading > bottomY) nextPage()
                canvas.drawText(ln, marginX + indent, y + paint.textSize, paint)
                y += leading
            }
            if (b.kind == BlockKind.H1) {
                canvas.drawLine(marginX, y + 3f, pageW - marginX, y + 3f, rulePaint)
                y += 10f
            }
        }

        finishPage()
        val out = ByteArrayOutputStream()
        pdf.writeTo(out)
        pdf.close()
        return out.toByteArray()
    }

    fun export(documentTitle: String, notes: List<StudyNote>, format: NoteExportFormat): ByteArray =
        when (format) {
            NoteExportFormat.TXT -> exportToTxt(documentTitle, notes)
            NoteExportFormat.DOCX -> exportToDocx(documentTitle, notes)
            NoteExportFormat.PDF -> exportToPdf(documentTitle, notes)
        }
}
