const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const logger = require('../../utils/logger');
const horasCall = require('../../utils/horasCall');

function formatar(ms) {
    const totalMin = Math.floor(ms / 60_000);
    return `${Math.floor(totalMin / 60)}h ${String(totalMin % 60).padStart(2, '0')}min`;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('horas')
        .setDescription('Mostra quantas horas alguém já passou em call')
        .addUserOption(opt => opt
            .setName('membro')
            .setDescription('De quem ver as horas (padrão: você)')),

    async execute(interaction) {
        try {
            const alvo = interaction.options.getUser('membro') ?? interaction.user;

            if (alvo.bot) {
                return await interaction.reply({ content: '🤖 Bots não contam horas em call.', flags: MessageFlags.Ephemeral });
            }

            const ms = horasCall.horasDe(alvo.id);
            if (ms === null || interaction.guildId !== horasCall.guildId()) {
                return await interaction.reply({
                    content: '⚠️ A contagem de horas em call não está ativa neste servidor.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const meta = horasCall.META_MS;
            const pct = Math.min(100, Math.floor((ms / meta) * 100));
            const blocos = Math.round(pct / 10);
            const barra = '🟦'.repeat(blocos) + '⬛'.repeat(10 - blocos);
            const quem = alvo.id === interaction.user.id ? 'Você tem' : `${alvo} tem`;
            const status = ms >= meta
                ? '🏆 Meta de 100h atingida!'
                : `Faltam **${formatar(meta - ms)}** para as 100h.`;

            await interaction.reply({
                content: `🎧 ${quem} **${formatar(ms)}** em call.\n${barra} ${pct}%\n${status}`,
                flags: MessageFlags.Ephemeral,
                allowedMentions: { parse: [] }
            });
        } catch (error) {
            logger.error('[horas] Falha ao responder /horas:', error);
        }
    }
};
