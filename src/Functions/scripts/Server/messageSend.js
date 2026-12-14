// src\Functions\scripts\Server\messageSend.js

/*
 * ENVIO de mensagens (cliente AVANÇADO, que pode estar conectado em VÁRIOS servidores ao mesmo tempo).
 *
 * CONCEITOS
 *   label → nome ÚNICO que o cliente dá a cada servidor (ex.: 'LOC', 'WEB', 'WEB2'). É escolhido em clientConnect.
 *   room  → sala que vive DENTRO de um servidor. Um servidor (label) tem várias salas e cada sala tem vários clientes.
 *
 * DOIS MODOS (decididos pela presença de 'messageId'):
 *   NOVA mensagem          → { label, room, message, maxAwait? }   ('messageId' é gerado aqui)
 *   RESPONDER uma recebida → { messageId, message }                            ('label' e 'room' são IGNORADOS:
 *                             a resposta sai pelo servidor de ORIGEM da mensagem, guardado em 'origin')
 *
 * RETORNO: sempre um objeto no padrão setRet → { ret, msg, res? }
 *
 * MENSAGEM GRANDE: se o frame (JSON que iria pelo WebSocket) tiver bodyBytesMaxWs (500KB) ou mais, o envio vai por HTTP POST no mesmo servidor
 *   (host, port e confSecurityPass ficam guardados em connections[label]). Vale para NOVA e para RESPOSTA. O retorno é o MESMO objeto setRet do WebSocket.
 *   NOVA por HTTP leva também 'roomOrigin' (a sala deste cliente), para quem recebe saber quem enviou (senão apareceria 'LEGACY_HTTP')
 *
 * TIMEOUT (só existe no cliente AVANÇADO): se o servidor não devolver o retorno a tempo → 'SERVIDOR NÃO RESPONDEU A TEMPO'
 *   sem maxAwait (ou resposta) → espera até 2s | com maxAwait → espera maxAwait + 2s   (vale para WebSocket e HTTP)
 *   (já 'CLIENTE NÃO RESPONDEU A TEMPO' é o SERVIDOR dizendo que o cliente de destino não respondeu em maxAwait)
 */

import { setRet, genMessageId, now, bodyBytesMaxWs, outRet } from './utilities.js';

export let connections = {}; // connections[label] = { ws, lastMessage, lastSent, host, port, confSecurityPass, room, }
export let pending = {}; // pending[label][key] = { resolve, timer, } → key = messageId (retorno de um envio) | 'reply:<messageId>' (retorno de uma resposta)
export let origin = {}; // origin[messageId] = label do servidor por onde a mensagem chegou (para responder pelo MESMO caminho). Expira em maxAwait + 1s (ver client.js)
export let sendTimeout = 2; // segundos de folga esperando o retorno do servidor

// Entrega 'value' a quem está esperando 'key' no servidor 'label' (e limpa o timer). Retorna true se havia alguém esperando.
export function resolvePending(label, key, value) {
    let item = pending[label]?.[key]; if (!item) { return false; } clearTimeout(item.timer); delete pending[label][key]; item.resolve(value); return true;
}

// Falha TODOS os envios pendentes de um servidor (usado quando a conexão cai).
export function failPending(label, msg) {
    for (let key of Object.keys(pending[label] ?? {})) { resolvePending(label, key, setRet({ 'tag': 'messageSend', msg, })); }
}

// Envio por HTTP POST (mensagem grande demais para o WebSocket). O servidor devolve o mesmo { ret, msg, res? } em JSON (status 200 ou 400)
async function sendHttp({ conn, isReply, messageId, room, maxAwait, message, wait, }) {
    let tag = 'messageSend';
    try {
        let body = JSON.stringify(isReply ? { messageId, message, } : { messageId, room, maxAwait, message, 'roomOrigin': conn.room, });
        let uploadMs = Math.ceil(new TextEncoder().encode(body).length / 125); // tempo de upload assumindo no mínimo ~1 Mbps (125 KB/s): 5MB ≈ 40s | 50MB ≈ 400s
        let response = await fetch(`http://${conn.host}:${conn.port}/?confSecurityPass=${encodeURIComponent(conn.confSecurityPass)}`, {
            'method': 'POST', body, 'signal': AbortSignal.timeout(wait * 1000 + uploadMs),
        });
        if (response.status === 429) { conn.shutdown?.(); return setRet({ tag, 'msg': `(429) MUITAS REQUISIÇÕES`, }); } let ret = await response.json(); return outRet({ 'obj': ret, });
    } catch (catchErr) { return setRet({ tag, 'msg': catchErr?.name === 'TimeoutError' ? `SERVIDOR NÃO RESPONDEU A TEMPO` : `FALHA AO ENVIAR POR HTTP`, }); }
}

export async function messageSend({ label, room, messageId, maxAwait = 0, message, } = {}) {
    let tag = 'messageSend'; let isReply = !!messageId;

    if (isReply) { // RESPOSTA: só precisa de 'messageId' e 'message'. O servidor é o de origem (label e room passados são ignorados)
        if (message === undefined) { return setRet({ tag, 'msg': `INFORMAR 'message'`, }); } label = origin[messageId]; if (!label) { return setRet({ tag, 'msg': `NÃO EXISTE messageId '${messageId}'`, }); }
    } else { // NOVA: chaves obrigatórias nesta ordem
        let retPar = validatePar({
            'par': { label, room, message, }, 'nameFun': tag, 'rules': {
                'keys': { 'label': { 'required': true, 'types': ['string',], }, 'room': { 'required': true, 'types': ['string',], }, 'message': { 'required': true, }, },
            },
        });
        if (!retPar.ret) { return retPar; }
    }

    let conn = connections[label]; if (!conn) { return setRet({ tag, 'msg': `NÃO EXISTE label '${label}'`, }); } if (conn.ws?.readyState !== 1) { return setRet({ tag, 'msg': `NÃO CONECTADO`, }); }

    maxAwait = Number(maxAwait) || 0; if (!isReply) { messageId = genMessageId(label); }
    let key = isReply ? `reply:${messageId}` : messageId; // o servidor devolve o retorno com 'messageId' (envio) ou 'replyTo' (resposta)
    let wait = (isReply || !(maxAwait > 0)) ? sendTimeout : maxAwait + sendTimeout;

    let frame = JSON.stringify(isReply ? { messageId, message, } : { messageId, room, maxAwait, message, }); // o servidor mede o MESMO texto (bytes) ao receber
    let frameBytes = new TextEncoder().encode(frame).length; if (frameBytes >= bodyBytesMaxWs) { return sendHttp({ conn, isReply, messageId, room, maxAwait, message, wait, }); }

    return new Promise((resolve) => {
        let timer = setTimeout(() => { delete pending[label]?.[key]; resolve(setRet({ tag, 'msg': `SERVIDOR NÃO RESPONDEU A TEMPO`, })); }, wait * 1000); (pending[label] ??= {})[key] = {
            'resolve': (obj) => resolve(outRet({ obj, })), timer,
        };
        try { conn.lastSent = now(); conn.ws.send(frame); } catch { resolvePending(label, key, setRet({ tag, 'msg': `NÃO CONECTADO`, })); }
    });
}


