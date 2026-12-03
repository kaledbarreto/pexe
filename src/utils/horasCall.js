const { AttachmentBuilder } = require('discord.js');
const logger = require('./logger');

// Canal privado onde fica a mensagem com o JSON das horas (o Discord é o "armazenamento")
const CANAL_HORAS_ID = '1577150925280379052';
const CARGO_MEMBRO_ID = '681926568653750342';    // Cargo "🐟 | Cardume"
const CARGO_VETERANO_ID = '758147718068961321';  // Cargo dado ao atingir a meta

const META_MS = 100 * 60 * 60 * 1000;   // 100h
const INTERVALO_MS = 5 * 60 * 1000;     // Contabiliza + salva a cada 5 min
const ARQUIVO = 'horas-call.json';
const CABECALHO = '🐟 **Horas em call** — mantido pelo bot, não apague nem edite esta mensagem.';

let guild = null;
let mensagem = null;              // Mensagem do bot que carrega o anexo JSON
const totais = new Map();         // userId -> ms acumulados
const sessoes = new Map();        // userId -> timestamp do último ponto contabilizado
let sujo = false;
let fila = Promise.resolve();     // Serializa os salvamentos
let timer = null;

const ativo = () => guild !== null;

// Procura a mensagem do bot com o anexo nos fixados e depois nas últimas 100 mensagens
async function acharMensagem(canal) {
    const ehNossa = m => m.author.id === canal.client.user.id && m.attachments.some(a => a.name === ARQUIVO);

    try {
        const { items } = await canal.messages.fetchPins();
        const fixada = items.map(i => i.message).find(ehNossa);
        if (fixada) return fixada;
    } catch (error) {
        logger.warn('[horasCall] Não foi possível ler os fixados do canal:', error);
    }

    const recentes = await canal.messages.fetch({ limit: 100 });
    return recentes.find(ehNossa) ?? null;
}

async function carregar(client) {
    const canal = await client.channels.fetch(CANAL_HORAS_ID);
    if (!canal?.isTextBased() || !canal.guild) {
        throw new Error(`Canal ${CANAL_HORAS_ID} não é um canal de texto de servidor`);
    }

    mensagem = await acharMensagem(canal);

    if (mensagem) {
        const anexo = mensagem.attachments.find(a => a.name === ARQUIVO);
        const resposta = await fetch(anexo.url);
        if (!resposta.ok) throw new Error(`Download do ${ARQUIVO} falhou: HTTP ${resposta.status}`);
        const dados = await resposta.json();
        for (const [userId, ms] of Object.entries(dados.usuarios ?? {})) {
            if (Number.isFinite(ms)) totais.set(userId, ms);
        }
        logger.info(`[horasCall] ${totais.size} membro(s) carregado(s) de #${canal.name}`);
    } else {
        mensagem = await canal.send({ content: CABECALHO, files: [gerarAnexo()] });
        try {
            await mensagem.pin();
        } catch (error) {
            logger.warn('[horasCall] Não foi possível fixar a mensagem de horas (sem Manage Messages?):', error);
        }
        logger.info(`[horasCall] Nenhum registro encontrado — criada nova mensagem em #${canal.name}`);
    }

    guild = canal.guild;
}

function gerarAnexo() {
    const usuarios = Object.fromEntries([...totais].sort((a, b) => b[1] - a[1]));
    const json = JSON.stringify({ versao: 1, atualizadoEm: new Date().toISOString(), usuarios }, null, 2);
    return new AttachmentBuilder(Buffer.from(json), { name: ARQUIVO });
}

function salvar() {
    if (!sujo || !mensagem) return fila;
    sujo = false;
    fila = fila.then(async () => {
        try {
            // attachments: [] descarta o anexo antigo; files envia o novo
            await mensagem.edit({ content: CABECALHO, attachments: [], files: [gerarAnexo()] });
        } catch (error) {
            sujo = true; // Tenta de novo no próximo ciclo
            logger.error('[horasCall] Falha ao salvar horas no Discord:', error);
        }
    });
    return fila;
}

// Soma o tempo desde o último ponto e move o ponto para "agora"
function contabilizar(userId, agora) {
    const inicio = sessoes.get(userId);
    if (inicio === undefined) return;
    totais.set(userId, (totais.get(userId) ?? 0) + (agora - inicio));
    sessoes.set(userId, agora);
    sujo = true;
}

async function verificarPromocao(userId) {
    if ((totais.get(userId) ?? 0) < META_MS) return;

    const membro = guild.members.cache.get(userId);
    if (!membro || !membro.roles.cache.has(CARGO_MEMBRO_ID) || membro.roles.cache.has(CARGO_VETERANO_ID)) return;

    try {
        await membro.roles.add(CARGO_VETERANO_ID, 'Atingiu 100h em call');
        logger.info(`[horasCall] ${membro.user.tag} atingiu 100h em call — cargo de veterano adicionado`);
    } catch (error) {
        logger.error(`[horasCall] Falha ao adicionar cargo de veterano a ${membro.user.tag}:`, error);
        return; // Não remove o antigo se o novo não entrou
    }

    try {
        await membro.roles.remove(CARGO_MEMBRO_ID, 'Atingiu 100h em call');
    } catch (error) {
        logger.error(`[horasCall] Falha ao remover cargo Cardume de ${membro.user.tag}:`, error);
    }
}

const emCall = estado => estado.channelId !== null && !estado.member?.user.bot;

// Quem deve estar contando agora: humanos em call com pelo menos mais um humano no mesmo canal
// (sozinho ou só com bots não conta)
function quemConta() {
    const porCanal = new Map(); // channelId -> [userId]
    for (const [userId, estado] of guild.voiceStates.cache) {
        if (!emCall(estado)) continue;
        if (!porCanal.has(estado.channelId)) porCanal.set(estado.channelId, []);
        porCanal.get(estado.channelId).push(userId);
    }
    const contando = new Set();
    for (const ids of porCanal.values()) {
        if (ids.length >= 2) ids.forEach(id => contando.add(id));
    }
    return contando;
}

// Alinha as sessões com quem deve estar contando; devolve quem parou de contar
function sincronizar(agora) {
    const contando = quemConta();
    const pararam = [];
    for (const userId of [...sessoes.keys()]) {
        if (!contando.has(userId)) {
            contabilizar(userId, agora);
            sessoes.delete(userId);
            pararam.push(userId);
        }
    }
    for (const userId of contando) {
        if (!sessoes.has(userId)) sessoes.set(userId, agora);
    }
    return pararam;
}

// Contabiliza todo mundo e reconcilia com o estado real de voz (cobre eventos perdidos em reconexões)
async function ciclo() {
    const agora = Date.now();
    for (const userId of sessoes.keys()) contabilizar(userId, agora);
    sincronizar(agora);

    for (const userId of totais.keys()) await verificarPromocao(userId);
    await salvar();
}

async function iniciar(client) {
    await carregar(client);

    sincronizar(Date.now());
    logger.info(`[horasCall] Contando horas em call (${sessoes.size} pessoa(s) contando agora)`);

    timer = setInterval(() => {
        ciclo().catch(error => logger.error('[horasCall] Falha no ciclo periódico:', error));
    }, INTERVALO_MS);

    // docker stop manda SIGTERM: salva o que falta antes de sair
    for (const sinal of ['SIGTERM', 'SIGINT']) {
        process.once(sinal, async () => {
            clearInterval(timer);
            const fim = Date.now();
            for (const userId of sessoes.keys()) contabilizar(userId, fim);
            await salvar();
            process.exit(0);
        });
    }
}

// Qualquer entrada/saída/troca de canal pode mudar quem está acompanhado,
// então recalcula todo mundo (o cache de voz já está atualizado quando o evento chega)
async function atualizarVoz(antigo, novo) {
    if (!ativo() || novo.guild.id !== guild.id) return;
    if (antigo.channelId === novo.channelId) return; // mute/deafen etc. não muda nada

    const pararam = sincronizar(Date.now());
    for (const userId of pararam) await verificarPromocao(userId);
}

// Total em ms incluindo a sessão em andamento (null se a feature não está ativa)
function horasDe(userId) {
    if (!ativo()) return null;
    const inicio = sessoes.get(userId);
    return (totais.get(userId) ?? 0) + (inicio !== undefined ? Date.now() - inicio : 0);
}

// Todos os membros (ainda no servidor) ordenados por tempo, incluindo sessões em andamento
// Retorna [{ userId, ms }] ou null se a feature não está ativa
function ranking() {
    if (!ativo()) return null;
    const ids = new Set([...totais.keys(), ...sessoes.keys()]);
    return [...ids]
        .filter(userId => guild.members.cache.has(userId))
        .map(userId => ({ userId, ms: horasDe(userId) }))
        .filter(({ ms }) => ms > 0)
        .sort((a, b) => b.ms - a.ms);
}

function formatarDuracao(ms) {
    const totalMin = Math.floor(ms / 60_000);
    return `${Math.floor(totalMin / 60)}h ${String(totalMin % 60).padStart(2, '0')}min`;
}

module.exports = { iniciar, atualizarVoz, horasDe, ranking, formatarDuracao, META_MS, guildId: () => guild?.id ?? null };
