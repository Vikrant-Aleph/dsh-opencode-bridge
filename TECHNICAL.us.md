# dsh-opencode-bridge — technical design

[中文](TECHNICAL.md) | English · [Camouflage policy](CAMOUFLAGE.us.md)

For maintainers of this plugin, and DSH plugin authors who want a reference `LlmAdapter` implementation of a provider's wire protocol. It also covers optional context trimming and its safety constraints.

> **A dated snapshot.** Upstream facts were established by measurement in 2026-10/11: probes
> against `https://opencode.ai/inference/*`, captures of the installed official CLI (2.2.0), and
> reading `anomalyco/opencode` source (cross-checked at v2.2.0). "Currently checked" is relative to
> **2026-11-17** (the last live probe). The gate evolves; constants are dated observations, not a
> specification. How to refresh them is in §9.

Overarching rule: **keep official-consistent details that user settings cannot change.** Checked ones must match; unchecked ones are kept as prevention; content left to the user is not imitated. The trade-off list is in the [camouflage policy](CAMOUFLAGE.us.md).

## 1. Architecture

```
DSH agent loop
   │  GenerateOptions / messages / tools
   ▼
OpenCodeFreeAdapter              src/adapter.ts
   ├── planTools                 declare caller tools (placeholder only if none)
   ├── code-mode (free routes)   anchors + execute + admitted subagent/skill; other tools in the SDK
   ├── buildChatMessages         DSH messages → OpenAI chat, append environment instructions
   ├── buildHeaders              identity headers + optional tracing
   ├── prepareImageProjection    official attachment API
   └── fetchWithPool             egress pool, cooling, failover
         ├── bunFetch            Bun-shaped TLS (wreq-js, optional)
         └── plain fetch         fallback when the transport is unavailable
   ▼
https://opencode.ai/inference/...
```

There are two declaration paths. What the model sees is in §2.2; who executes a call is in §5:

- **Direct declaration**: sanitized caller tools go on the wire. Used for non-free routes, or as the fallback when the host lacks PTC support or the step does not admit `execute`.
- **Code Mode**: when a free-model step admits `execute`, the wire declares the anchors, `execute`, and `subagent`/`skill` if the step admits them. The remaining tools go in the SDK in the system prompt. If the PTC runtime or executor package is unavailable, or the step does not admit `execute`, the adapter falls back to direct declaration.

DSH 0.2.x runs `execute` through the optional `@deepseek-ai/dsh-tool-executor-ptc`. DSH 0.3.0 uses `@deepseek-ai/dsh-tool-registry-ptc`: the bridge creates a named `PtcToolRegistry` and includes it through `AgentToolRegistry`, so only Agents using the bridge provider see `execute`. It does not mount a new root registry or replace the host's registry. Without PTC support the adapter falls back to direct declaration. The registration and execution path was verified offline against the 0.3.0-rc.1 host registries. An execution host may wrap tool definitions in copies whose `origin` points at the root definition; the bridge accepts such copies in `ToolStep` declarations when `origin` points at the `execute` root definition.

Other modules:

| Module | Role |
|---|---|
| [catalog.ts](src/catalog.ts) | Free-model discovery from the official catalog, TTL + retry (§3). |
| [opencode-protocol.ts](src/opencode-protocol.ts) | Wire shape of headers, messages, tool declarations, environment instructions (§2). |
| [code-mode.ts](src/code-mode.ts) | Code Mode catalog rendering and `execute` registration (§2.2, §5). |
| [title-gate.ts](src/title-gate.ts) | Holds automatic titles only for bridge-primary sessions, skips failed turns, and releases waits on disposal (§5). |
| [project-identity.ts](src/project-identity.ts) | Derives `x-opencode-project` from the real directory (§2.1). |
| [image-input.ts](src/image-input.ts) | Attachment image projection and budgets (§4). |
| [reasoning-policy.ts](src/reasoning-policy.ts) | Completed-turn reasoning projection for optional trimming (§4). |
| [http-errors.ts](src/http-errors.ts), [retry-after.ts](src/retry-after.ts) | Upstream classification, `Retry-After` parsing (§6). |
| [request-waits.ts](src/request-waits.ts) | Cleans legacy cooldown files; current requests read/write no per-model waits (§6). |
| [proxy-pool.ts](src/proxy-pool.ts), [proxy-service.ts](src/proxy-service.ts) | Egress pool and Settings editing (§6, §7). |
| [request-diagnostics.ts](src/request-diagnostics.ts), [logger.ts](src/logger.ts) | Bounded, content-free request summaries; redacted logs (§6). |
| [context-service.ts](src/context-service.ts) | Context-trimming preference (RPC + agent tool, one operation). |
| `client.js` | Settings page (browser module, not a tsc product). |

Terms: **free tier** = the keyless model set offered to the official client; **gate** = the upstream check deciding whether to serve a non-official client; **placeholder** = the single tool sent only when the caller declares none; **wire name** = the separator-free declared name, mapped back on return; **egress** = one configured route upstream (`direct` or a proxy).

## 2. Client camouflage

Three sections by request composition: headers & session info; body, system prompt & tool declarations; transport. Each says what the plugin does first, then why. Every item is tagged: **[checked]** the gateway checks it now, a mismatch is refused; **[preventive]** not checked now, replicated only for detection that may appear in the future; **[user-free]** content is left to the user, the gateway cannot identify the client through it, so it is not imitated.

### 2.1 Headers and session info

The bridge generates:

| Header | Value | Class |
|---|---|---|
| `user-agent` | `opencode/latest/2.2.0/cli`, byte-identical | [checked] |
| `x-opencode-session-id` | The current session's wire ID | [checked] session header shape |
| `x-opencode-session` / `x-session-affinity` / `x-session-id` | Direct parent's wire ID for subagents; known source's wire ID for ordinary forks; otherwise the session's own ID | Root-session shape tested; child behavior observed locally |
| `x-opencode-parent-session-id` / `x-parent-session-id` | The same direct-parent ID in both headers, sent only for subagents with a parent recorded in DSH | Verified locally; upstream checks are unconfirmed |
| `x-opencode-client` | `cli` | [checked] shape |
| `authorization` | `Bearer public` (signed-out sentinel) | [checked] shape |
| `x-opencode-project` | derived from the real directory (below) | [preventive] value not checked |
| `b3` / `traceparent` | minted per request; `tracing:false` disables | [preventive] official default omits |
| `content-type` / `accept` / `accept-encoding` | `application/json` / `*/*` / `gzip, deflate, br, zstd` | [preventive] |
| `x-opencode-request` | not sent (2.x); `requestIdHeader:true` for 1.x relays | — |

The bridge reads the direct parent and subagent marker from DSH's session header, then maps parent and child to separate wire IDs. It never sends local DSH session IDs or adds parent headers without a recorded parent. A loopback test with OpenCode v2.3.0 confirmed this grouping. The official free model rejected the single-request baseline with a 429, so the test did not establish whether these headers affect upstream limits.

`host`, `content-length`, `connection` are written by the transport (§2.3).

The session id reproduces the CLI encoding: `ses_` + a 48-bit time field (descending `~(ms*0x1000+counter)`, small counter) + 14 base62 chars. `x-opencode-project` follows the capture-verified official rule: git checkout → `sha1("git-remote:"+normalized remote)`; otherwise →`sha1("directory:"+realpath)` ([project-identity.ts](src/project-identity.ts)).

Why: the gateway compares UA and session headers as client identity; missing or wrong is refused. A versioned foreign product token (e.g. `deepseek-harness/<n>`) is refused, so DSH attribution is off by default (`userAgentAttribution` enables it). The project value is not checked; deriving it only matches the official client. Tracing headers are sent by the official client only with OTEL on; the bridge's early capture-based default minted a pair, an addition. Disable `tracing` to match the default.

### 2.2 Body, system prompt and tool declarations

The outgoing body consists of (key order matches the official):

```jsonc
{
  "model": "...",
  "messages": [...],
  "tools": [...],                 // caller tools; a placeholder if none
  "stream": true,
  "stream_options": { "include_usage": true },
  "max_completion_tokens": 32000  // always sent, catalog default; caller may override
}
```

`tool_choice` and `prompt_cache_key` are not sent (the captured client has neither); `temperature`/`stop`/`reasoning_effort` are forwarded when present. [preventive] The always-on output limit and key order are not currently checked; aligning them is preemption (`docs/evidence/tools-field-and-token-budget-2026-11-14.json`).

**System prompt**: one `system` message = DSH prompt + environment instructions, joined with `\n`. [checked] It must contain an `<env>` block: a 177-byte prompt with only the block passes, without it is refused (`docs/evidence/bun-env-hypothesis.json`). [user-free] The values are not checked: rewriting paths or flipping the git flag still passes (`docs/evidence/bun-env-strictness.json`); the plugin still generates them from the real directory so they are useful. [preventive] The official date line (frozen per session), intro sentence, 5th line (tmp preference), worktree-root/upward-git derivations and multi-turn `<system-update>` are not checked; the bridge copies them as insurance. The official harness text and Code Mode catalogue are not required; a synthetic catalogue passes too (`docs/evidence/bun-synthetic-catalog.json`).

**Tool declarations**: [user-free] the list content does not identify the client (a user can send any list/prompt via the official client, `docs/evidence/user-customization-round2-2026-11-13.json`, `user-add-tools-2026-11-13.json`), so only the caller's own tools are declared. But the shape has three [checked] requirements:

1. **At least one tool.** Empty is refused; any name works (`dsh_probe_tool` passes, `docs/evidence/bun-tool-minimum.json`, `any-tool-vs-read.json`). Caller tools suffice; with none, `planTools` adds a placeholder whose description discourages calls, and a stray call is dropped.
2. **Name shape.** Unrecognized names with underscores/dashes/dots/capitals are refused; recognized names may carry separators; at least one recognized name. `planTools` reduces to `[a-z0-9]` (counter on collision) and keeps a map back. This caused every refusal before 1.0.4 (error looked like quota exhaustion).
3. **Not many rich tools at once.** Real descriptions and complex schemas each trigger refusal (`docs/evidence/tool-gate-codemode-2026-11-17.json`).

**skill declaration**: the official client registers `skill` with `codemode:false`. Like `subagent`, it stays on the native tool list and the model calls it directly, not through `execute`; the bridge likewise declares it direct when the step admits it, keeping it out of the SDK and out of `execute`'s nested tool set. [checked] The gateway fingerprints the recognized `skill` description: DSH's own wording is refused (`FreeUsageLimitError`) while the official text passes (`docs/evidence/skill-direct-gate-2026-11-25.json`), so the wire always carries the official `skill` description; the input stays DSH's `{name}` (also accepted), so dispatch needs no argument rewrite. See §5 for execution and permissions.

**Code Mode** keeps the wire list small. The anchors are not callable; `execute` and an admitted `subagent`/`skill` are. DSH's SDK renderer lists the remaining admitted tools in the system prompt with their real return types (`read`, for example, returns `{lines,totalLines}`). `subagent` keeps DSH's own argument schema. See §5 for execution and permissions.

### 2.3 TLS and HTTP transport

The transport makes the handshake and header shape look official. [preventive] As of 2026-11-17 the gate does not check this layer; reproduction only covers a future fingerprint check.

The official client runs on Bun; Node's TLS cannot express the same `ClientHello` (OpenSSL orders extensions itself, no post-quantum key share; ~274-byte hello vs 1482). [bun-transport.ts](src/bun-transport.ts) delegates to `wreq-js` (Rust+BoringSSL, same library as the official), configured from the capture with four corrections:

| Correction | Detail |
|---|---|
| `curvesList` | Drop the extra `MLKEM768` group; keep `X25519MLKEM768:X25519:P-256:P-384`. |
| `sigalgsList` | `0x0807` is ed25519, `0x0603` spelled `ECDSA+SHA512`; completes the captured 11. |
| Header casing | `Authorization`/`Content-Type`/`User-Agent`/`Connection`/`Accept`/`Host`/`Accept-Encoding`/`Content-Length` capitalised as captured. |
| Header positions | `Host`/`Accept-Encoding`/`Content-Length` supplied explicitly at positions 14-16. |

After these, the `ClientHello` has zero extension mismatches and is 1482 bytes. The request **header** text (dynamic values normalised) matches the capture apart from `x-opencode-project`; this is a header-shape comparison, not a whole-request byte match (the two records are 23,073 vs 951 bytes, different bodies) (`docs/evidence/clienthello-deep-2026-11-13.json`, `byte-exact-2026-11-13.json`). A persistent Transport reuses one connection across turns; only `http/1.1` is offered, no `h2`.

**Fallback**: `wreq-js` is optional; without its native binding or with `bunTransport:false` the adapter falls back to plain `fetch`, losing TLS alignment but still working (in some proxy setups plain fetch cannot connect at all, so the transport has value beyond fingerprinting). The runtime is not the gate differentiator: a zero-tool body is refused with `FreeUsageLimitError` on both Bun and Node (`docs/evidence/bun-runtime-test.json`, two records).

## 3. Model catalog

[catalog.ts](src/catalog.ts) reads the same V2 catalog as the official client: `https://models.opencode.ai/experimental/v2.0/api.json?type=chat,decision,image,video`. The bridge only discovers `opencode` chat models that accept text and support Chat Completions. Both text token prices must be explicitly zero; paid input or output tiers also exclude a model. The bridge excludes `deprecated` by default and keeps the `includeDeprecated` and `extraModels` settings.

| Item | Value |
|---|---|
| Startup | Read the disk cache first, or use the bundled subset of the official snapshot. A stale list remains readable while it refreshes. `catalog-cache/v2.json` is stored beside the proxy settings file and contains neither inference credentials nor user model settings. |
| Refresh | Five minutes by default. Automatic refreshes send `If-None-Match` when an ETag is known. A `304` renews the memory and disk cache without notifying the host. An explicit `refresh()` fetches unconditionally unless it joins a request already in progress. |
| Failure | Transport errors, HTTP 408 and 5xx can trigger up to two retries in the same round, with exponential backoff starting at 200 ms plus jitter. The default 10-second deadline covers the entire round and response body. The egress pool still handles 429, and the catalog does not retry early when the server sends a valid `Retry-After`. If the round fails, the bridge keeps the last list; automatic refresh waits at least 60 seconds, or longer when the server sends a longer `Retry-After`. An explicit `refresh()` can still retry immediately, and the bridge does not fall back to V1. |
| Lifecycle | `modelRefreshIntervalMs: 0` disables polling but still allows startup and on-demand refresh. The host is notified on the first list and when the list changes. |

The catalog uses the pinned OpenCode 2.3.0 release CLI header `User-Agent: opencode/latest/2.3.0/cli`. The inference `userAgent` setting does not affect it.

`api.chat-completions.base_url` is used for inference only; discovery never contacts that address in the background. Reasoning replay uses `api.chat-completions.compatibility.reasoning_field`, effort options come from `capabilities.reasoning.effort`, and the output limit comes from `limit.output`. **Discovery does not probe `/models` or send inference credentials.** As with the official client, a catalog entry is not a live availability guarantee. If the catalog still lists an unserved model, inference may return `Model is unavailable`; the bridge does not hide the entry or switch models on that error.

## 4. Messages and attachments

Message mapping (DSH → wire):

| DSH | Wire |
|---|---|
| `options.system` / `role:system` | folded into the leading `system` (§2.2) |
| `role:developer` | dropped; tool changes are already in `options.tools` |
| `role:tool` | `{role:tool, tool_call_id, content}`; empty result sends `''` |
| `role:assistant` | `content` texts joined with `''`; `null` only when tool calls exist and no text; `reasoning_content` when reasoning exists or the model requires it |
| user content | text/`image_url` kept in order on vision routes |

**Reasoning replay**: when the catalog declares a reasoning field (e.g. big-pickle), every assistant row replays it (empty string when no reasoning). Optional trimming (`trimCompletedReasoning`) removes only completed-turn reasoning, verified by message id + SHA-256; in-flight/failed/interrupted chains are kept; affects new requests only, never deletes local history.

**Images**: [image-input.ts](src/image-input.ts) uses only the public attachment API, never guesses store paths; only routes declaring `image` input read bytes. Default budgets 4 MP, 1 MiB per image, 20 MiB total, 20 occurrences; over budget returns `IMAGE_OFFLOAD_REQUIRED`, never silently drops. Tool-result images are hoisted after the contiguous tool-result group as one associated user message.

## 5. Tool execution

After the model issues a call, execution and permissions stay in DSH; the bridge adds no separate flow.

- Returned calls keep id, name and raw argument bytes; lookup and schema validation are DSH's. The batch is buffered until `finish_reason:tool_calls`; a truncated batch returns `TOOL_BRIDGE_INCOMPLETE` and dispatches nothing.
- DSH's existing tools handle direct `subagent` and `skill` calls, including model selection, permissions, and result delivery. On 0.2.x, `execute` borrows the current step's tool set; from 0.3.0 it pins bindings from the step's declarations. Both paths exclude `subagent`, `skill` and `execute` from nested dispatch without changing the outer tool set.
- The adapter drops placeholder calls. In Code Mode, it also drops calls to anchors and other tools not admitted for direct calls, and logs a warning.
- **Code Mode execution side**: on 0.2.x, `execute` is an ordinary registered tool whose body delegates to a `PtcExecutor` running `run_code`, reusing DSH's native PTC sandboxed runtime and guarded nested dispatch. From 0.3.0, `execute` is a named `PtcToolRegistry` entry that the bridge includes through `AgentToolRegistry` for Agents using its provider; bindings are pinned from the host's `ToolStep`. Nested calls go through DSH permissions and dispatch on both paths. The executor package or registry is imported as an optional capability; when it is missing the bridge logs a warning and turns Code Mode off. Enabled only on free routes admitting `execute`; without PTC support it falls back to direct declaration. Verified offline: simple answer, four-step read/write, six-step task with parallel reads and `edit` (`docs/evidence/codemode-complex-test-2026-11-17.json`). Known boundary: the SDK renders parameters as TypeScript types and cannot express numeric caps like `read`'s `limit<=2000`, so the model may guess large, get refused, then correct (same as native PTC rendering).
- **Automatic titles**: `title-gate` allows an automatic title request only after the turn's `turn/end` when the session's primary request uses a provider configured in this plugin's `providers`; sessions whose primary model uses another provider keep the host's normal cadence even if the title request reaches the bridge through the shared auxiliary model. The gate reads the session main request's `requestHeader().config.provider` first, falls back to `request/header` events or the session log snapshot when that API is unavailable, and does not delay when the primary route cannot be confirmed. A failed, cancelled, blocked or `max-tokens` turn skips the request for a bridge-primary session and keeps the default title; a manual refresh with no running turn still passes. The title service's own timeout starts when the provider call is created (60 seconds by default here), so a long reply may get no automatic title. A title request that arrives after the turn ended is best-effort and may still send once.

## 6. Error handling and diagnostics

- **Streaming**: on `https://opencode.ai`, the adapter parses complete SSE events. `[DONE]` ends reading; a missing or unknown `finish_reason` or an explicit `network_error` can be retried by DSH (`STREAM_CLOSED`) when no unconfirmed tool batch is present, even after text or reasoning appears. Only an unclassified failure at the transport or response-read boundary enters the new retry surface: before any tool-call block is emitted it is `STREAM_FAILED` without output and `PARTIAL_STREAM_ERROR` after text or reasoning, both using the same DSH retry budget; other local failures in tool preparation or caller callbacks keep the non-retryable `UNKNOWN`. DSH keeps the failed fragments in the session log and displays the new attempt in the same place in chat. Conflicting terminal frames, filtered content and malformed events do not trigger this retry; after text or reasoning, they keep `PROVIDER_STREAM_ERROR` instead of being reported as `PARTIAL_STREAM_ERROR`. Incomplete tool batches are not dispatched or retried, and cancellation stays `ABORTED`. Once a tool-call block starts, an unclassified transport-boundary stream failure uses the non-retryable `TOOL_BRIDGE_INCOMPLETE`. Custom relays can still end non-tool replies with `[DONE]` alone. The selected route determines parsing; redirects do not switch protocols.
- **Usage**: official routes read `usage` from the response or its first choice. DSH counts uncached input, cache reads, and cache writes separately. The bridge subtracts cache counts from the provider's prompt total and only reports a consistent overall total. Reasoning tokens are not counted twice in output.
- **Free-tier refusal**: 429 + `FreeUsageLimitError` → `FREE_USAGE_LIMIT`. The turn ends without an automatic retry or a retry delay; the raw `Retry-After` stays in diagnostics. The log normally records `free_usage_limit` without inferring quota exhaustion. It still records `endpoint_unavailable` when the upstream returns the exact endpoint-unavailable message.
- **Wait scope**: new requests inherit no per-model wait; no in-memory model lock, no cooldown files; upgrade clears legacy files.
- **Transient rate limit**: retries scheduled by DSH (max 4, initial 2s, jitter 0.2); retryable wait capped at 15 min, raw value in diagnostics.
- **Clear cooling**: one RPC synchronously clears pool waits, backoff counters and legacy files; no restart needed.
- **Cancellation**: caller cancellation or plugin unload ends the wait for headers, SSE, or an HTTP error body. After an early `[DONE]`, the bridge cancels the unread body and releases the JavaScript reader. With `wreq-js@3.3.0`, loopback tests show the connection closing after cancellation once headers have arrived; 3.2.0 did not, which is why the dependency was upgraded. The existing request deadline is unchanged.

Per official v2.3.0 error classification and ModelRetry: quota refusal is not auto-retried; only transient/internal errors use retry waits, capped at 15 min. Official general retry budget is 10; the plugin uses 4. What is aligned is quota handling and wait scope, not replacing the host retry loop.

Upstream-change table:

| Symptom | Likely cause | Action |
|---|---|---|
| `403 FreeTierError` | identity shape refused | check UA, session headers, ≥1 tool, `<env>` block (§2). |
| `429 FreeUsageLimitError` | free-lane refusal or real quota | compare same egress/model/time; the error name cannot confirm IP quota. |
| `400 MissingSessionID` | missing session header | session generation broken. |
| endpoint `404`/`426` | route migration | re-read `api.chat-completions.base_url` from the catalog. |
| empty catalog | catalog request failed | check logs; last snapshot retained. |

**Diagnostics**: failed requests append `request shape` and `tool schema shape` summaries sharing the `request` id; success summaries only at `debug`. Summaries carry metadata only (path, transport, bytes, roles/lengths, env-block count, image count, tool pairing, schema structure stats), never bodies, arguments, results, images or secrets; caps 8 MiB/512 messages/128 tools/8192 nodes/depth 32, over-cap marked `capped`. `transport:configured` only means a dedicated transport was set, not TLS byte proof.

**Log rotation**: the logger checks file size before writing. By default, it keeps up to five files including the active one, at up to 512 KiB each, dropping the oldest file first. A cleanup pass runs at startup and once an hour while the plugin is running. It removes records older than seven days by timestamp, preserving newer records in the same file. Oversized files keep only the newest complete lines that fit. If rotation or a disk write fails, the logger buffers failed records in memory rather than growing an oversized file.

**Log level**: `logLevel` sets the starting level and defaults to `warn`. The log-level selector in Settings changes the current plugin instance's runtime level immediately through the log service's `level` operation, then shows the level the service reports. The logger records according to that level, and the panel reads and filters its view with the same level; `off` stops recording. The selection is not saved back to the configuration, so a plugin restart returns to the configured value. If another caller changes the level, such as the `level` action of the `opencode_bridge_log` tool, the next read or Refresh makes the panel adopt the level reported by the service.

**Safety & privacy**: no credentials read beyond the configured `apiKey`; proxy URLs redacted in all logs/UI; image data never logged at any level (test-asserted); no new `exec`/`spawn`.

## 7. Configuration

| Key | Default | Purpose |
|---|---|---|
| `baseUrl` | `https://opencode.ai/inference/v1` | relay base |
| `apiKey` | `public` | signed-out sentinel |
| `userAgent` | `opencode/latest/2.2.0/cli` | identity UA |
| `userAgentAttribution` | `false` | append DSH attribution |
| `client` | `cli` | `x-opencode-client` |
| `requestIdHeader` | `false` | send `x-opencode-request` (1.x) |
| `tracing` | `true` | send `b3`/`traceparent` |
| `bunTransport` | `true` | use Bun-shaped TLS when available |
| `toolStrict` | `true` | add `strict:false` to tools |
| `minOutputTokens` | `32000` | output-limit floor |
| `project` / `projectDirectory` | `global` / `''` | explicit project / derivation dir |
| `providers` | `['opencode-bridge']` | served provider routes |
| `includeDeprecated` / `extraModels` | `false` / `[]` | catalog filter/append |
| `requestTimeoutMs` | `600000` | per-request deadline |
| `modelRefreshIntervalMs` | `300000` | catalog refresh; 0 disables polling |
| `trimCompletedReasoning` | `false` | context trimming |
| `toolResultImages` | `true` | forward tool images on vision routes |
| `requestImagePixelBudget` / `requestImageMaxBytes` / `maxRequestImageBytes` / `maxRequestImages` | `4194304`/`1048576`/`20971520`/`20` | image budgets |
| `proxies` / `proxyCooldownMs` / `proxyStorePath` | `[]`/`60000`/`''` | egress pool |
| `logLevel` / `logDir` | `warn`/`''` | Minimum log level / log directory (empty uses the default) |
| `logMaxBytes` / `logMaxFiles` | `524288`/`5` | Bytes per log file / files retained (including the active file) |
| `logMaxAgeDays` | `7` | Days to keep; `0` disables age cleanup, not size rotation |

## 8. Testing

```bash
node node_modules/typescript/bin/tsc -p tsconfig.json   # build
node --test tests/*.test.mjs                            # full offline suite
```

All offline; `tests/*-live.mjs` probes need explicit `--run` and refuse to overwrite existing reports.

| Suite | Coverage |
|---|---|
| `current-protocol`/`alignment`/`gateway-requirements`/`official-fidelity` | wire shape, headers, tool declarations, `<env>`, placeholder, preventive camouflage |
| `bun-transport` | captured cipher/extension config |
| `bridge-integration`/`bridge-stream` | batch atomicity, stream assembly |
| `reasoning-*` | replay, trimming eligibility |
| `image-*`/`vision-*` | attachment projection, budgets, tool-image hoisting |
| `retry-integration`/`proxy-rotation` | server waits, pool cooling, no-replay |
| `project-identity`/`request-waits`/`official-cooldown-policy` | identity derivation, legacy cleanup, instant clearing |
| `catalog-*`/`log-*`/`client-boot`/`references`/`evidence-links` | catalog, redaction, settings, credits & evidence consistency |

Live probes (consume real quota): `smoke`, `tool-loop-live` (one three-round session, 10 checks, `docs/evidence/tool-loop-live-2026-11-14.json`), `proxy-live`, `vision-compat-live`, `reasoning-*`, `wire-dump`, `official-client-ab-live` (same-host same-model comparison vs the official CLI, `docs/evidence/official-client-comparison-2026-11-17.json`: 7/52 synthetic tools, 52 tools + 60 KB prompt, max ~72 KB). A fully green offline suite can still be wholly refused by the gate (before 1.0.4, 418 offline tests passed while every real request was refused), so shape problems must be found live.

## 9. Document maintenance rules

- This file and the [Chinese version](TECHNICAL.md) change together; user-visible features, protocol principles, recorded constants, build/release flow or version changes update both. Version changes also sync the README install commands in both languages to match `package.json`'s `version` (`tests/readme-version.test.mjs` enforces).
- **When plugin logic changes, this technical design must be updated in both languages**, and the whole document re-read to keep the context coherent, the structure clear and nothing ambiguous; do not patch one spot and leave contradictions elsewhere.
- Every change to the plugin (feature, fix, protocol, docs) is recorded in the standalone changelog ([CHANGELOG.us.md](CHANGELOG.us.md)/[CHANGELOG.md](CHANGELOG.md)); this file keeps no separate change log.
- Consulting a new project updates [README credits](README.us.md#references-and-credits) and §10 here.
- Two evidence rules (`tests/evidence-links.test.mjs` enforces): every referenced file ships with the repo (captures go in [`docs/evidence/`](docs/evidence/README.md)); never mention unpublished content.

**Re-deriving a constant**: the constants here (UA, headers, tool shape, TLS parameters) are dated observations. When upstream changes make one stale, re-measure it instead of guessing:

1. Capture with the installed official client: local loopback endpoint, isolated config, local fake model; record request headers, body and TLS `ClientHello`.
2. Compare against the current values in `buildHeaders`/`buildChatMessages`/`BUN_TLS_EMULATION`.
3. Change only what the capture contradicts, in the capture's direction.
4. Add or update an assertion pinning the value in `tests/`.
5. Sync this file and the Chinese version, and record it in the CHANGELOG.

## 10. Community projects consulted

Every protocol behaviour comes from measuring the official client, not from any community project. The projects below were compared during design only. **No code was copied from any of them.**

| Project | Relationship | Licence |
|---|---|---|
| [FishBottle7/opencode2dsh](https://github.com/FishBottle7/opencode2dsh) | Peer adapter; compared tool-filling and config | MIT |
| [x5427876/dsh-opencode-free](https://github.com/x5427876/dsh-opencode-free) | Peer adapter; compared aliasing and call blocking | MIT |
| [DragonHorizon-xtihc/dsh-connect-opencode-free](https://github.com/DragonHorizon-xtihc/dsh-connect-opencode-free) | Peer adapter; compared placeholder suppression | MIT |
| [1624318455/dsh-plugin-adapter](https://github.com/1624318455/dsh-plugin-adapter) | Peer adapter; earlier tool-filling | MIT |
| [randomix777/dsh-opencode-zen](https://github.com/randomix777/dsh-opencode-zen) | Peer adapter; compared catalog refresh and caching | MIT |
| [seonzzy/dsh-zen-adapter](https://github.com/seonzzy/dsh-zen-adapter) | Peer adapter; compared catalog discovery | MIT |
| [jasonxu114514/opencode2api](https://github.com/jasonxu114514/opencode2api) | Read only its issues on free quota decaying per egress IP | GPL-3.0 |

opencode2api is GPL-3.0; only its issues were read and no code was used, so its licence does not bind this project; re-evaluate compatibility before ever using its code. This section and the README's matching section are one list; update both together.
