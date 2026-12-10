// src\Functions\scripts\Server\utilities.js

export let checkConnectionDelay = 10; export let checkConnectionSleep = 2; export let now = () => Math.trunc(Date.now() / 1000);
export let bodyBytesMaxWs = 500 * 1024; // limite do WebSocket (500KB): bytes do frame inteiro. Igual ou maior → o messageSend manda por HTTP POST (e o servidor recusa se chegar por WS)
export let bodyBytesMaxHttp = 50 * 1024 * 1024; // limite do body do HTTP (50MB)
export let maxAwaitMax = 300; // maior maxAwait aceito pelo servidor, em segundos (5 minutos)
export let portWsHttp = 5555;
export let debugMode = false; // Para mostra o body COMPLETO recebido pelo servidor que encaminha as mensagens da ORIGEM para o DESTINO

export function setRet({ ret, tag, msg, res, }) {
    ret = !!ret; return { ret, 'msg': `${tag}: ${ret ? 'OK' : 'ERRO'}${msg ? ` | ${msg}` : ''}`, ...(res !== undefined && { res, }), };
}

// Limpa o retorno que SAI do messageSend (a lógica interna continua usando messageId/replyTo em 'res'):
// só messageId/replyTo → sem 'res' | messageId + message → 'res' vira o próprio 'message' da resposta
export function cleanRet({ obj, }) {
    let res = obj.res; if (res && typeof res === 'object' && ('messageId' in res || 'replyTo' in res)) {
        let rest = { ...res, }; delete rest.messageId; delete rest.replyTo; res = 'message' in rest ? rest.message : (Object.keys(rest).length ? rest : undefined);
    } return { 'ret': obj.ret, 'msg': obj.msg, ...(res !== undefined && { res, }), };
}

// shortRet: ret true e res JÁ é um retorno ({ ret, msg, ... }) → devolve só o res. Senão devolve como está
export function outRet({ obj, }) {
    return debugMode ? obj : shortRet({ 'obj': cleanRet({ obj, }), });
}

// Data/hora LOCAL do computador. full: true → 'DD/MM/YYYY HH:MM:SS.mmm' | full: false → 'HH:MM:SS'
export function formatDate({ date = new Date(), full = true, } = {}) {
    let p = (n, size = 2) => String(n).padStart(size, '0'); let hour = `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
    return full ? `${p(date.getDate())}/${p(date.getMonth() + 1)}/${date.getFullYear()} ${hour}.${p(date.getMilliseconds(), 3)}` : hour;
}

// Gera o 'messageId' no formato 'YYYY_MM_DD-HH.MM.SS.SSS-<label>' (horário UTC).
// - Cliente AVANÇADO: usa o 'label' do servidor pelo qual está enviando (ex.: '2026_12_06-14.03.22.123-WEB').
// - Servidor: usa 'LEGACY_HTTP' (POST) ou 'LEGACY_WS' (cliente legacy que não mandou id).
// OBS: o id só precisa ser único; ninguém deve extrair informação de dentro dele.
export function genMessageId(label) {
    let d = new Date(); let p = (n, size = 2) => String(n).padStart(size, '0');
    return `${d.getUTCFullYear()}_${p(d.getUTCMonth() + 1)}_${p(d.getUTCDate())}-${p(d.getUTCHours())}.${p(d.getUTCMinutes())}.${p(d.getUTCSeconds())}.${p(d.getUTCMilliseconds(), 3)}-${label}`;
}

let notSendIsAlive = false; // TESTE (keepalive): true = ESTE processo fica mudo: não manda ping, não responde pong e não derruba ninguém (só o handshake do 🟢 passa)
// ping: () => envia 'ping' (só o cliente) | pong: () => envia 'pong' (só o servidor) | drop: encerra a conexão
// Retorna o 'stop'. O servidor chama stop.pong() ao receber um 'ping' (a função decide se responde)
export function checkConnection({ getLast, getLastSent, delay = checkConnectionDelay, sleep = checkConnectionSleep, ping, pong, drop, }) {
    let timer, firstPong = true; let idle = (get) => now() - get(); let stop = () => clearTimeout(timer);
    stop.pong = () => { let skip = notSendIsAlive && !firstPong; firstPong = false; if (!skip && pong) { pong(); } }; // o 1º pong (handshake) sempre vai
    if (ping) { ping(); } if (notSendIsAlive) { return stop; } //  handshake: o 1º ping sempre vai | mudo: sem timer, então não manda ping e não derruba
    function check() {
        if (idle(getLast) >= delay) { if (!ping) { return drop(); } ping(); timer = setTimeout(() => { if (idle(getLast) >= delay) { drop(); } else { check(); } }, sleep * 1000); return; }
        if (getLastSent && idle(getLastSent) >= delay) { ping(); } // só enviei pouco: o ping avisa que estou vivo (o próprio ping atualiza o lastSent)
        timer = setTimeout(check, Math.min(delay - idle(getLast), getLastSent ? delay - idle(getLastSent) : Infinity) * 1000);
    } timer = setTimeout(check, delay * 1000); return stop;
}

// Mostra no console: HH.MM.SS.SSS - TEXTO
export function logConsole(text) {
    let d = new Date(), p = (n, size = 2) => String(n).padStart(size, '0'); console.log(`${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)} - ${text}`);
}


