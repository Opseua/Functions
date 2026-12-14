// src\Functions\scripts\Server\runFunction.js

/*
 * Executa as funções de um 'message' cuja CASCA (name, retInf, par, execMode) o handle já validou.
 * Roda no Cloudflare, no Fly.io (execução local) e nos clientes (Node e Chrome). 100% JS, sem HTTP/WS aqui.
 *
 * message: { name, retInf?, par } OU { funs: [{ name, retInf?, par }], execMode? }
 * execMode: 0 = todas ao mesmo tempo (padrão) | 1 = uma após a outra, erro NÃO para as próximas | 2 = uma após a outra, erro IGNORA as próximas
 * Erro (para o execMode 2) = função inexistente, exceção ou retorno com ret: false
 * Retorno: objeto único → retorno da função | array → { ret, msg, res: [ { idx, ... } ] }
 */

async function runFunction(message, { waitUntil, } = {}) {
    let nameFun = `runFunction`; let isArr = getTypeof(message.funs) === 'array'; let list = isArr ? message.funs : [message,]; let execMode = [0, 1, 2,].includes(message.execMode) ? message.execMode : 0;

    let runOne = async ({ item, idx, }) => {
        let { name, par, } = item; if (['fetch', 'eval', 'Function', 'handle', 'runFunction',].includes(name)) { return { idx, ...setRetRun({ 'p1': `FUNÇÃO PROIBIDA`, nameFun, }), }; }
        let retInf = item.retInf ?? true; let fun = globalThis[name]; let retFun; if (getTypeof(fun) !== 'function') { return { idx, ...setRetRun({ 'p1': `FUNÇÃO NÃO ENCONTRADA '${name}'`, nameFun, }), }; }
        try {
            if (retInf) {
                // ESPERAR RETORNO: SIM
                retFun = await fun(par);
            } else {
                // ESPERAR RETORNO: NÃO
                let p = (async () => fun(par))().catch(() => { }); if (getTypeof(waitUntil) === 'function') { waitUntil(p); } retFun = setRetRun({ 'p2': { 'ret': true, }, 'nameFun': name, });
            }
        } catch (catchErr) { retFun = setRetRun({ 'p1': `${catchErr}`, 'nameFun': name, }); }
        return { idx, ...retFun, };
    };

    let arr = [];
    if (execMode === 0) {
        // EXECUTAR TODAS DE UMA VEZ: SIM
        arr = await Promise.all(list.map((item, idx) => runOne({ item, idx, })));
    } else {
        // EXECUTAR TODAS DE UMA VEZ: NÃO
        let failed = false;
        for (let [idx, item,] of list.entries()) {
            // CONTINUAR SE DER { ret: false }: SIM
            if (execMode === 2 && failed) { arr[idx] = { idx, ...setRetRun({ 'p1': `IGNORADO`, 'nameFun': item.name, }), }; continue; }

            // CONTINUAR SE DER { ret: false }: NÃO
            arr[idx] = await runOne({ item, idx, }); if (!arr[idx].ret) { failed = true; }
        }
    }

    if (!isArr) { let ret = arr[0]; delete ret.idx; return ret; }
    return setRetRun({ 'p1': { 'ret': arr.every((r) => r.ret), 'res': arr, }, nameFun, 'retRes': true, });
}

globalThis['runFunction'] = runFunction;


