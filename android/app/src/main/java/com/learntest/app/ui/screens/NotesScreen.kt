package com.learntest.app.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.learntest.app.data.NoteExportFormat
import com.learntest.app.data.NoteExporter
import com.learntest.app.domain.StudyNote
import com.learntest.app.ui.components.SafeMarkdown
import com.learntest.app.ui.components.TextTabStrip

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NotesScreen(
    notes: List<StudyNote>,
    onSaveNote: (String?, String, String) -> Unit,
    onDeleteNote: (String) -> Unit,
    onExportNotes: (Uri, NoteExportFormat, StudyNote?) -> Unit
) {
    var editingNote by remember { mutableStateOf<StudyNote?>(null) }
    var showEditor by remember { mutableStateOf(false) }
    var showExportAllMenu by remember { mutableStateOf(false) }
    var pendingFormat by remember { mutableStateOf(NoteExportFormat.PDF) }
    var pendingSingleNote by remember { mutableStateOf<StudyNote?>(null) }

    val pdfLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument(NoteExportFormat.PDF.mimeType)
    ) { uri -> if (uri != null) onExportNotes(uri, NoteExportFormat.PDF, pendingSingleNote) }
    val docxLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument(NoteExportFormat.DOCX.mimeType)
    ) { uri -> if (uri != null) onExportNotes(uri, NoteExportFormat.DOCX, pendingSingleNote) }
    val txtLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument(NoteExportFormat.TXT.mimeType)
    ) { uri -> if (uri != null) onExportNotes(uri, NoteExportFormat.TXT, pendingSingleNote) }

    fun launchExport(format: NoteExportFormat, singleNote: StudyNote?) {
        pendingFormat = format
        pendingSingleNote = singleNote
        val name = NoteExporter.sanitizeFilename(singleNote?.title ?: "study_notes", format)
        when (format) {
            NoteExportFormat.PDF -> pdfLauncher.launch(name)
            NoteExportFormat.DOCX -> docxLauncher.launch(name)
            NoteExportFormat.TXT -> txtLauncher.launch(name)
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 24.dp)
    ) {
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 18.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Bottom
            ) {
                Column {
                    Text("Notes", style = MaterialTheme.typography.headlineSmall)
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = "${notes.size} ${if (notes.size == 1) "note" else "notes"}",
                        style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (notes.isNotEmpty()) {
                        Box {
                            TextButton(onClick = { showExportAllMenu = true }) {
                                Text("Export")
                            }
                            DropdownMenu(
                                expanded = showExportAllMenu,
                                onDismissRequest = { showExportAllMenu = false }
                            ) {
                                NoteExportFormat.entries.forEach { fmt ->
                                    DropdownMenuItem(
                                        text = { Text("Export all as ${fmt.label}") },
                                        onClick = {
                                            showExportAllMenu = false
                                            launchExport(fmt, null)
                                        }
                                    )
                                }
                            }
                        }
                    }
                    TextButton(
                        onClick = {
                            editingNote = null
                            showEditor = true
                        }
                    ) {
                        Text("New note")
                    }
                }
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        }

        if (notes.isEmpty()) {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp, vertical = 44.dp)
                ) {
                    Text("No notes yet", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        "Write Markdown notes here or save summaries from the Study tab. Raw HTML is never executed.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            items(notes, key = { it.id }) { note ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            editingNote = note
                            showEditor = true
                        }
                        .padding(start = 20.dp, end = 8.dp, top = 16.dp, bottom = 16.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = note.title,
                            style = MaterialTheme.typography.titleMedium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        IconButton(
                            onClick = { onDeleteNote(note.id) },
                            modifier = Modifier.size(32.dp)
                        ) {
                            Icon(
                                Icons.Outlined.DeleteOutline,
                                contentDescription = "Delete ${note.title}",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(19.dp)
                            )
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    SafeMarkdown(
                        markdown = note.content.lines().take(6).joinToString("\n"),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(end = 12.dp)
                    )
                }
                HorizontalDivider(
                    modifier = Modifier.padding(horizontal = 20.dp),
                    color = MaterialTheme.colorScheme.outlineVariant
                )
            }
        }
    }

    if (showEditor) {
        var title by remember(editingNote) { mutableStateOf(editingNote?.title.orEmpty()) }
        var body by remember(editingNote) { mutableStateOf(editingNote?.content.orEmpty()) }
        var mode by remember { mutableStateOf(0) }

        ModalBottomSheet(
            onDismissRequest = { showEditor = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(bottom = 28.dp)
            ) {
                Text(
                    text = if (editingNote == null) "New note" else "Edit note",
                    style = MaterialTheme.typography.titleLarge,
                    modifier = Modifier.padding(horizontal = 20.dp)
                )
                Spacer(Modifier.height(6.dp))
                TextTabStrip(
                    options = listOf("Write", "Preview"),
                    selectedIndex = mode,
                    onSelect = { mode = it }
                )
                Column(
                    modifier = Modifier.padding(horizontal = 20.dp, vertical = 14.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    OutlinedTextField(
                        value = title,
                        onValueChange = { title = it },
                        label = { Text("Title") },
                        singleLine = true,
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (mode == 1) {
                        SafeMarkdown(
                            markdown = body.ifBlank { "*Nothing to preview yet.*" },
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 8.dp)
                        )
                    } else {
                        OutlinedTextField(
                            value = body,
                            onValueChange = { body = it },
                            label = { Text("Markdown") },
                            minLines = 8,
                            maxLines = 15,
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    Button(
                        onClick = {
                            onSaveNote(editingNote?.id, title, body)
                            showEditor = false
                        },
                        enabled = title.isNotBlank() || body.isNotBlank(),
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) {
                        Text("Save note")
                    }
                    if (editingNote != null) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            NoteExportFormat.entries.forEach { fmt ->
                                OutlinedButton(
                                    onClick = {
                                        val noteCopy = editingNote!!.copy(
                                            title = title.ifBlank { editingNote!!.title },
                                            content = body
                                        )
                                        launchExport(fmt, noteCopy)
                                    },
                                    shape = RoundedCornerShape(8.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text(fmt.label)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
