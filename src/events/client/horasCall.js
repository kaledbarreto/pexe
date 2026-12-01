const logger = require('../../utils/logger');
const config = require('../../../config.json');
const horasCall = require('../../utils/horasCall');

module.exports = {
    name: 'clientReady',
    once: true,
    async execute(client) {
        if (config.features['horas-call'] === false) return;

        try {
            await horasCall.iniciar(client);
        } catch (error) {
            // Sem carregar os dados não dá pra salvar (sobrescreveria o histórico): feature fica desligada
            logger.error('[horasCall] Falha ao iniciar — contagem de horas desativada nesta execução:', error);
        }
    }
};
