<p align="center"> <img src="https://raw.githubusercontent.com/Vikrant-Aleph/dsh-opencode-bridge/main/icon.webp" width="128" height="128" alt="OpenCode Bridge icon"> </p>

<h1 align="center">OpenCode Bridge</h1>

<p align="center"> <a href="https://www.npmjs.com/package/dsh-opencode-bridge"><img src="https://img.shields.io/npm/v/dsh-opencode-bridge?logo=npm" alt="npm version"></a> <a href="https://dshfind.com/en/plugins/Vikrant-Aleph/dsh-opencode-bridge?ref=badge"><img src="https://dshfind.com/api/badge/Vikrant-Aleph/dsh-opencode-bridge?lang=en" alt="dshfind"></a> <a href="https://www.npmjs.com/package/dsh-opencode-bridge"><img src="https://img.shields.io/npm/dt/dsh-opencode-bridge?logo=npm&label=Downloads" alt="Total npm downloads"></a> <a href="https://github.com/Vikrant-Aleph/dsh-opencode-bridge/stargazers"><img src="https://img.shields.io/github/stars/Vikrant-Aleph/dsh-opencode-bridge?logo=github" alt="GitHub stars"></a> <a href="https://github.com/Vikrant-Aleph/dsh-opencode-bridge/commits/main"><img src="https://img.shields.io/github/last-commit/Vikrant-Aleph/dsh-opencode-bridge" alt="Last commit"></a> <a href="LICENSE"><img src="https://img.shields.io/github/license/Vikrant-Aleph/dsh-opencode-bridge" alt="License"></a> <a href="https://www.npmjs.com/package/dsh-opencode-bridge"><img src="https://img.shields.io/node/v/dsh-opencode-bridge?logo=node.js" alt="Node.js requirement"></a> </p>

[中文](README.md) | English

Use [OpenCode](https://opencode.ai)'s free models in [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH), with no OpenCode account or API key needed. Optional context trimming and egress rotation are included.

![Where OpenCode Bridge sits in DSH: the DSH agent loop calls this plugin through its LlmAdapter, and the plugin requests the opencode.ai gateway using the official client protocol](https://raw.githubusercontent.com/Vikrant-Aleph/dsh-opencode-bridge/main/assets/dsh-opencode-bridge-updated-en.webp)

## Features

**Impersonates the official OpenCode client so DSH can use OpenCode's free models.**

It reproduces the official client's request headers, the request shape the gateway requires, and the TLS and HTTP fingerprints. It is an `LlmAdapter`, so it plugs into DSH's existing loop: the agent loop, permissions and tool execution stay with DSH, and DSH resolves every tool call itself. What the gateway does and does not check is described [below](#how-opencode-identifies-a-client).

Also included:

- **Automatic model refresh.** Startup reads the cache or uses the bundled snapshot if no usable cache exists. The bridge refreshes the OpenCode V2 catalog every five minutes by default and keeps the last good list if a refresh fails. Discovery does not probe the inference gateway. A listed model may still be unavailable when you call it.
- **Optional context trimming.** Clears reasoning only from confirmed completed turns, off by default.
- **Optional egress rotation.** Uses several HTTP(S) or SOCKS proxies in order, trying the next available entry when a connection fails.
- **Deferred automatic titles.** When a session's primary request uses a provider registered by this plugin, its automatic title is generated after the reply finishes, so the title request does not add upstream concurrency through the bridge while the main reply is still running, reducing the risk of refusal under heavy concurrency. A failed or cancelled turn keeps the default title; a reply that outlasts the title timeout may get no automatic title. Even if the shared auxiliary model or Session titles selects OpenCode Bridge, sessions whose primary model uses another provider keep the host's normal title cadence.

> [!IMPORTANT]
> **OpenCode applies usage limits to free models by public IP.** Heavy use from the same IP can cause later requests to be refused, including requests from other users sharing that IP.

## Install

If this version is not yet on npm, download the `.tgz` from [GitHub Releases](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/releases) and use the local install command below.

### In DSH Desktop

1. Open **Plugins** in the sidebar, then click **Add plugin** in the top-right corner.
2. Enter:

   ```text
   dsh-opencode-bridge@1.4.6
   ```

3. Prefer the official npm registry under **Installation source**; mirrors may lag.
4. Click **Install** and wait for completion.

### From the command line

```sh
   dsh plugin --profile desktop add dsh-opencode-bridge@1.4.6
```

Replace `desktop` with your profile. If `dsh` is not on your `PATH`:

```sh
   npx @deepseek-ai/dsh plugin --profile desktop add dsh-opencode-bridge@1.4.6
```

Then pick a model under **OpenCode Bridge** in the model picker. If none appears, restart that DSH profile.

No API key or hand-edited configuration is needed. Model-list changes reach the picker without restarting the plugin. Refresh intervals and the rest of the configuration are in the [configuration reference](TECHNICAL.us.md#7-configuration).

## Cumulative downloads

![Cumulative npm downloads from the first release through the latest statistics day](https://raw.githubusercontent.com/Vikrant-Aleph/dsh-opencode-bridge/generated-data/npm-downloads/downloads.us.svg)

Includes the full history since the first release, summed from [npm's official daily statistics](https://github.com/npm/registry/blob/main/docs/download-counts.md) and updated automatically each day. The chart shows its cutoff date.

## How OpenCode identifies a client

Everything below was measured one variable at a time, from a single runtime, against the real gateway.

### What the gateway checks

| Requirement | What we measured |
|---|---|
| `User-Agent` | Use an official client identifier; the plugin defaults to the captured `opencode/latest/2.2.0/cli`. |
| **At least one declared tool** | An empty `tools` array is refused. |
| **An `<env>` block in the system prompt** | A 177-byte prompt containing nothing but that block passes. The same prompt without it is refused. |
| **Tool name shape** | An unrecognized name with underscores, dashes, dots or capitals is refused; a name the gateway recognises may carry separators. The plugin converts names. |
| **Tool declaration content** | Declaring many rich tools at once (real descriptions + complex schemas) is refused; a same-size neutral tool block passes. |
| **`skill` description** | The recognized `skill` description is fingerprinted: DSH's own wording is refused, the official text passes; the plugin always sends the official description for the direct `skill` tool. |

These checks are satisfied by the official client's own form, which is why they work as a client check. A user can rewrite the system prompt and prune the tool list, but the client still appends an `<env>` block and still declares tools. The declaration-content check is satisfied by the official client's Code Mode: only a few tools on the wire, the full catalog in the system prompt. The plugin uses Code Mode for the free models too.

Tool names are easy to misread: the gateway answers a non-conforming name with `FreeUsageLimitError`, the same error it returns when the quota is spent. The plugin converts names on the way out and restores the original on the way back, so tool calls are unaffected.

### What the gateway does not check

Unchecked things come in two kinds, and the plugin treats them differently.

**One kind is always-sent official detail the gateway does not currently compare.** The plugin still replicates it as insurance: if a future gate starts comparing item by item, this traffic remains indistinguishable from the official client. At the transport layer that is the TLS/HTTP fingerprints (next chapter); at the body and system-prompt layer it is a set of camouflage details (see "Preventive body & system-prompt camouflage" below). None was a gate condition in the 2026-11-17 probes; removing them still passes.

**The other kind is content left to the user by design.** The gateway ignores it, so the plugin does not imitate it: the system-prompt body, the tool-list content, and the specific tools in a Code Mode catalogue.

### Scope and evidence

"Currently" = **2026-11-17** (last live probe; this file updated 2026-11-18). All of the above are observations from 2026-11-13 through 2026-11-17, not a specification. The full evidence trail and the hypotheses that were ruled out are in the [camouflage policy](CAMOUFLAGE.us.md).

## TLS and HTTP fingerprint camouflage (not currently checked — preventive)

**Status: aligned; as of 2026-11-17, necessity unproven.**

It exists to cover fingerprint checks that may be added later, and to make this traffic indistinguishable from the official client at those layers.

### TLS fingerprint

Node cannot express the official handshake. OpenSSL orders extensions itself and offers no post-quantum key share, producing a different hello (roughly 270 bytes against 1482). The plugin therefore delegates the handshake to [`wreq-js`](https://github.com/sqdshguy/wreq-js), a Rust engine on BoringSSL, the same underlying TLS library the official client uses.

| Element | Value |
|---|---|
| Cipher suites | The captured 17, in capture order, starting `TLS_AES_128_GCM_SHA256`, `TLS_AES_256_GCM_SHA384`, `TLS_CHACHA20_POLY1305_SHA256` |
| Supported groups | `X25519MLKEM768`, `X25519`, `P-256`, `P-384`. The default profile also offers a bare `MLKEM768` group; the official client does not have it, so it is removed |
| Signature algorithms | The captured 11, in order. Two are easy to get wrong: `0x0807` is **ed25519**, not `rsa_pss_pss_sha256` (that is `0x0809`), and `0x0603` is `ecdsa_secp521r1_sha512`, written `ECDSA+SHA512` by BoringSSL |
| Extensions | The captured 12, in capture order, with GREASE, ECH and ALPS disabled |
| ALPN | `http/1.1` only. The official client never offers `h2`, so HTTP/2 settings are not part of its fingerprint |
| Result | A 1482-byte `ClientHello`; byte-identical to the capture once random fields, session id and key-share payloads are normalised |

### HTTP fingerprint

| Element | Detail |
|---|---|
| Header names and casing | `Authorization`, `Content-Type`, `User-Agent`, `Connection`, `Accept`, `Host`, `Accept-Encoding`, `Content-Length` are capitalised as captured; the custom `b3`, `traceparent` and `x-opencode-*` headers stay lowercase |
| Header order | The captured order, including `Host`, `Accept-Encoding` and `Content-Length` in positions 14-16, supplied explicitly because the transport would otherwise append them at the end |
| `Accept-Encoding` | `gzip, deflate, br, zstd`, Bun's default; Node's default omits `br` and `zstd` |
| `Connection` | `keep-alive`, over a persistent pooled connection reused across turns |
| Deliberately absent | No `sec-ch-ua*`, `sec-fetch-*`, `priority` or `accept-language`. Browser emulation adds these by default and the official client never sends them, so they are explicitly suppressed |

The resulting request **headers** (dynamic values normalised) match the capture apart from `x-opencode-project`, which is derived from the working directory. This is a header-shape comparison, not a whole-request byte match: the bodies differ in size because the prompts differ (23,073 bytes captured vs 951 in the plugin example).

`wreq-js` is an **optional** dependency. Without its native binding the plugin falls back to plain `fetch`, losing the TLS alignment but still working. In some proxy setups plain `fetch` cannot connect at all, so the transport has value beyond fingerprinting.

## Preventive body & system-prompt camouflage (not currently checked)

**Status: aligned to the official source, but as of 2026-11-17 none is a gate condition.**

Beyond the transport, the official client always sends a set of details in the body and system prompt. The gateway does not currently compare them; the plugin copies them only so a future item-by-item gate cannot distinguish it. Item by item (source locations in TECHNICAL §2.2):

| Element | Official behavior | Note |
|---|---|---|
| Date line | System prompt always carries `Today's date: <date>` | Frozen at session start, not recomputed per request |
| `<env>` intro & 5th line | An intro sentence before the block; a tmp-preference line inside | Official default wording, copied as insurance |
| env field derivations | `Workspace root folder` = worktree root; git flag via upward discovery | Reports the repo root even from a subdirectory |
| Multi-turn changes | Date/env changes go in `<system-update>` user messages | The system baseline is not re-appended |
| Output limit | Primary requests always send `max_completion_tokens` | Catalog default 32000 |
| Reasoning replay | A catalog reasoning field replays an empty string on every assistant message | e.g. big-pickle |
| Body key order | `model, messages, tools, stream, stream_options, …` | `tools` before `stream` |

## Optional context trimming

Open **Settings → OpenCode Bridge → Context trimming** and enable **Trim reasoning from completed turns**. Off by default (full replay).

Only reasoning from confirmed successful turns is cleared; the current tool chain and uncertain or interrupted history stay intact, and required `reasoning_content` fields are still sent. The setting affects new requests only, leaves local history untouched, and does not interrupt a running request. Savings depend on the upstream, and DSH's local estimate may still count the full history. Turn it off if continuity suffers.

## Optional egress rotation

Without configuration the plugin connects directly.

1. Open **Settings → OpenCode Bridge → Egress rotation (optional)**.
2. Add proxies one at a time, such as `http://127.0.0.1:7890` or `socks5h://127.0.0.1:1080`. `direct` (this machine) can stay in the list.
3. Use **Test all** to check connectivity. Cooling entries are skipped so no early request is made. Adding or removing an entry saves and applies immediately.

Entries are tried in list order; connection failures cool an entry temporarily. **Clear cooldowns** immediately clears live egress waits and legacy cooldown records, without restarting.

A `FreeUsageLimitError` ends the current run without automatic retries, egress rotation or a saved model cooldown. Sending another message makes a new upstream request. DSH makes at most four automatic retries for transient throttling and transport stream drops, whether or not text or reasoning has appeared, accepting server-requested delays of at most 15 minutes. If a retryable stream fails after output starts, chat shows the new attempt in the same place and the session log keeps the failed fragments. Content filtering, protocol errors, unconfirmed tool batches and cancellation do not trigger this retry.

**HTTP(S), SOCKS4/4a and SOCKS5/5h** are supported.

## Important notes

- **Unofficial project.** Not affiliated with OpenCode or DeepSeek. Upstream protocols, models and free quotas can change; continued availability is not guaranteed.
- **Code Mode and DSH versions.** DSH 0.2.x runs Code Mode through the optional PTC executor package. DSH 0.3.0 uses the host's PTC tool registry, where the bridge registers `execute` per Agent; only agents using an OpenCode Bridge model see it, and no PTC preset switch is needed. Without PTC support the adapter falls back to direct declaration. Loaded and registered on 0.3.0-rc.1; upstream refusals are still possible.
- **Third-party processing.** Model requests go to OpenCode's service and, if configured, through your proxy. Do not send content you would not entrust to those parties.
- **Attachments.** Image input follows each model's declared capability. DSH prepares request versions and applies the image budgets and offload decisions; ordinary files travel as text handles. Image bytes and data URLs never reach the diagnostic logs.
- **Credentials and logs.** Proxy passwords are stored in plaintext locally. SOCKS authentication is not encrypted by SOCKS itself. Use proxies and networks you trust, do not publish the configuration file, and check logs and screenshots before sharing them.

## Troubleshooting

Diagnostic logs keep up to seven days of records, in at most five files of 512 KiB each by default. When the active file fills up, it rotates. If all file slots are in use, the oldest file is dropped. You can change the retention period, file size, and file count in the [plugin configuration](TECHNICAL.us.md#7-configuration). Choosing **Log level** in **Settings → OpenCode Bridge → Diagnostic log** applies immediately to the current plugin instance. Successful-request summaries are recorded only at `debug`, and `off` stops recording. The choice is not saved to the configuration; a plugin restart returns to the configured `logLevel`.

| Problem | What to try |
|---|---|
| No models after installation | Check the target profile, confirm the plugin is enabled, restart DSH, verify network access. |
| HTTP 429 / `FreeUsageLimitError` | OpenCode declined the free request. The error alone cannot distinguish an exhausted quota from other free-tier restrictions. If the log includes `serverRetryAfterMs`, use the upstream wait hint (in milliseconds) before trying again, or use a model provider you are authorized to access. Clearing local cooldowns cannot lift the upstream refusal. |
| Other HTTP 429 | Retry later. If it persists, check that the plugin is up to date. With proxies configured, check their status in Settings. |
| HTTP 403 or 503 | Check for plugin updates and upstream status, then retry. These do not trigger proxy failover. Report persistent cases. |
| Tool calls fail | Check the **Diagnostic log** tab; a call DSH never declared cannot be dispatched. |

For bugs or feature requests, [choose an Issue form](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/new/choose) and include versions, reproduction steps and expected versus actual behaviour. Redact logs first. Never include API keys, proxy passwords or private conversations.

## Development and documentation

<details> <summary>Build and install from source</summary>

Requires **Node.js ≥ 20.18.1** and pnpm; Node.js 22 or 24 LTS is recommended.

```sh
git clone https://github.com/Vikrant-Aleph/dsh-opencode-bridge.git
cd dsh-opencode-bridge
pnpm install
pnpm build
pnpm test
```

Build output is not committed. To install a local build:

```sh
pnpm pack
   dsh plugin --profile desktop add ./dsh-opencode-bridge-1.4.6.tgz
```

</details>

[Technical documentation](TECHNICAL.us.md) ([中文](TECHNICAL.md)) covers the wire protocol, module layout, full configuration, testing and maintenance rules.

## References and credits

Every protocol behaviour was established by measuring the official client. The captures and the principles derived from them are collected in the [camouflage policy](CAMOUFLAGE.us.md). The design stage also compared the following community projects, to decide which approaches were worth following and which were not. No code was copied from any of them.

- [FishBottle7/opencode2dsh](https://github.com/FishBottle7/opencode2dsh)
- [x5427876/dsh-opencode-free](https://github.com/x5427876/dsh-opencode-free)
- [DragonHorizon-xtihc/dsh-connect-opencode-free](https://github.com/DragonHorizon-xtihc/dsh-connect-opencode-free)
- [1624318455/dsh-plugin-adapter](https://github.com/1624318455/dsh-plugin-adapter)
- [randomix777/dsh-opencode-zen](https://github.com/randomix777/dsh-opencode-zen)
- [seonzzy/dsh-zen-adapter](https://github.com/seonzzy/dsh-zen-adapter)
- [jasonxu114514/opencode2api](https://github.com/jasonxu114514/opencode2api). Consulted only for its issue discussion of the free allowance decaying with egress IP; no code was used (that project is GPL-3.0)

Thanks to [@Serg2000Mr](https://github.com/Serg2000Mr) for contributing the Russian UI localization ([PR #9](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/pull/9)).

Thanks to [@MPFROC](https://github.com/MPFROC) for fixing Code Mode when a DSH execution host wraps tool definitions ([Issue #10](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/issues/10), [PR #11](https://github.com/Vikrant-Aleph/dsh-opencode-bridge/pull/11)).

## License

Licensed under [MIT](LICENSE).
