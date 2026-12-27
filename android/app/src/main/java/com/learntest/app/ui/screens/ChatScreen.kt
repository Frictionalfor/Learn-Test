package com.learntest.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Send
import androidx.compose.material.icons.outlined.DeleteSweep
import androidx.compose.material.icons.outlined.Stop
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.learntest.app.domain.AIConfig
import com.learntest.app.domain.AIProviderType
import com.learntest.app.domain.ChatCitation
import com.learntest.app.domain.ChatMessage
import com.learntest.app.ui.components.InlineTag
import com.learntest.app.ui.components.SafeMarkdown
import com.learntest.app.ui.theme.BrandColors

@Composable
fun ChatScreen(
    messages: List<ChatMessage>,
    streamingDraft: String,
    streamingModelLabel: String,
    aiConfig: AIConfig,
    isSending: Boolean,
    onSend: (String) -> Unit,
    onStop: () -> Unit,
    onClear: () -> Unit,
    onSwitchProvider: (AIProviderType, String) -> Unit,
    onOpenSettings: () -> Unit
) {
    var draft by remember { mutableStateOf("") }
    var inspectedCitation by remember { mutableStateOf<ChatCitation?>(null) }
    var showModelMenu by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .imePadding()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Box {
                Text(
                    text = "${aiConfig.providerType.shortName} · ${aiConfig.model}  ▾",
                    style = MaterialTheme.typography.labelLarge,
                    color = if (aiConfig.hasActiveKey) MaterialTheme.colorScheme.onBackground else BrandColors.Amber,
                    modifier = Modifier.clickable { showModelMenu = true }
                )
                DropdownMenu(expanded = showModelMenu, onDismissRequest = { showModelMenu = false }) {
                    aiConfig.configuredProviders.forEach { type ->
                        DropdownMenuItem(
                            text = { Text("${type.label} (${type.defaultModel})") },
                            onClick = {
                                onSwitchProvider(type, type.defaultModel)
                                showModelMenu = false
                            }
                        )
                    }
                    DropdownMenuItem(
                        text = { Text("Manage API keys…") },
                        onClick = {
                            showModelMenu = false
                            onOpenSettings()
                        }
                    )
                }
            }
            if (messages.isNotEmpty()) {
                IconButton(onClick = onClear, modifier = Modifier.size(30.dp)) {
                    Icon(
                        Icons.Outlined.DeleteSweep,
                        contentDescription = "Clear conversation",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(19.dp)
                    )
                }
            }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

        LazyColumn(
            modifier = Modifier.weight(1f),
            contentPadding = PaddingValues(horizontal = 20.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            if (!aiConfig.hasActiveKey && messages.isEmpty()) {
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 24.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("Add an API key to chat", style = MaterialTheme.typography.titleLarge)
                        Text(
                            text = "Use your own Gemini, OpenAI, Claude, OpenRouter, or custom HTTPS endpoint. Keys are stored encrypted in Android Keystore.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(Modifier.height(4.dp))
                        Button(onClick = onOpenSettings, shape = RoundedCornerShape(8.dp)) {
                            Text("Configure API key")
                        }
                    }
                }
            } else if (messages.isEmpty() && !isSending) {
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 24.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text("Ask about your sources", style = MaterialTheme.typography.titleLarge)
                        Text(
                            text = "Replies stream directly from ${aiConfig.providerType.label} with citations to matching sections.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            items(messages, key = { it.id }) { msg ->
                if (msg.role == "user") {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.End
                    ) {
                        Surface(
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth(0.84f)
                        ) {
                            Text(
                                text = msg.content,
                                style = MaterialTheme.typography.bodyMedium,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                            )
                        }
                    }
                } else {
                    // Unboxed editorial reply straight on the paper canvas
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Text(
                            text = msg.modelLabel.ifEmpty { "Assistant" },
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(Modifier.height(6.dp))
                        SafeMarkdown(markdown = msg.content, modifier = Modifier.fillMaxWidth())
                        if (msg.citations.isNotEmpty()) {
                            Spacer(Modifier.height(10.dp))
                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                msg.citations.forEach { cit ->
                                    InlineTag(
                                        text = "${cit.sourceTitle} #${cit.chunkIndex + 1}",
                                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                        onClick = { inspectedCitation = cit }
                                    )
                                }
                            }
                        }
                    }
                }
            }

            if (isSending) {
                item {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            CircularProgressIndicator(modifier = Modifier.size(13.dp), strokeWidth = 2.dp)
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = streamingModelLabel.ifBlank { "Writing…" },
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        if (streamingDraft.isNotBlank()) {
                            Spacer(Modifier.height(8.dp))
                            SafeMarkdown(markdown = streamingDraft, modifier = Modifier.fillMaxWidth())
                        }
                    }
                }
            }
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp)
        ) {
            OutlinedTextField(
                value = draft,
                onValueChange = { draft = it },
                placeholder = { Text(if (aiConfig.hasActiveKey) "Ask a question…" else "Add an API key first…") },
                maxLines = 4,
                shape = RoundedCornerShape(22.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = MaterialTheme.colorScheme.surface,
                    unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                    unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant
                ),
                modifier = Modifier.weight(1f)
            )
            Surface(
                color = when {
                    isSending -> BrandColors.Ruby
                    draft.isNotBlank() && aiConfig.hasActiveKey -> MaterialTheme.colorScheme.primary
                    else -> MaterialTheme.colorScheme.surfaceVariant
                },
                shape = CircleShape,
                modifier = Modifier
                    .size(44.dp)
                    .clickable {
                        when {
                            isSending -> onStop()
                            !aiConfig.hasActiveKey -> onOpenSettings()
                            draft.isNotBlank() -> {
                                onSend(draft)
                                draft = ""
                            }
                        }
                    }
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = if (isSending) Icons.Outlined.Stop else Icons.AutoMirrored.Outlined.Send,
                        contentDescription = if (isSending) "Stop" else "Send",
                        tint = when {
                            isSending -> Color.White
                            draft.isNotBlank() && aiConfig.hasActiveKey -> MaterialTheme.colorScheme.onPrimary
                            else -> MaterialTheme.colorScheme.onSurfaceVariant
                        },
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
        }
    }

    inspectedCitation?.let { cit ->
        AlertDialog(
            onDismissRequest = { inspectedCitation = null },
            title = { Text("${cit.sourceTitle}, section ${cit.chunkIndex + 1}") },
            text = { Text(cit.excerpt, style = MaterialTheme.typography.bodySmall) },
            confirmButton = {
                TextButton(onClick = { inspectedCitation = null }) { Text("Close") }
            }
        )
    }
}
