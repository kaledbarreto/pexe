const logger = require('../../utils/logger');
const horasCall = require('../../utils/horasCall');

module.exports = {
    name: 'voiceStateUpdate',
    async execute(oldState, newState) {
        try {
            await horasCall.atualizarVoz(oldState, newState);
        } catch (error) {
            logger.error('[voiceStateUpdate] Falha ao atualizar horas em call:', error);
        }
    }
};
