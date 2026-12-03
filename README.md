# 🐟 Pexe Bot

Bot do servidor **Pexe** — construído com **discord.js v14** e **Node.js 22.12+**.

Todos são Pexe.

---

## Tech Stack

| Camada          | Tecnologia          |
| --------------- | ------------------- |
| Runtime         | Node.js ≥ 22.12     |
| Discord library | discord.js ^14.14.1 |
| Environment     | dotenv ^16.4.5      |
| Logging         | winston ^3.19.0     |

---

## Pré-requisitos

- Node.js 22.12 ou superior
- Uma aplicação Discord com bot token ([Discord Developer Portal](https://discord.com/developers/applications))

---

## Setup

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
#    Abra o .env e preencha os valores
DISCORD_TOKEN=seu_token_aqui
CLIENT_ID=seu_client_id_aqui
GUILD_ID=id_do_servidor_aqui   # opcional, mas recomendado para dev
```

> **GUILD_ID:** quando definido, os comandos são registrados apenas no servidor especificado (atualização instantânea). Sem ele, os comandos são globais e levam até 1h para propagar no Discord.

> **Nunca commite o `.env`.** Ele já está no `.gitignore`.

```bash
# 3. Iniciar o bot
npm start
```

---

## Funcionalidades

### `/pexe`
Verifica se o bot está online e exibe as latências de conexão.

```
🐟 Pexe tá vivo!
> 💓 Batimento: 42ms
> ⚡ Reflexo: 87ms
```

---

### Auto-assign ao entrar
Quando um novo membro entra no servidor, o bot automaticamente:
- Define o apelido como **"Pexe"**
- Adiciona os cargos **"Li as Regras e Concordo"** e **"Perdidos"**

> Controlado pela flag `autorename` no `config.json`.

---

### Reação "Pexe."
Quando alguém envia uma mensagem contendo **exatamente** `Pexe.` (nada mais), o bot reage com o emoji `:pexe:` do servidor.

> Controlado pela flag `pexe-reacao` no `config.json`. Requer o **Message Content Intent** habilitado no Developer Portal.

---

### Áudio "simudar"
Quando alguém envia uma mensagem contendo **simudar** — com qualquer letra repetida (`siiimuudar`, `SIIIIIIMUDAR`...) — o bot toca o áudio:

- **Autor em call:** o bot entra nessa call, toca o áudio (`assets/simudar.ogg`, Ogg Opus) e sai — sem mandar nada no chat.
- **Caso contrário** (autor fora de call, bot já em outra call no servidor, sem permissão ou falha ao tocar): responde no chat com `assets/simudar.mp3`.

> Controlado pelas flags `simudar-audio` (resposta no chat) e `simudar-call` (tocar na call) no `config.json`. O bot precisa das permissões **Conectar** e **Falar** no canal de voz.

---

### Horas em call
O bot conta quanto tempo cada membro passa em canais de voz (incluindo AFK e mutado/surdo; bots são ignorados). Ao atingir **100h**, quem tem o cargo **🐟 | Cardume** perde esse cargo e recebe o cargo veterano (`758147718068961321`).

- O Discord não oferece API de tempo em call por membro, então o próprio bot mede via `voiceStateUpdate`. Só conta a partir do momento em que a feature foi ligada.
- Os totais ficam salvos como `horas-call.json` anexado a uma mensagem fixada do bot no canal `1577150925280379052` (atualizada a cada 5 min e ao desligar). **Não apague essa mensagem** — é o histórico.
- O bot precisa de: ver canal, enviar mensagens, anexar arquivos, ler histórico e gerenciar mensagens (para fixar) nesse canal; **Gerenciar Cargos** com o cargo do bot acima do cargo veterano.

Use **`/horas [membro]`** para ver as horas (suas ou de outra pessoa) e o progresso até as 100h — resposta visível só para quem usou.

Use **`/leaderboard [quantidade]`** para postar no canal o ranking de quem mais passou tempo em call (top 10 por padrão, até 25; inclui a sessão em andamento). Se você ficar fora do top, sua posição aparece no fim. Ninguém é mencionado/pingado.

> Controlado pelas flags `horas-call` (contagem) `horas` e `leaderboard` (comandos) no `config.json`.

---

### `/setup-registro` *(admin)*
Envia a mensagem do **Cartório do Cardume** no canal atual — um embed com o botão de registro.

O fluxo de registro:
1. Membro clica em **📥 Registrar-se**
2. Modal abre pedindo o sobrenome Pexe
3. Bot valida duplicatas (case-insensitive) contra todos os membros do servidor
4. Se aprovado: define o apelido como `Pexe {Sobrenome}`, remove o cargo **Perdidos** e adiciona o cargo **Cardume**

> O bot impede que o membro coloque "Pexe" no início do sobrenome (ex: "Pexe Arroz" vira "Arroz" automaticamente).

---

### `/cargos` *(admin)*
Gerencia cargos em massa filtrando por apelido exato.

| Subcomando | Descrição |
|---|---|
| `adicionar` | Adiciona um cargo a todos com o nick especificado |
| `remover` | Remove um cargo de todos com o nick especificado |
| `substituir` | Troca um cargo por outro em todos com o nick especificado |

```
/cargos substituir filtro:Pexe remover:@Cardume adicionar:@Perdidos
/cargos adicionar  filtro:Pexe Batata cargo:@Cardume
/cargos remover    filtro:Pexe Arroz  cargo:@Perdidos
```

---

## Habilitar / Desabilitar Funcionalidades

Edite o `config.json` na raiz do projeto e reinicie o bot:

```json
{
    "features": {
        "pexe": true,
        "autorename": true,
        "setup-registro": true,
        "cargos": true,
        "pexe-reacao": true,
        "simudar-audio": true,
        "simudar-call": true
    }
}
```

Funcionalidades com `false` são removidas da listagem de comandos do Discord — como se não existissem.

---

## Release & Deploy (Docker)

O servidor roda o bot via `docker compose` a partir de um clone deste repositório. O deploy é **pull-based**: o serviço `deployer` (`deploy/release-watcher.sh`) consulta a API de Releases do GitHub a cada `POLL_INTERVAL` segundos (padrão 120). Quando a release mais recente (publicada, não-prerelease) difere da tag em que o clone está, ele:

1. faz `git fetch` da tag e `git checkout --detach <tag>` no clone;
2. roda `docker compose up -d --build bot`;
3. aguarda e verifica se o container está `running` sem restarts (senão, loga o erro e não tenta de novo aquela tag).

Não precisa de runner self-hosted, admin no repositório nem porta aberta no servidor.

**Primeira vez no servidor:**

```bash
cp .env.example .env   # preencha DISCORD_TOKEN / CLIENT_ID
docker compose up -d --build   # sobe bot + deployer
docker logs -f pexe-deployer
```

**Lançar uma versão:**

```bash
git tag v0.3.0 && git push origin v0.3.0
```

O workflow `.github/workflows/release.yml` cria a GitHub Release automaticamente a partir da tag (também dá para criar pela UI ou com `gh release create v0.3.0 --generate-notes`). Em até ~2 min o servidor faz o deploy.

Variáveis opcionais (no shell ou no `.env`): `POLL_INTERVAL`, `GITHUB_TOKEN` (só se o repo virar privado — token read-only de *contents*), `DOCKER_GID` / `DEPLOY_UID` / `DEPLOY_GID` (padrão `103` / `1000` / `1000`; devem bater com o grupo `docker` e o dono do clone).

> O clone no servidor não deve ter alterações em arquivos versionados (ex.: `config.json`) — o deployer recusa o deploy nesse caso. Mudanças de feature flag devem ir por commit + release. Alterações no próprio `deploy/` só valem após `docker compose up -d --build deployer`.

> ⚠️ O deployer tem acesso ao socket do Docker: qualquer pessoa com permissão de push/release no repositório consegue executar código como root neste servidor.

---

## Estrutura do Projeto

```
pexe/
├── src/
│   ├── index.js                          # Engine — carrega comandos e eventos, faz login
│   ├── commands/
│   │   ├── admin/
│   │   │   ├── setup-registro.js         # Comando /setup-registro
│   │   │   └── cargos.js                 # Comando /cargos
│   │   └── utility/
│   │       └── pexe.js                   # Comando /pexe
│   └── events/
│       ├── client/
│       │   ├── ready.js                  # Registra comandos e popula cache ao iniciar
│       │   └── error.js                  # Previne crashes em erros do Gateway
│       ├── guild/
│       │   └── guildMemberAdd.js         # Auto-rename e cargos ao entrar
│       ├── message/
│       │   └── messageCreate.js          # Reage com :pexe: a mensagens "Pexe."
│       └── interaction/
│           └── interactionCreate.js      # Roteador: slash commands, botões e modais
├── config.json                           # Feature flags (true/false por funcionalidade)
├── .env                                  # Secrets locais (Git-ignored)
├── .gitignore
├── CLAUDE.md                             # Contexto para o agente de IA
├── package.json
└── README.md
```

---

## Criando um Novo Comando

1. Crie um arquivo em `src/commands/<categoria>/<nome>.js`
2. Exporte exatamente duas propriedades:

```js
const { SlashCommandBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('nome-do-comando')
        .setDescription('Descrição do comando'),

    async execute(interaction) {
        await interaction.reply({ content: 'Resposta', flags: MessageFlags.Ephemeral });
    }
};
```

3. Adicione a chave correspondente no `config.json`:

```json
{
    "features": {
        "nome-do-comando": true
    }
}
```

4. Reinicie o bot. O engine descobre o arquivo automaticamente e registra o comando no Discord.
