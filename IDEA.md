# Learn&Test — Product Vision & Future Ideas

Learn&Test is intended to become a personal AI learning operating system rather than another generic chatbot.

## Core Loop

`Learn → Understand → Practice → Test → Analyze → Revise → Learn`

## 1. Multi-Model AI

One workspace should support:

- Multiple cloud providers
- Multiple API keys
- Multiple local runtimes
- Multiple models
- Runtime model switching

Example:

```text
Chat            → Gemini
Deep explanation → Claude
Quiz             → GPT
Private analysis → Local Qwen
Embeddings       → Local embedding model
```

## 2. AI Control Center

A dedicated model/provider manager should show:

- Connected providers
- Credentials
- Local runtimes
- Available models
- Capabilities
- Availability
- Local/cloud state

## 3. Model Comparison

Run the same prompt against multiple models and display the responses side-by-side.

Possible metadata:
- Latency
- Token usage
- Cost
- Citation coverage
- User-selected rating

Do not automatically declare a universal winner.

## 4. Model Routing

Allow users to configure:

```text
Fast tasks      → cheap model
Complex tasks   → powerful model
Private tasks   → local model
Vision          → vision model
Embeddings      → embedding model
```

## 5. Privacy Mode

A one-click local-only mode:

- Cloud providers disabled
- Local models only
- Local embeddings only
- No unnecessary external requests
- Clear privacy indicator

## 6. Air-Gapped Mode

Support operation without internet when all required models and dependencies are local.

## 7. AI Tutor

Modes:
- Socratic
- Teacher
- Examiner
- Debugger
- Mentor

The tutor should encourage active learning rather than always revealing the answer.

## 8. Examiner Mode

```text
Question
 ↓
Student Answer
 ↓
Evaluation
 ↓
Follow-up Question
 ↓
Difficulty Adjustment
```

## 9. Viva Mode

AI asks oral-exam questions and optionally uses microphone input.

## 10. Study Sessions

Track:
- Start/end
- Workspace
- Sources
- Questions
- Notes
- Tests
- Flashcards

Generate a session summary.

## 11. Focus Mode

Minimal study UI with:
- Timer
- Current task
- Topic
- Minimal controls

## 12. Study Planner

Given an exam date and syllabus, generate a study schedule.

## 13. Weak Topic Engine

Use test history to surface weak topics and recommend revision.

## 14. Knowledge Graph

Turn concepts into an interactive graph:

```text
TCP
 ├── Transport Layer
 ├── Reliability
 ├── Connection
 └── Congestion Control
```

## 15. Selection-Based AI

When text is selected:

- Ask AI
- Explain
- Simplify
- Summarize
- Translate
- Generate flashcard
- Generate question
- Add to notes

## 16. Document Learning

Possible actions:
- Explain this page
- Summarize section
- Generate questions
- Find definitions
- Find formulas
- Extract important concepts

## 17. Study Pack

One action can generate:

- Summary
- Notes
- Flashcards
- Quiz
- Important questions
- Revision sheet

## 18. Exam Pack

Generate:

- Mock exam
- Answer key
- Revision notes
- Flashcards
- Important questions

## 19. Mistake Notebook

Save every incorrect answer with:
- Original question
- User answer
- Correct answer
- Explanation
- Source
- Related concept

Then provide:

`Test My Mistakes`

## 20. Spaced Repetition

Future flashcard states:

```text
New
Learning
Review
Difficult
Mastered
```

## 21. Programming Mode

For programming learning:
- Documentation
- Code
- Git repositories
- Code explanations
- Debugging
- Output prediction
- Interview questions

## 22. Repository Learning

Import a Git repository and build:
- File tree understanding
- Architecture summary
- Code explanations
- Repository chat

## 23. YouTube Learning

```text
Video → Transcript → Chapters → Knowledge → Chat → Notes → Quiz
```

## 24. Web Learning

URLs can become sources, with visible network/privacy indicators.

## 25. Audio Learning

```text
Audio → Transcription → Source → RAG
```

## 26. Image Learning

Support:
- Diagrams
- Handwritten notes
- Screenshots
- Textbook pages

## 27. Presentation Generator

Generate presentation structure from source material and eventually export PPTX.

## 28. AI Workflows

Visual workflow:

```text
Source
 ↓
Summarize
 ↓
Extract Concepts
 ↓
Generate Flashcards
 ↓
Generate Test
 ↓
Save Results
```

## 29. Plugin System

Long-term:

```text
Learn&Test Core
      ↓
Plugin API
 ┌────┼────┐
AI  Source Export
```

## 30. MCP

Potential tools:
- Search workspace
- Read source
- Create note
- Generate test
- Read results

## 31. Custom Agents

Example:

```text
Agent:
Java Examiner

Model:
Local Qwen

Instructions:
Ask difficult Java questions.
Do not reveal answers immediately.
```

## 32. Hardware Awareness

Detect approximate:
- RAM
- CPU
- GPU
- VRAM
- Available storage

Use this to suggest compatible local models, clearly presented as estimates.

## 33. Local Model Manager

Potential future:
- Download
- Pause
- Resume
- Delete
- Verify

Never download models without explicit user action.

## 34. Portable Mode

Potentially run from USB/external SSD.

## 35. Optional Sync

Local data remains primary. Cloud sync is optional and should be designed around encryption and explicit user control.

## 36. Teacher Mode

Potential:
- Courses
- Assignments
- Tests
- Student results

## 37. Research Mode

```text
Question
 ↓
Sources
 ↓
Analysis
 ↓
Comparison
 ↓
Notes
 ↓
Citations
```

## 38. Skill Graph

Track concepts as:

```text
Unknown
Learning
Practiced
Strong
```

## 39. Project-Based Learning

Given a learning goal:

`Goal → Roadmap → Concepts → Exercises → Projects → Tests`

## 40. Long-Term Vision

Learn&Test can eventually combine:

```text
Personal Knowledge
        +
AI Models
        +
Learning Engine
        +
Assessment Engine
        +
Research Engine
        +
Local AI
        +
Automation
```

## Product Rule

Every feature should answer:

> Does this help the user learn, practice, understand, assess, or manage knowledge?

If not, it probably does not belong in Learn&Test.
