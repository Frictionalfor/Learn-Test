package com.learntest.app.data

import android.content.Context
import android.util.Xml
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.text.PDFTextStripper
import org.xmlpull.v1.XmlPullParser
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.util.zip.ZipInputStream

/**
 * Extracts untrusted text from PDF, DOCX, Markdown, and plain-text documents offline.
 * Enforces strict size caps against malformed files and zip bombs.
 */
object DocumentParser {

    private const val MAX_EXTRACTED_CHARS = 2_000_000
    private const val MAX_DOCX_XML_BYTES = 8 * 1024 * 1024

    @Volatile
    private var pdfBoxInitialized = false

    fun extractText(context: Context, fileName: String, inputStream: InputStream): String {
        val ext = fileName.substringAfterLast('.', "txt").lowercase()
        val raw = when (ext) {
            "pdf" -> extractPdf(context, inputStream)
            "docx" -> extractDocx(inputStream)
            else -> inputStream.bufferedReader(Charsets.UTF_8).use { reader ->
                val buffer = CharArray(8192)
                val sb = StringBuilder()
                while (true) {
                    val read = reader.read(buffer)
                    if (read <= 0) break
                    if (sb.length + read > MAX_EXTRACTED_CHARS) {
                        error("Document exceeds the 2 MB text extraction limit.")
                    }
                    sb.append(buffer, 0, read)
                }
                sb.toString()
            }
        }
        if (raw.length > MAX_EXTRACTED_CHARS) {
            error("Extracted text exceeds the 2 MB limit.")
        }
        return raw.trim()
    }

    private fun extractPdf(context: Context, inputStream: InputStream): String {
        ensurePdfBox(context)
        PDDocument.load(inputStream).use { doc ->
            if (doc.isEncrypted) {
                error("Encrypted PDFs are not supported yet.")
            }
            val stripper = PDFTextStripper()
            val out = StringBuilder()
            val pages = doc.numberOfPages
            for (page in 1..pages) {
                stripper.startPage = page
                stripper.endPage = page
                val pageText = stripper.getText(doc).trim()
                if (pageText.isNotEmpty()) {
                    out.append("[Page ").append(page).append("]\n")
                    out.append(pageText).append("\n\n")
                }
                if (out.length > MAX_EXTRACTED_CHARS) {
                    error("Extracted PDF text exceeds the 2 MB limit.")
                }
            }
            return out.toString()
        }
    }

    private fun extractDocx(inputStream: InputStream): String {
        var xmlBytes: ByteArray? = null
        ZipInputStream(inputStream).use { zip ->
            while (true) {
                val entry = zip.nextEntry ?: break
                if (entry.name == "word/document.xml") {
                    val out = ByteArrayOutputStream()
                    val buf = ByteArray(8192)
                    var total = 0
                    while (true) {
                        val read = zip.read(buf)
                        if (read <= 0) break
                        total += read
                        if (total > MAX_DOCX_XML_BYTES) {
                            error("DOCX XML exceeds safe decompression limit.")
                        }
                        out.write(buf, 0, read)
                    }
                    xmlBytes = out.toByteArray()
                    break
                }
                zip.closeEntry()
            }
        }
        val bytes = xmlBytes ?: error("Invalid DOCX: missing word/document.xml")
        return parseDocxXml(bytes.inputStream())
    }

    /**
     * Pure parser helper usable from unit tests with any XML stream.
     */
    fun parseDocxXml(xmlStream: InputStream): String {
        val parser = Xml.newPullParser()
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false)
        parser.setInput(xmlStream, "UTF-8")
        val sb = StringBuilder()
        var inText = false
        var event = parser.eventType
        while (event != XmlPullParser.END_DOCUMENT) {
            when (event) {
                XmlPullParser.START_TAG -> when (parser.name) {
                    "w:t", "t" -> inText = true
                    "w:tab", "tab" -> sb.append('\t')
                    "w:br", "br" -> sb.append('\n')
                }
                XmlPullParser.TEXT -> if (inText) sb.append(parser.text)
                XmlPullParser.END_TAG -> when (parser.name) {
                    "w:t", "t" -> inText = false
                    "w:p", "p" -> if (sb.isNotEmpty() && sb.last() != '\n') sb.append('\n')
                }
            }
            if (sb.length > MAX_EXTRACTED_CHARS) {
                error("Extracted DOCX text exceeds the 2 MB limit.")
            }
            event = parser.next()
        }
        return sb.toString().trim()
    }

    private fun ensurePdfBox(context: Context) {
        if (!pdfBoxInitialized) {
            synchronized(this) {
                if (!pdfBoxInitialized) {
                    PDFBoxResourceLoader.init(context.applicationContext)
                    pdfBoxInitialized = true
                }
            }
        }
    }
}
