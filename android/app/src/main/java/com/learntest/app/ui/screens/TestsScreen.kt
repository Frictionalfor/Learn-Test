package com.learntest.app.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.learntest.app.domain.QuizAttempt
import com.learntest.app.domain.QuizQuestion
import com.learntest.app.ui.components.LedgerRow
import com.learntest.app.ui.theme.BrandColors

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TestsScreen(
    questions: List<QuizQuestion>,
    attempts: List<QuizAttempt>,
    isGenerating: Boolean,
    onAddQuestion: (String, List<String>, Int, String) -> Unit,
    onGenerateAi: (String, Int) -> Unit,
    onDeleteQuestion: (String) -> Unit,
    onSubmitAttempt: (Int, Int) -> Unit
) {
    val selected = remember { mutableStateMapOf<String, Int>() }
    var submitted by remember { mutableStateOf(false) }
    var showAddSheet by remember { mutableStateOf(false) }
    var showAiSheet by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 24.dp)
    ) {
        item {
            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 14.dp)
            ) {
                Button(
                    onClick = { showAddSheet = true },
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.weight(1f).height(42.dp)
                ) {
                    Text("Add question", maxLines = 1)
                }
                OutlinedButton(
                    onClick = { showAiSheet = true },
                    enabled = !isGenerating,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.weight(1f).height(42.dp)
                ) {
                    if (isGenerating) {
                        CircularProgressIndicator(modifier = Modifier.size(15.dp), strokeWidth = 2.dp)
                        Spacer(Modifier.width(6.dp))
                    }
                    Text("Draft quiz", maxLines = 1)
                }
            }
            if (submitted && questions.isNotEmpty()) {
                val score = questions.count { selected[it.id] == it.correctIndex }
                val pct = (score * 100) / questions.size
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(MaterialTheme.colorScheme.primaryContainer)
                        .padding(horizontal = 20.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Score: $score / ${questions.size} ($pct%)",
                        style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = "tnum"),
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                    TextButton(onClick = {
                        selected.clear()
                        submitted = false
                    }) { Text("Retake") }
                }
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        }

        if (questions.isEmpty()) {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp, vertical = 40.dp)
                ) {
                    Text("No quiz questions yet", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        "Add multiple-choice questions or draft a quiz from your sources.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            itemsIndexed(questions, key = { _, q -> q.id }) { qIdx, q ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 20.dp, end = 8.dp, top = 16.dp, bottom = 14.dp)
                ) {
                    Row(verticalAlignment = Alignment.Top) {
                        Text(
                            text = "${qIdx + 1}.  ${q.prompt}",
                            style = MaterialTheme.typography.titleMedium,
                            modifier = Modifier.weight(1f)
                        )
                        IconButton(onClick = { onDeleteQuestion(q.id) }, modifier = Modifier.size(30.dp)) {
                            Icon(
                                Icons.Outlined.DeleteOutline,
                                contentDescription = "Delete question",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    q.options.forEachIndexed { idx, opt ->
                        val isChosen = selected[q.id] == idx
                        val isCorrect = idx == q.correctIndex
                        val bg = when {
                            submitted && isCorrect -> BrandColors.EmeraldTint
                            submitted && isChosen && !isCorrect -> BrandColors.RubyTint
                            isChosen -> MaterialTheme.colorScheme.surfaceVariant
                            else -> Color.Transparent
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(end = 12.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(bg)
                                .clickable { if (!submitted) selected[q.id] = idx }
                                .padding(end = 10.dp)
                        ) {
                            RadioButton(
                                selected = isChosen,
                                onClick = { if (!submitted) selected[q.id] = idx }
                            )
                            Text(
                                text = opt,
                                style = MaterialTheme.typography.bodyMedium,
                                color = when {
                                    submitted && isCorrect -> BrandColors.EmeraldDeep
                                    submitted && isChosen && !isCorrect -> BrandColors.Ruby
                                    else -> MaterialTheme.colorScheme.onBackground
                                },
                                modifier = Modifier.weight(1f)
                            )
                            if (submitted && isCorrect) {
                                Icon(Icons.Outlined.Check, contentDescription = "Correct", tint = BrandColors.Emerald, modifier = Modifier.size(18.dp))
                            } else if (submitted && isChosen && !isCorrect) {
                                Icon(Icons.Outlined.Close, contentDescription = "Wrong", tint = BrandColors.Ruby, modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                    if (submitted && q.explanation.isNotBlank()) {
                        Text(
                            text = q.explanation,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(top = 8.dp, end = 12.dp, start = 12.dp)
                        )
                    }
                }
                HorizontalDivider(
                    modifier = Modifier.padding(horizontal = 20.dp),
                    color = MaterialTheme.colorScheme.outlineVariant
                )
            }

            if (!submitted) {
                item {
                    Box(modifier = Modifier.padding(horizontal = 20.dp, vertical = 16.dp)) {
                        Button(
                            onClick = {
                                val score = questions.count { selected[it.id] == it.correctIndex }
                                onSubmitAttempt(score, questions.size)
                                submitted = true
                            },
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier.fillMaxWidth().height(46.dp)
                        ) {
                            Text("Grade quiz (${selected.size} of ${questions.size} answered)")
                        }
                    }
                }
            }
        }

        if (attempts.isNotEmpty()) {
            item {
                Column(modifier = Modifier.padding(horizontal = 20.dp, vertical = 12.dp)) {
                    Text("Previous attempts", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(4.dp))
                    attempts.take(6).forEachIndexed { idx, a ->
                        val pct = if (a.total > 0) (a.score * 100) / a.total else 0
                        LedgerRow(
                            label = "Attempt ${attempts.size - idx}",
                            value = "${a.score} / ${a.total}  ($pct%)",
                            valueColor = MaterialTheme.colorScheme.primary
                        )
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    }
                }
            }
        }
    }

    if (showAddSheet) {
        var prompt by remember { mutableStateOf("") }
        var opt1 by remember { mutableStateOf("") }
        var opt2 by remember { mutableStateOf("") }
        var opt3 by remember { mutableStateOf("") }
        var opt4 by remember { mutableStateOf("") }
        var correctIdx by remember { mutableIntStateOf(0) }
        var explanation by remember { mutableStateOf("") }

        ModalBottomSheet(
            onDismissRequest = { showAddSheet = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("Add question", style = MaterialTheme.typography.titleLarge)
                OutlinedTextField(value = prompt, onValueChange = { prompt = it }, label = { Text("Question") }, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth())
                listOf(
                    opt1 to { v: String -> opt1 = v },
                    opt2 to { v: String -> opt2 = v },
                    opt3 to { v: String -> opt3 = v },
                    opt4 to { v: String -> opt4 = v }
                ).forEachIndexed { idx, (value, setter) ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        RadioButton(selected = correctIdx == idx, onClick = { correctIdx = idx })
                        OutlinedTextField(value = value, onValueChange = setter, label = { Text("Option ${idx + 1}") }, singleLine = true, shape = RoundedCornerShape(8.dp), modifier = Modifier.weight(1f))
                    }
                }
                OutlinedTextField(value = explanation, onValueChange = { explanation = it }, label = { Text("Explanation (optional)") }, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth())
                val opts = listOf(opt1, opt2, opt3, opt4).filter { it.isNotBlank() }
                Button(
                    onClick = {
                        onAddQuestion(prompt, opts, correctIdx.coerceIn(0, (opts.size - 1).coerceAtLeast(0)), explanation)
                        showAddSheet = false
                    },
                    enabled = prompt.isNotBlank() && opts.size >= 2,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("Save question") }
            }
        }
    }

    if (showAiSheet) {
        var topic by remember { mutableStateOf("") }
        var countText by remember { mutableStateOf("5") }
        ModalBottomSheet(
            onDismissRequest = { showAiSheet = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("Draft quiz from sources", style = MaterialTheme.typography.titleLarge)
                OutlinedTextField(value = topic, onValueChange = { topic = it }, label = { Text("Topic (optional)") }, singleLine = true, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = countText, onValueChange = { countText = it.filter(Char::isDigit).take(2) }, label = { Text("How many (1–15)") }, singleLine = true, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth())
                Button(
                    onClick = {
                        val count = countText.toIntOrNull()?.coerceIn(1, 15) ?: 5
                        onGenerateAi(topic, count)
                        showAiSheet = false
                    },
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("Generate") }
            }
        }
    }
}
