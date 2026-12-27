package com.learntest.app.ui.screens

import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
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
import androidx.compose.material3.Surface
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.learntest.app.domain.Flashcard
import com.learntest.app.domain.ReviewRating
import com.learntest.app.ui.theme.BrandColors

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FlashcardsScreen(
    cards: List<Flashcard>,
    isGenerating: Boolean,
    onAddCard: (String, String) -> Unit,
    onGenerateAi: (String, Int) -> Unit,
    onReview: (Flashcard, ReviewRating) -> Unit,
    onDeleteCard: (String) -> Unit
) {
    var showAddSheet by remember { mutableStateOf(false) }
    var showAiSheet by remember { mutableStateOf(false) }
    var flippedId by remember { mutableStateOf<String?>(null) }

    val nextCard = cards.firstOrNull()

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
                    Text("New card", maxLines = 1)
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
                    Text("Draft from sources", maxLines = 1)
                }
            }
        }

        if (nextCard == null) {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp, vertical = 40.dp)
                ) {
                    Text("No flashcards yet", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        "Create flashcards manually or draft a deck from your indexed sources. Reviews are scheduled with SM-2.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            val isFlipped = flippedId == nextCard.id
            item {
                Column(modifier = Modifier.padding(horizontal = 20.dp, vertical = 6.dp)) {
                    Surface(
                        color = if (isFlipped) BrandColors.Ink else MaterialTheme.colorScheme.surface,
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(
                            1.dp,
                            if (isFlipped) BrandColors.Ink else MaterialTheme.colorScheme.outlineVariant
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(228.dp)
                            .clickable { flippedId = if (isFlipped) null else nextCard.id }
                    ) {
                        AnimatedContent(targetState = isFlipped, label = "cardFlip") { showAnswer ->
                            Column(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(24.dp),
                                verticalArrangement = Arrangement.Center,
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Text(
                                    text = if (showAnswer) "Answer" else "Question",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (showAnswer) Color.White.copy(alpha = 0.65f) else MaterialTheme.colorScheme.primary
                                )
                                Spacer(Modifier.height(14.dp))
                                Text(
                                    text = if (showAnswer) nextCard.back else nextCard.front,
                                    style = MaterialTheme.typography.titleLarge,
                                    textAlign = TextAlign.Center,
                                    color = if (showAnswer) Color.White else MaterialTheme.colorScheme.onSurface
                                )
                                Spacer(Modifier.height(18.dp))
                                Text(
                                    text = if (showAnswer) "How well did you recall it?" else "Tap to show answer",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (showAnswer) Color.White.copy(alpha = 0.55f) else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }

                    if (isFlipped) {
                        Spacer(Modifier.height(12.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            ReviewRating.entries.forEach { rating ->
                                val tint = when (rating) {
                                    ReviewRating.AGAIN -> BrandColors.Ruby
                                    ReviewRating.HARD -> BrandColors.Amber
                                    ReviewRating.GOOD -> BrandColors.Emerald
                                    ReviewRating.EASY -> BrandColors.EmeraldDeep
                                }
                                TextButton(
                                    onClick = {
                                        onReview(nextCard, rating)
                                        flippedId = null
                                    },
                                    shape = RoundedCornerShape(8.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text(
                                        text = rating.label,
                                        color = tint,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }
                }
                Spacer(Modifier.height(22.dp))
                Text(
                    text = "Deck (${cards.size} ${if (cards.size == 1) "card" else "cards"})",
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.padding(horizontal = 20.dp, vertical = 6.dp)
                )
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            }

            items(cards, key = { it.id }) { card ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 20.dp, end = 8.dp, top = 12.dp, bottom = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(card.front, style = MaterialTheme.typography.titleSmall, maxLines = 2)
                        Spacer(Modifier.height(2.dp))
                        Text(
                            text = "Interval ${card.intervalDays}d · Ease ${String.format("%.2f", card.easeFactor)} · Reps ${card.repetitions}",
                            style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = "tnum"),
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    IconButton(onClick = { onDeleteCard(card.id) }) {
                        Icon(
                            Icons.Outlined.DeleteOutline,
                            contentDescription = "Delete card",
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }
                HorizontalDivider(
                    modifier = Modifier.padding(horizontal = 20.dp),
                    color = MaterialTheme.colorScheme.outlineVariant
                )
            }
        }
    }

    if (showAddSheet) {
        var front by remember { mutableStateOf("") }
        var back by remember { mutableStateOf("") }
        ModalBottomSheet(
            onDismissRequest = { showAddSheet = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("New flashcard", style = MaterialTheme.typography.titleLarge)
                OutlinedTextField(value = front, onValueChange = { front = it }, label = { Text("Question") }, minLines = 3, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = back, onValueChange = { back = it }, label = { Text("Answer") }, minLines = 3, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth())
                Button(
                    onClick = {
                        onAddCard(front, back)
                        showAddSheet = false
                    },
                    enabled = front.isNotBlank() && back.isNotBlank(),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("Save card") }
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
                Text("Draft cards from sources", style = MaterialTheme.typography.titleLarge)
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
