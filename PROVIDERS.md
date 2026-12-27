# Learn&Test — AI Provider & Model System

## 1. Goal

Learn&Test must support multiple cloud providers, multiple credentials, local runtimes, custom endpoints, capability detection, model discovery, runtime switching, routing, and fallback without coupling the UI to any provider.

## 2. Provider Types

Initial targets:
- OpenAI
- Google Gemini
- Anthropic
- OpenRouter
- Ollama
- LM Studio
- Generic OpenAI-compatible endpoint

The provider system must remain extensible.

### Platform Support Matrix

| Provider | Desktop (Electron) | Android (HTTPS API-Key Only) |
| :--- | :--- | :--- |
| **Ollama (Local)** | Supported (`http://127.0.0.1:11434`, auto-discovery, embeddings) | Not used |
| **LM Studio (Local)** | Supported (`http://127.0.0.1:1234/v1`, auto-discovery, embeddings) | Not used |
| **Google Gemini** | Supported (`safeStorage` key + resilient fallback) | Supported (`x-goog-api-key` + SSE streaming) |
| **OpenAI** | Supported (`safeStorage` key) | Supported (`Authorization: Bearer` + SSE streaming) |
| **Anthropic Claude** | Supported (`safeStorage` key) | Supported (`x-api-key` + `anthropic-version` SSE streaming) |
| **OpenRouter** | Supported (`safeStorage` key) | Supported (`Authorization: Bearer` + SSE streaming) |
| **Custom OpenAI-Compatible** | Supported (HTTP/HTTPS) | Supported (**HTTPS only**) |

On Android, automatic backup fallback only considers cloud providers that already have an encrypted API key saved in Android Keystore.

## 3. Architecture

```text
UI
 ↓
AI Service
 ↓
AI Gateway
 ↓
Model Router
 ↓
Provider Registry
 ↓
Provider Adapter
 ↓
Provider API / Local Runtime
```

## 4. Provider Interface

Conceptual interface:

```ts
interface AIProvider {
  id: string;
  name: string;

  testConnection(config: ProviderConfig): Promise<ConnectionResult>;

  listModels(config: ProviderConfig): Promise<Model[]>;

  chat(
    request: ChatRequest,
    config: ProviderConfig
  ): Promise<ChatResponse>;

  streamChat(
    request: ChatRequest,
    config: ProviderConfig
  ): AsyncIterable<ChatChunk>;
}
```

Implementations must normalize provider-specific behavior.

## 5. Provider Registry

```ts
interface ProviderRegistry {
  register(provider: AIProvider): void;
  get(id: string): AIProvider | undefined;
  list(): AIProvider[];
}
```

## 6. Model Metadata

Each model should expose:

```ts
type Model = {
  id: string;
  providerId: string;
  modelId: string;
  displayName: string;

  source: "cloud" | "local" | "custom";

  capabilities: {
    chat: boolean;
    streaming: boolean;
    vision: boolean;
    embeddings: boolean;
    tools: boolean;
    structuredOutput: boolean;
  };

  contextWindow?: number;
};
```

Capabilities should be treated as facts discovered/configured for that model, not assumptions based only on provider name.

## 7. Multiple API Keys

A provider may have:

```text
Provider
 ├── Personal Key
 ├── College Key
 └── Backup Key
```

Each credential should have:
- ID
- Display name
- Provider
- Secure-storage reference
- Default status
- Created/updated timestamps

Actual secrets must remain in OS secure storage.

## 8. Credential Selection

Selection order may be:

```text
Workspace-specific credential
        ↓
User-selected credential
        ↓
Provider default credential
        ↓
No credential
```

Local providers may not require credentials.

## 9. Model Discovery

Cloud:

```text
Provider configured
 ↓
API request
 ↓
Normalize model list
 ↓
Update registry
```

Local:

```text
Runtime detection
 ↓
Endpoint detection
 ↓
Model query
 ↓
Normalize model list
 ↓
Update registry
```

## 10. Ollama

Detect whether an Ollama-compatible local service is reachable.

Then:
- List models
- Record availability
- Record capabilities when known
- Send chat requests
- Stream responses

Do not assume Ollama is installed or running.

## 11. LM Studio

Detect its local server when enabled.

Then:
- Discover models
- Check endpoint
- Stream chat
- Normalize responses

## 12. Generic OpenAI-Compatible Provider

User can configure:

```text
Name
Base URL
API Key
Model ID
```

The adapter should support standard OpenAI-compatible chat behavior where applicable.

## 13. Model Switching

The active model should be changeable during a workspace/conversation where supported.

Every assistant message should record the model used.

## 14. Task-Based Models

Workspace configuration can map tasks:

```text
chatModel
summaryModel
quizModel
embeddingModel
```

## 15. Model Router

Possible routing inputs:
- User preference
- Task type
- Model capability
- Availability
- Local/cloud preference
- Context length
- Optional cost metadata
- Optional performance metadata

The router returns a concrete model/provider/credential selection.

## 16. Fallback

Fallback must be explicit.

Example:

```text
Primary model unavailable
        ↓
Fallback model
        ↓
Retry
```

Do not silently send private data to a cloud fallback when the user selected local-only mode.

## 17. Streaming

The AI Gateway should expose normalized chunks:

```ts
type ChatChunk = {
  type: "text" | "tool" | "error" | "done";
  content?: string;
};
```

Provider-specific stream formats should never leak into React.

## 18. Errors

Normalize errors:

```text
AUTHENTICATION
RATE_LIMIT
NETWORK
INVALID_REQUEST
MODEL_NOT_FOUND
CONTEXT_LIMIT
PROVIDER_ERROR
UNSUPPORTED_CAPABILITY
LOCAL_RUNTIME_UNAVAILABLE
UNKNOWN
```

## 19. Health Checks

Providers should expose:

```text
Connected
Unavailable
Authentication Failed
Rate Limited
Unknown
```

Local runtimes can be periodically rechecked.

## 20. Model Cache

Model discovery results can be cached locally with a refresh mechanism.

Never treat a stale model cache as proof that a model is currently available.

## 21. Privacy Rules

Before sending a request:

```text
Is local-only mode enabled?
 ↓
Yes → reject cloud routing
No → continue
```

Also check workspace/provider policies.

## 22. Provider UX

Users should be able to:

- Add provider
- Add credential
- Test connection
- Refresh models
- Enable/disable provider
- Delete credential
- Choose default
- Inspect local runtime
- View model capabilities

## 23. Future Providers

The system should make it possible to add another provider by implementing an adapter and registering it.

Adding a provider should not require modifying chat UI.

## 24. Provider Development Checklist

For every provider:

- [ ] Adapter
- [ ] Configuration schema
- [ ] Credential handling
- [ ] Connection test
- [ ] Model discovery
- [ ] Chat
- [ ] Streaming
- [ ] Capability mapping
- [ ] Error normalization
- [ ] Tests
- [ ] Documentation
