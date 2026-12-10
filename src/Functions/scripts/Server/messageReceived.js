// src\Functions\scripts\Server\messageReceived.js

/*
 * MENSAGENS RECEBIDAS (de outro cliente ou de um POST HTTP).
 * Este arquivo NÃO responde nada e NÃO decide nada: ele só entrega as mensagens a quem quiser vê-las.
 * Qualquer arquivo pode importar 'messageReceived' e registrar o seu bloco (antes OU depois do clientConnect):
 *
 *   messageReceived(async ({ obj, label, }) => {
 *       // AQUI DENTRO você vê as mensagens recebidas
 *       let { messageId, maxAwait, message, roomCurrent, roomOrigin, } = obj.res;
 *       if (maxAwait > 0) { await messageSend({ messageId, message: 'SUA RESPOSTA', }); }   // só se QUISER responder
 *   });
 *   messageReceived(async ({ obj, label, }) => { ... }, 'LOC');   // com 2º argumento: só as mensagens desse servidor (label)
 *
 *   label → servidor pelo qual a mensagem chegou (injetado pelo cliente; o servidor NÃO envia isso)
 *   obj   → { ret, msg, res: { messageId, maxAwait, message, roomCurrent, roomOrigin, }, }
 *           roomCurrent = sala que recebeu | roomOrigin = sala de quem enviou ('LEGACY_HTTP' se veio por HTTP)
 *
 * REGRAS
 *   - Pode registrar VÁRIOS blocos, em arquivos diferentes: TODOS os que combinam com o label recebem CADA mensagem.
 *   - Responder (maxAwait > 0): messageSend({ messageId, message }). Só a PRIMEIRA resposta vale (o servidor ignora as outras)
 *     e precisa chegar em até 'maxAwait' segundos. Se ninguém responder o remetente recebe 'CLIENTE NÃO RESPONDEU A TEMPO'.
 *   - Para de ouvir: messageReceived() retorna uma função → let stop = messageReceived(...); stop();
 *   - SEM ninguém ouvindo ainda: as mensagens ficam guardadas (até 1000) e são entregues ao primeiro bloco que combinar com elas.
 *     Assim nada se perde entre o clientConnect e o seu messageReceived(...).
 *   - Erro dentro do seu bloco só aparece no console; não derruba a conexão nem os outros blocos.
 */

import { now } from './utilities.js';

let listeners = []; // [{ handler, label, }] → label '*' = todos os servidores
let queue = []; // [{ obj, label, }] mensagens que chegaram quando ninguém combinava com elas
let queueMax = 1000;

let matches = (listener, item) => listener.label === '*' || listener.label === item.label;
async function run(handler, item) { try { await handler(item); } catch (catchErr) { console.log(`[${item.label}] [messageReceived erro]`, catchErr); } }
let expired = (item) => item.obj.res?.maxAwait > 0 && now() - item.at > item.obj.res.maxAwait; // maxAwait vencido: o remetente já desistiu

// REGISTRA um bloco para ver as mensagens recebidas (use em qualquer arquivo)
export function messageReceived(handler, label = '*') {
    let listener = { handler, label, }; listeners.push(listener); queue = queue.filter((item) => !expired(item)); let ready = queue.filter((item) => matches(listener, item));
    queue = queue.filter((item) => !ready.includes(item)); for (let item of ready) { run(handler, item); } // entrega o que estava guardado
    return () => { listeners = listeners.filter((l) => l !== listener); };
}

// USO INTERNO (chamada pelo client.js a cada mensagem que chega)
export async function dispatchMessage({ obj, label, }) {
    let item = { obj, label, 'at': now(), }; let targets = listeners.filter((l) => matches(l, item)); if (!targets.length) { queue.push(item); if (queue.length > queueMax) { queue.shift(); } return; }
    await Promise.all(targets.map((l) => run(l.handler, item)));
}


