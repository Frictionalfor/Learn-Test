# Learn&Test — Database Architecture

Database: SQLite

Goals:
- Local-first
- Reliable
- Portable
- Versioned
- Migration-based
- Easy backup/restore

## 1. Entity Overview

```text
Workspace
 ├── Source
 │    └── Document
 │         └── DocumentChunk
 ├── Conversation
 │    └── Message
 ├── Note
 ├── Flashcard
 ├── Test
 │    └── Question
 │         └── Answer
 └── StudySession

Provider
 ├── Credential
 └── Model
```

## 2. Workspaces

```sql
CREATE TABLE workspaces (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    icon TEXT,
    color TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    archived_at TEXT
);
```

## 3. Sources

```sql
CREATE TABLE sources (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    original_path TEXT,
    stored_path TEXT,
    mime_type TEXT,
    file_size INTEGER,
    status TEXT NOT NULL,
    error_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (workspace_id)
        REFERENCES workspaces(id)
        ON DELETE CASCADE
);
```

Types may include:
`pdf`, `txt`, `markdown`, `docx`, `url`, `youtube`, `audio`, `image`.

## 4. Documents

```sql
CREATE TABLE documents (
    id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL,
    title TEXT,
    text_content TEXT,
    page_count INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (source_id)
        REFERENCES sources(id)
        ON DELETE CASCADE
);
```

## 5. Document Chunks

```sql
CREATE TABLE document_chunks (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    page_number INTEGER,
    section TEXT,
    start_offset INTEGER,
    end_offset INTEGER,
    embedding BLOB,
    created_at TEXT NOT NULL,
    FOREIGN KEY (document_id)
        REFERENCES documents(id)
        ON DELETE CASCADE
);
```

Embedding storage can be replaced later by a dedicated vector storage strategy.

## 6. Conversations

```sql
CREATE TABLE conversations (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    title TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (workspace_id)
        REFERENCES workspaces(id)
        ON DELETE CASCADE
);
```

## 7. Messages

```sql
CREATE TABLE messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    model_id TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (conversation_id)
        REFERENCES conversations(id)
        ON DELETE CASCADE
);
```

Roles:
`system`, `user`, `assistant`, `tool`.

## 8. Message Citations

```sql
CREATE TABLE message_citations (
    id TEXT PRIMARY KEY,
    message_id TEXT NOT NULL,
    chunk_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (message_id)
        REFERENCES messages(id)
        ON DELETE CASCADE,
    FOREIGN KEY (chunk_id)
        REFERENCES document_chunks(id)
        ON DELETE CASCADE
);
```

## 9. Providers

```sql
CREATE TABLE providers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    endpoint TEXT,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
```

## 10. Credentials

Never store actual API secrets directly in SQLite.

```sql
CREATE TABLE credentials (
    id TEXT PRIMARY KEY,
    provider_id TEXT NOT NULL,
    name TEXT NOT NULL,
    secure_storage_reference TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (provider_id)
        REFERENCES providers(id)
        ON DELETE CASCADE
);
```

The secret belongs in the OS secure credential store.

## 11. Models

```sql
CREATE TABLE models (
    id TEXT PRIMARY KEY,
    provider_id TEXT NOT NULL,
    model_id TEXT NOT NULL,
    display_name TEXT NOT NULL,
    source TEXT NOT NULL,
    context_window INTEGER,
    capabilities_json TEXT,
    available INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (provider_id)
        REFERENCES providers(id)
        ON DELETE CASCADE
);
```

## 12. Workspace Model Settings

```sql
CREATE TABLE workspace_model_settings (
    workspace_id TEXT PRIMARY KEY,
    chat_model_id TEXT,
    summary_model_id TEXT,
    quiz_model_id TEXT,
    embedding_model_id TEXT,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (workspace_id)
        REFERENCES workspaces(id)
        ON DELETE CASCADE
);
```

## 13. Notes

```sql
CREATE TABLE notes (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (workspace_id)
        REFERENCES workspaces(id)
        ON DELETE CASCADE
);
```

## 14. Flashcards

```sql
CREATE TABLE flashcards (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    difficulty TEXT,
    review_count INTEGER NOT NULL DEFAULT 0,
    correct_count INTEGER NOT NULL DEFAULT 0,
    incorrect_count INTEGER NOT NULL DEFAULT 0,
    next_review_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (workspace_id)
        REFERENCES workspaces(id)
        ON DELETE CASCADE
);
```

## 15. Tests

```sql
CREATE TABLE tests (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    title TEXT NOT NULL,
    question_count INTEGER NOT NULL,
    difficulty TEXT,
    time_limit_seconds INTEGER,
    created_at TEXT NOT NULL,
    completed_at TEXT,
    FOREIGN KEY (workspace_id)
        REFERENCES workspaces(id)
        ON DELETE CASCADE
);
```

## 16. Questions

```sql
CREATE TABLE questions (
    id TEXT PRIMARY KEY,
    test_id TEXT NOT NULL,
    type TEXT NOT NULL,
    question TEXT NOT NULL,
    options_json TEXT,
    correct_answer TEXT,
    explanation TEXT,
    difficulty TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (test_id)
        REFERENCES tests(id)
        ON DELETE CASCADE
);
```

## 17. Answers

```sql
CREATE TABLE answers (
    id TEXT PRIMARY KEY,
    question_id TEXT NOT NULL,
    user_answer TEXT,
    is_correct INTEGER,
    response_time_ms INTEGER,
    answered_at TEXT,
    FOREIGN KEY (question_id)
        REFERENCES questions(id)
        ON DELETE CASCADE
);
```

## 18. Study Sessions

```sql
CREATE TABLE study_sessions (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    duration_seconds INTEGER,
    FOREIGN KEY (workspace_id)
        REFERENCES workspaces(id)
        ON DELETE CASCADE
);
```

## 19. Settings

```sql
CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
```

Never store secrets here.

## 20. Indexes

```sql
CREATE INDEX idx_sources_workspace
ON sources(workspace_id);

CREATE INDEX idx_documents_source
ON documents(source_id);

CREATE INDEX idx_chunks_document
ON document_chunks(document_id);

CREATE INDEX idx_conversations_workspace
ON conversations(workspace_id);

CREATE INDEX idx_messages_conversation
ON messages(conversation_id);

CREATE INDEX idx_models_provider
ON models(provider_id);

CREATE INDEX idx_tests_workspace
ON tests(workspace_id);

CREATE INDEX idx_notes_workspace
ON notes(workspace_id);
```

## 21. Foreign Keys

Enable:

```sql
PRAGMA foreign_keys = ON;
```

## 22. Migrations

Schema changes must use migrations.

```text
migrations/
├── 001_initial.sql
├── 002_add_citations.sql
├── 003_add_models.sql
└── 004_add_flashcards.sql
```

Never manually mutate production schema.

## 23. IDs

Use UUIDs or another stable generated identifier. Never use display names as identifiers.

## 24. Timestamps

Store timestamps consistently as ISO 8601 UTC and convert to local time in the UI.

## 25. Deletion

Use foreign-key cascades deliberately. Destructive user actions should require confirmation where appropriate.
