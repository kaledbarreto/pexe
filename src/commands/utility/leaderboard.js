const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const logger = require('../../utils/logger');
const horasCall = require('../../utils/horasCall');

const MEDALHAS = ['🥇', '🥈', '🥉'];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('Ranking de quem mais passou tempo em call')
        .addIntegerOption(opt => opt
            .setName('quantidade')
            .setDescription('Quantas posições mostrar (padrão: 10)')
            .setMinValue(1)
            .setMaxValue(25)),

    async execute(interaction) {
        try {
            const lista = horasCall.ranking();
            if (lista === null || interaction.guildId !== horasCall.guildId()) {
                return await interaction.reply({
                    content: '⚠️ A contagem de horas em call não está ativa neste servidor.',
                    flags: MessageFlags.Ephemeral
                });
            }

            if (lista.length === 0) {
                return await interaction.reply({
                    content: '🦗 Ninguém tem horas em call ainda.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const quantidade = interaction.options.getInteger('quantidade') ?? 10;
            const formatar = horasCall.formatarDuracao;
            const meta = horasCall.META_MS;
            const linha = ({ userId, ms }, i) =>
                `${MEDALHAS[i] ?? `\`#${i + 1}\``} <@${userId}> — **${formatar(ms)}**${ms >= meta ? ' 🏆' : ''}`;

            const linhas = lista.slice(0, quantidade).map(linha);

            // Mostra a posição de quem pediu se ficou fora do top
            const posicao = lista.findIndex(e => e.userId === interaction.user.id);
            if (posicao >= quantidade) {
                linhas.push('⋯', linha(lista[posicao], posicao));
            }

            const embed = new EmbedBuilder()
                .setColor(0x3498db)
                .setTitle('🎧 Ranking de horas em call')
                .setDescription(linhas.join('\n'))
                .setFooter({ text: `${lista.length} pexe(s) no ranking • 🏆 = 100h` });

            await interaction.reply({ embeds: [embed], allowedMentions: { parse: [] } });
        } catch (error) {
            logger.error('[leaderboard] Falha ao responder /leaderboard:', error);
        }
    }
};
