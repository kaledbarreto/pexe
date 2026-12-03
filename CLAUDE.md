# 🐟 Claude Context File: Project Architecture & Rules

This file serves as the single source of truth for the project's technical memory, constraints, architecture, and roadmap. The AI agent must read this file before performing any task and update it immediately after any structural changes, file creations, or feature completions.

---

## 🛡️ 1. Immutables & Architectural Constraints (Do Not Violate)

* **100% Stateless Architecture:** Absolutely NO persistent databases (SQL, NoSQL, MongoDB, Supabase, Redis) or local file writes (JSON, CSV) for state/guild management. All data, validations, and concurrency checks must be resolved at runtime using the in-memory cache populated at startup (`guild.members.cache`). **Single exception:** voice-hour totals (`horas-call`) are persisted as a JSON attachment on a Discord message (see `src/utils/horasCall.js`) — still no DB and no local files.
* **Member Cache Strategy:** `ready.js` calls `guild.members.fetch()` once at startup for every guild, populating the cache. All runtime operations (duplicate checks, role verifications) must use `guild.members.cache` — never call `guild.members.fetch()` inside interaction handlers to avoid Gateway rate limits.
* **Framework & Version:** Node.js (v22.12+, required by `@discordjs/voice`) with `discord.js` version 14 (`^14.14.1`). Strict adherence to v14 syntax (e.g., proper GatewayIntentBits, Partials, and SlashCommandBuilder execution format).
* **Command & Event Handler Pattern:** The project uses a dynamic file-scanning bootstrap.
    * Individual features must be fully encapsulated into isolated files under `src/commands/<category>/`.
    * Global event listeners must live under `src/events/<category>/`, organized by domain: `client/` (bot lifecycle), `guild/` (server events), `interaction/` (slash commands, buttons, modals), `message/` (message events), `voice/` (voice state events).
    * Both scanners operate identically: `index.js` iterates subfolders first, then `.js` files within each — making both systems symmetrical and extensible without touching the engine.
    * `src/index.js` acts as the immutable engine orchestrating the dynamic imports.
* **Ephemeral UI Feedback:** All user validation failures, background processes, or error logs must use `flags: MessageFlags.Ephemeral` (imported from `discord.js`). Never use the deprecated `ephemeral: true` option.
* **Security:** Hardcoding tokens (`DISCORD_TOKEN`, `CLIENT_ID`) is strictly prohibited. Use `process.env` backed by a local `.env` file (Git ignored). Role IDs are hardcoded as named constants at the top of the file that uses them.
* **Feature Flags via `config.json`:** Enabling/disabling features is done by editing `config.json` at the project root and restarting the bot. Disabled commands are filtered out of the registration payload in `ready.js` and simply don't appear in Discord.

---

## 💻 2. Coding Standards & Boilerplates

### Command Contract Requirements
Every new command created under `src/commands/<category>/<command>.js` must export an object containing exactly two properties:
1. `data`: An instance of `SlashCommandBuilder` defining the name, description, and arguments.
2. `execute`: An asynchronous function that receives the `interaction` context object and runs the logic.

### Feature Flag Convention
Every new command must have a matching key added to `config.json` under `"features"`. The key must match the command's `data.name` exactly. Commands without a key in `config.json` are treated as enabled by default (`!== false`).

### discord.js v14 Deprecation Rules
To avoid runtime warnings, always follow these patterns (v15 breaking changes already enforced here):
- **Ephemeral replies:** use `flags: MessageFlags.Ephemeral`, never `ephemeral: true`
- **Fetching the reply after sending:** use `withResponse: true` instead of `fetchReply: true`. The return is `{ resource }` — access the message via `resource.message`
- **Client ready event:** use `name: 'clientReady'`, never `name: 'ready'`

### Error Resilience
All runtime interactions must be wrapped in `try/catch` blocks. Separate `try/catch` per independent operation (e.g., nickname change and role assignment in separate blocks) so one failure doesn't mask the other. The global `error` event on the Client is handled by `src/events/client/error.js` to prevent process crashes on unhandled Gateway errors.

---

## 📊 3. Current Project State

### Environment Variables (`.env`)
| Variable        | Required | Description                                                                                                                                                             |
| --------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DISCORD_TOKEN` | Yes      | Bot token from the Discord Developer Portal                                                                                                                             |
| `CLIENT_ID`     | Yes      | Application ID from the Discord Developer Portal                                                                                                                        |
| `LOG_LEVEL`     | No       | Winston log level (`error`, `warn`, `info`, `debug`). Defaults to `info`.                                                                                                |
| `GUILD_ID`      | No       | If set, commands are registered to this guild only (instant updates). If omitted, commands are registered globally (up to 1h propagation). Recommended for development. |

### Feature Flags (`config.json`)
| Key              | Default | Description                                                                 |
| ---------------- | ------- | --------------------------------------------------------------------------- |
| `pexe`           | `true`  | Enables the `/pexe` command                                                 |
| `autorename`     | `true`  | Enables auto-rename + role assignment on member join                        |
| `setup-registro` | `true`  | Enables the `/setup-registro` admin command                                 |
| `cargos`         | `true`  | Enables the `/cargos` admin command                                         |
| `pexe-reacao`    | `true`  | Reacts with the guild's `:pexe:` emoji to messages that are exactly `Pexe.` |
| `simudar-audio`  | `true`  | Replies with `assets/simudar.mp3` to messages containing "simudar" (any letter repeatable) |
| `simudar-call`   | `true`  | If the "simudar" sender is in a voice channel, joins it, plays `assets/simudar.ogg`, and leaves (no chat reply) |
| `horas-call`     | `true`  | Counts each member's time in voice (only while sharing a channel with at least one other human); at 100h swaps Cardume for `CARGO_VETERANO_ID` |
| `horas`          | `true`  | Enables the `/horas [membro]` command (ephemeral call-hours + progress to 100h) |
| `leaderboard`    | `true`  | Enables the `/leaderboard [quantidade]` command (public call-time ranking)   |

### Server Role Constants
| Constant            | ID                    | Cargo                   | File                   |
| ------------------- | --------------------- | ----------------------- | ---------------------- |
| `CARGO_MEMBRO_ID`   | `681926568653750342`  | 🐟 \| Cardume            | `interactionCreate.js` |
| `CARGO_PENDENTE_ID` | `1508865619838107700` | Perdidos                | `interactionCreate.js` |
| `CARGO_REGRAS_ID`   | `936280227414425711`  | Li as Regras e Concordo | `guildMemberAdd.js`    |
| `CARGO_PERDIDOS_ID` | `1508865619838107700` | Perdidos                | `guildMemberAdd.js`    |
| `CARGO_MEMBRO_ID`   | `681926568653750342`  | 🐟 \| Cardume            | `utils/horasCall.js`   |
| `CARGO_VETERANO_ID` | `758147718068961321`  | (100h em call)          | `utils/horasCall.js`   |
| `CANAL_HORAS_ID`    | `1577150925280379052` | Canal de armazenamento (não é cargo) | `utils/horasCall.js` |

### File Mapping
* `CLAUDE.md` *(this file)* — AI context file at project root; auto-loaded by the Claude Code CLI.
* `README.md` — Human-facing project documentation: setup guide, features, and command authoring instructions.
* `.gitignore` — Excludes `node_modules/`, `.env`, logs, and IDE artifacts from version control.
* `package.json` — Project manifest; declares `discord.js ^14.14.1`, `@discordjs/voice ^0.19.2`, `dotenv ^16.4.5` and `winston ^3.19.0` as dependencies, Node ≥ 22.12 engine requirement.
* `.env` — Environment variables (Git-ignored): `DISCORD_TOKEN`, `CLIENT_ID`, and optional `GUILD_ID`.
* `config.json` — Feature flags. Each entry is `"commandName": true/false`. Filtered at startup in `ready.js`; disabled commands are never registered with Discord. Edit and restart to apply changes.
* `Dockerfile` / `.dockerignore` — Production image for the bot (`node:22-alpine`, non-root `bot` user).
* `docker-compose.yml` — Services: `bot` (the Discord bot, reads `.env`) and `deployer` (release watcher; mounts this clone at `/srv/pexe-bot` and the Docker socket).
* `.env.example` — Template for `.env`.
* `deploy/Dockerfile` + `deploy/release-watcher.sh` — Pull-based CD. Polls `GET /repos/kaledbarreto/pexe/releases/latest`; when its tag differs from the clone's HEAD tag (`git describe --exact-match`), fetches the tag over HTTPS, checks it out detached, runs `docker compose up -d --build bot`, and verifies the container is running with 0 restarts. Refuses to deploy if tracked files are dirty. No state file — deployed version = clone HEAD.
* `.github/workflows/release.yml` — On `v*` tag push (GitHub-hosted runner), creates the GitHub Release with generated notes (idempotent). Self-hosted runners are NOT used (no repo admin access).
* `.claude/skills/release/SKILL.md` — `/release [patch|minor|major|vX.Y.Z]` skill. Preflights (clean tree, on `main` synced with `origin/main`), computes next semver from the latest tag, confirms with user, runs `npm version X.Y.Z -m "chore(release): v%s"` (bumps `package.json`/lockfile, commits, tags), then `git push --atomic origin main vX.Y.Z`, verifies the Release workflow.
* `src/index.js` — Core bootstrap engine. Creates the Discord `Client`, dynamically scans `src/commands/<category>/` and `src/events/<category>/` at startup, registers all handlers, and calls `client.login()`. Intents: `Guilds`, `GuildMembers`, `GuildMessages`, `GuildVoiceStates`, `MessageContent`.
* `src/events/client/ready.js` — Registered under `clientReady`. Fetches all guild members at startup to populate the cache. If `GUILD_ID` is set, clears global commands to avoid duplicates. Clears all guild-specific command overrides. Registers only enabled commands (filtered via `config.json`) to guild or globally.
* `src/utils/logger.js` — Shared `winston` logger. Console output prefixed with `YYYY-MM-DD HH:mm:ss [LEVEL]`; appends stack for errors. Level from `LOG_LEVEL` (default `info`). All code must log via `logger.info/warn/error` — never `console.*`.
* `src/events/client/error.js` — Listens to the Client `error` event and logs it via `logger`. Prevents unhandled Gateway errors (e.g., rate limits) from crashing the process.
* `src/events/interaction/interactionCreate.js` — Central interaction router. Handles: (1) `ChatInputCommand` — routes to command handlers; (2) `Button` `trigger_registro_pexe` — checks if member has `CARGO_PENDENTE_ID` (Perdidos), if not bars them as already registered, otherwise shows the modal; (3) `ModalSubmit` `modal_registro_pexe` — strips leading "Pexe" prefix from input, validates case-insensitive duplicates against `guild.members.cache`, sets nickname to "Pexe {sobrenome}", removes `CARGO_PENDENTE_ID` and adds `CARGO_MEMBRO_ID`. Each operation (nickname, roles) has its own `try/catch`.
* `src/events/guild/guildMemberAdd.js` — Fires on every new member join; checks `config.features.autorename`, sets nickname to "Pexe", and adds `CARGO_REGRAS_ID` + `CARGO_PERDIDOS_ID` in a single `roles.add()` call. Nickname and role operations have separate `try/catch`.
* `src/events/message/messageCreate.js` — If `config.features['pexe-reacao']` isn't `false`, reacts to guild messages whose trimmed content is exactly `Pexe.` (ignores bots) with the guild emoji named `pexe`, looked up by name in `guild.emojis.cache`.
* `src/events/message/simudar.js` — Second `messageCreate` listener. If `config.features['simudar-audio']` isn't `false`, reacts to guild messages matching `/s+i+m+u+d+a+r+/i` (e.g. "siiimuudar"), ignoring bots. If `simudar-call` isn't `false` and `message.member.voice.channel` is set, it plays in the call **instead of** the chat reply; otherwise (or if the call is skipped/fails) it replies (no ping) with `assets/simudar.mp3` as an attachment. Call playback (`tocarNaCall`, returns `false` when skipped) joins that channel via `@discordjs/voice`, plays `assets/simudar.ogg` as `StreamType.OggOpus` (no ffmpeg/opus encoder needed; encryption uses native `aes-256-gcm`, DAVE via `@snazzah/davey`), waits for `Idle`, and always `destroy()`s the connection in `finally`. Skips if the bot already has a voice connection in that guild (`getVoiceConnection`) or lacks Connect/Speak.
* `assets/` — Static files shipped in the Docker image (`COPY assets ./assets`). Holds `simudar.mp3` (chat attachment) and `simudar.ogg` (same audio as Ogg Opus 48kHz, for voice playback; regenerate with `ffmpeg -i simudar.mp3 -c:a libopus -b:a 96k -ar 48000 -ac 2 simudar.ogg`).
* `src/utils/horasCall.js` — Voice-time tracker (flag `horas-call`). **Sanctioned exception to statelessness:** totals must survive restarts, so they're persisted *in Discord*, not in a DB/local file — as a `horas-call.json` attachment (`{ versao, atualizadoEm, usuarios: { userId: ms } }`) on a bot-owned pinned message in `CANAL_HORAS_ID` (found via pins, then last 100 messages; created+pinned if missing). Only tracks the guild that owns that channel. Exports `horasDe`, `ranking`, `formatarDuracao` (`Xh MMmin`) for the commands. Sessions are in memory (`userId -> last accounted ts`); every 5 min `ciclo()` accrues elapsed time, reconciles with `guild.voiceStates.cache` (covers missed events after reconnects), checks promotions, and re-uploads the JSON (`edit({ attachments: [], files })`, serialized). Flushes on SIGTERM/SIGINT. Only counts while the member shares a voice channel with at least one other non-bot member (alone or only with bots = paused); `sincronizar()` recomputes who counts from `guild.voiceStates.cache` on every channel change (join/leave/move of anyone) and in each cycle. AFK/deafened still count, bots ignored. At ≥100h, if the member has `CARGO_MEMBRO_ID` and not `CARGO_VETERANO_ID`: adds veteran first, then removes Cardume (separate try/catch). If loading fails at startup, the feature stays off for that run (never overwrites history with empty data).
* `src/events/client/horasCall.js` — Second `clientReady` listener; calls `horasCall.iniciar()` if `horas-call` isn't `false`.
* `src/events/voice/voiceStateUpdate.js` — Forwards voice changes to `horasCall.atualizarVoz()`, which re-syncs who is counting on any channel change.
* `src/commands/utility/horas.js` — `/horas [membro]`: ephemerally shows a member's call time (saved total + ongoing session via `horasCall.horasDe()`), a 10-block progress bar and time left to 100h. Replies that tracking is off if `horas-call` didn't start or the guild isn't the tracked one.
* `src/commands/utility/leaderboard.js` — `/leaderboard [quantidade]` (1–25, default 10): public embed ranking members by call time via `horasCall.ranking()` (saved total + ongoing session, only members still in `guild.members.cache`, zero-time excluded). Medals for top 3, 🏆 for ≥100h; appends the caller's own position if outside the top. `allowedMentions: { parse: [] }` so nobody is pinged. Ephemeral error if tracking is off / wrong guild / empty ranking.
* `src/commands/utility/pexe.js` — `/pexe` command; ephemerally shows WebSocket latency ("Batimento 💓") and REST latency ("Reflexo ⚡") with a themed "Pexe tá vivo!" message.
* `src/commands/admin/setup-registro.js` — `/setup-registro` admin-only command. Sends a themed embed ("Cartório do Cardume") with a "📥 Registrar-se" button to the current channel via `interaction.channel.send()`, confirming to the admin ephemerally.
* `src/commands/admin/cargos.js` — `/cargos` admin-only command with three subcommands: `adicionar`, `remover`, `substituir`. Each takes a `filtro` (free-text exact nickname) and one or two role options. Uses `guild.members.cache` to find targets and `Promise.allSettled` for parallel role updates. Reports successes and failures to the admin ephemerally.

---

## 🗺️ 4. Roadmap & Next Steps

- [x] **Step 1:** Initialize `package.json` with dependencies (`discord.js`, `dotenv`) and configure `.env` structure.
- [x] **Step 2:** Generate the core engine (`src/index.js`) implementing the dynamic command/event handlers and Discord client login.
- [x] **Step 3:** Implement base infrastructure events (`ready.js`, `interactionCreate.js`, `guildMemberAdd.js`). Events organized into category subfolders (`client/`, `guild/`, `interaction/`).
- [x] **Step 4:** Implement `config.json` feature flags. Disabled commands are filtered at registration time and invisible in Discord. `ready.js` clears both global and guild command overrides on startup to prevent stale duplicates.
- [x] **Step 5:** Implement sistema de registro — `/setup-registro` (embed + botão), modal de sobrenome, validação de duplicata, remoção do cargo Perdidos e atribuição do cargo Cardume.
- [x] **Step 6:** Implement `/cargos` (gerenciamento de cargos em massa por filtro de nick), `error.js` (prevenção de crashes), cache de membros populado no startup, e auto-assign de cargos no `guildMemberAdd`.
- [x] **Step 7:** Docker deploy + release process: tag `v*` → GitHub Release → `deployer` container pulls tag into server clone and rebuilds/restarts `bot`.
- [x] **Step 8:** Reação automática `:pexe:` a mensagens exatamente "Pexe." (`messageCreate.js`, flag `pexe-reacao`).
- [x] **Step 9:** Logging centralizado com `winston` (`src/utils/logger.js`), prefixo de timestamp em toda saída.
- [x] **Step 10:** Resposta em áudio a mensagens contendo "simudar" com letras repetidas (`simudar.js`, flag `simudar-audio`).
- [x] **Step 11:** Bot entra na call de quem mandou "simudar", toca o áudio e sai (`simudar.js`, flag `simudar-call`, `@discordjs/voice`, Node 22).
- [x] **Step 12:** Contagem de horas em call persistida em anexo JSON num canal do Discord; 100h troca Cardume pelo cargo veterano (`horasCall.js`, flag `horas-call`) + comando `/horas`.
- [x] **Step 13:** Comando `/leaderboard` com ranking público de horas em call (flag `leaderboard`).
- [x] **Step 14:** Horas em call só contam com pelo menos outro humano no mesmo canal (sozinho ou só com bots não conta).
- [ ] **Step 15:** Implement next features (TBD).

---
[SYSTEM INSTRUCTION FOR CLAUDE: When modifying or creating files, check off the roadmap tasks above and document new files in the "Current Project State" section. Keep this file updated dynamically.]
