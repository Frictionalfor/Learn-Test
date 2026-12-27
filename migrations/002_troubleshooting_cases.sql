CREATE TABLE IF NOT EXISTS troubleshooting_cases (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    title TEXT NOT NULL,
    problem TEXT NOT NULL,
    expected_behavior TEXT NOT NULL DEFAULT '',
    observed_behavior TEXT NOT NULL DEFAULT '',
    analysis TEXT NOT NULL DEFAULT '',
    model_id TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
    outcome TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_troubleshooting_cases_workspace_updated
    ON troubleshooting_cases(workspace_id, updated_at DESC);
