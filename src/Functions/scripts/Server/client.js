// src\Functions\scripts\Server\client.js

/*
 * Cliente AVANÇADO: conecta em VÁRIOS servidores ao mesmo tempo (cada um identificado por um 'label' ÚNICO).
 *
 * clientConnect([ { label, room, host?, port?, confSecurityPass? }, ... ])
 *   label → OBRIGATÓRIO e ÚNICO (não repete nem com host diferente). Ex.: 'LOC', 'WEB', 'WEB2'
 *   room  → OBRIGATÓRIO. Sala deste cliente DENTRO desse servidor (é por ela que ele recebe mensagens)
 *   host  → OBRIGATÓRIO, exceto para label 'LOC' (padrão '127.0.0.1'). Se informado em 'LOC', é respeitado
 *   port  → opcional (string ou número) | confSecurityPass → opcional. Padrões nas constantes abaixo
 *
 * LOGS (um por servidor, [i] = posição no array):  [0] LOC → 🟢 CONECTADO!  |  [1] WEB → ⚠️ ERRO: INFORMAR 'host'
 *
 * REGRAS
 *   - Erro de validação (INFORMAR 'label'/'room'/'host', JÁ EXISTE) e recusa do servidor (código 4400/4401/4429) → NÃO tenta reconectar.
 *   - 429 (muitas conexões ou mensagens): o servidor fecha com 4429 (WS) ou responde 429 (HTTP, no messageSend) → desconecta e NÃO tenta de novo (conn.shutdown)
 *   - Queda ou servidor fora do ar → tenta de novo a cada 5s, para sempre (log 🟡).
 *   - O 'await clientConnect(...)' só termina quando TODOS os servidores válidos conectarem (ou forem recusados).
 *     Para NÃO travar o código, chame SEM await.
 *   - Retorna nada; o console é o retorno.
 *
 * PROTOCOLO COM O SERVIDOR (cliente avançado manda ?advanced=true)
 *   - O servidor valida (confSecurityPass, room) ANTES de registrar o cliente. Se recusar, manda { ret: false, msg: 'SERVER [WS]: ERRO | ...' }
 *     e fecha com o código 4400 (faltou algo: room, confSecurityPass...), 4401 (confSecurityPass errado) ou 4429 (rate limit, sem body). Igual para legacy e avançado.
 *     (WebSocket só aceita códigos de fechamento 3000-4999, por isso 4400/4401 em vez de 400/401)
 *   - O 'open' do socket vem ANTES da recusa, então não dá para confiar nele. Por isso, ao abrir a checkConnection manda o 1º 'ping' e só damos 🟢
 *     no primeiro 'pong' (servidor que recusou nunca responde pong).
 *   - Keepalive (ping, teste de mudo): tudo na checkConnection (utilities.js, variável notSendIsAlive)
 *   - Frames com 'messageId'/'replyTo' no topo são RETORNOS dos nossos envios → resolvem a promise do messageSend.
 *   - Frames com 'res' são mensagens de outros clientes → vão para dispatchMessage({ obj, label }), que entrega aos blocos registrados com messageReceived(...) (ver messageReceived.js).
 */

import { connections, origin, failPending, resolvePending, messageSend } from './messageSend.js'; globalThis['messageSend'] = messageSend;
import { dispatchMessage, messageReceived } from './messageReceived.js'; globalThis['messageReceived'] = messageReceived;
import { checkConnection, now, portWsHttp, logConsole } from './utilities.js';

let retryDelay = 5; // retryDelay em segundos
let fatalCodes = [4400, 4401, 4429,]; let fatalMsgs = { '4429': `(429) MUITAS REQUISIÇÕES`, }; // o servidor recusou a conexão → não adianta tentar de novo

async function clientConnect(servers = []) {
    await Promise.all([].concat(servers).map((server, index) => connectServer({ index, ...server, })));
}
globalThis['clientConnect'] = clientConnect;

function connectServer(inf = {}) {
    let { index, label, room, host, port = portWsHttp, } = inf;
    return new Promise((resolve) => { // resolve = "este servidor terminou a 1ª tentativa" (conectou, foi recusado ou é inválido)
        let tag = `[${index}] ${label || '???'}`; function alertConnection(emoji, msg) { logConsole(`${emoji} ${tag}${msg ? ` ${msg}` : ``}`); }
        let fail = (msg) => { alertConnection('⚠️', `ERRO: ${msg}`); resolve(); };

        // Validações (nesta ordem). Nada é registrado em 'connections' se falhar
        let retPar = validatePar({
            'par': { label, room, host, port, }, 'rules': {
                'keys': {
                    'label': { 'required': true, 'types': ['string',], }, 'room': { 'required': true, 'types': ['string',], },
                    'host': { 'required': label !== 'LOC', 'types': ['string',], }, 'port': { 'types': ['string', 'number',], },
                },
            }, 'nameFun': 'connectServer',
        }); if (!retPar.ret) { return fail(retPar.msg.split(' | ').pop()); } host = host || (label === 'LOC' ? '127.0.0.1' : null); if (connections[label]) { return fail(`JÁ EXISTE`); }

        let conn = connections[label] = { // registrado já (síncrono) para o próximo item do array detectar duplicado
            'ws': null, 'lastMessage': now(), 'lastSent': now(), host, port, room, 'confSecurityPass': inf.confSecurityPass || confSecurityPass,
        };

        (function open() { // cada chamada = uma tentativa de conexão (um novo socket)
            function xxx(v) { return encodeURIComponent(v); }
            let ws = new globalThis.WebSocket(`ws://${host}${port ? `:${port}` : ``}/?room=${xxx(room)}&confSecurityPass=${xxx(inf.confSecurityPass || confSecurityPass)}&advanced=true`);
            ws['roomCurrent'] = room; let dead = false, connected = false, stopCheck = () => { }, serverMsg = ''; conn.ws = ws; conn.lastMessage = now();

            function lost(code) { // queda desta tentativa (close, erro ao conectar, ping sem resposta, ou shutdown). Só roda uma vez por socket
                if (dead) { return; } dead = true; stopCheck(); try { ws.close(); } catch { } failPending(label, fatalMsgs[code] ?? `CONEXÃO CAIU`); // quem estava esperando retorno deste servidor recebe erro
                if (fatalCodes.includes(code)) {
                    delete connections[label]; return fail(fatalMsgs[code] ?? (serverMsg.split(' | ').pop() || `RECUSADO PELO SERVIDOR (${code})`)); // libera o label e NÃO reconecta
                } alertConnection('🟡', `(tentando em ${retryDelay}s)`); setTimeout(open, retryDelay * 1000);
            }
            conn.shutdown = () => lost(4429); // forceShutdownClient: desconecta e NÃO tenta de novo (usado pelo messageSend ao receber 429 por HTTP)

            ws.addEventListener('open', () => { // socket aberto, mas o servidor ainda pode recusar: o 1º ping (mandado pela checkConnection ao ser criada) serve de teste (ver PROTOCOLO acima)
                conn.lastMessage = now(); let ping = () => { conn.lastSent = now(); try { ws.send('ping'); } catch { } };
                stopCheck = checkConnection({ 'getLast': () => conn.lastMessage, 'getLastSent': () => conn.lastSent, ping, 'drop': () => { logConsole(`❌ ${tag} [não está vivo]`); lost(); }, });
            });
            ws.addEventListener('close', (event) => { if (!dead) { logConsole(`🔴 ${tag} [servidor encerrou]`); } lost(event.code); });
            ws.addEventListener('error', () => { if (ws.readyState !== 1) { lost(); } }); // falha ao conectar: o WebSocket dispara só 'error' (sem 'close'), então tratamos aqui também; 'lost' é idempotente

            ws.addEventListener('message', async (event) => {
                if (dead) { return; } conn.lastMessage = now(); let text = String(event.data);
                if (text === 'pong') { if (!connected) { connected = true; alertConnection('🟢'); resolve(); } return; } // 1º pong = servidor aceitou
                let frame; try { frame = JSON.parse(text); } catch { return; } let res = frame.res;

                // SEM 'maxAwait' em res = não é mensagem de outro cliente: retorno de um envio/resposta meu (res.messageId | res.replyTo) ou recusa do servidor
                if (getTypeof(res?.maxAwait) !== 'number') {
                    let key = res?.messageId ?? (res?.replyTo && `reply:${res.replyTo}`); if (key) { resolvePending(label, key, frame); } else { serverMsg = String(frame.msg ?? ''); } return;
                }

                // mensagem de outro cliente: guarda por qual servidor chegou (para o messageSend responder pelo mesmo caminho)
                res.roomCurrent = ws['roomCurrent']; if (res.maxAwait > 0) { origin[res.messageId] = label; setTimeout(() => delete origin[res.messageId], (res.maxAwait + 1) * 1000); }
                try { await dispatchMessage({ 'obj': frame, label, }); } catch (catchErr) { alertConnection('⚠️', `[dispatchMessage erro] | ${String(catchErr)}`); }
            });
        })();
    });
}


