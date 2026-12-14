// src\Functions\resources\configStorage.js

/* global properties, PropertiesService */

// EXEMPLOS NO FINAL

let nameFun = `configStorage`, _KEY = `___configStorage`;
async function configStorage(inf = {}) {
    let ret = { 'ret': false, }, hides = inf.hides || []; function setRet(p1, p2) { ret = setRetRun({ p1, p2, nameFun, hides, }); return ret; }
    try {
        let act = inf?.action, needVal = ['set', 'addInArr', 'addInObj',].includes(act);
        let rules = {
            'keepOnly': true, 'keys': {
                'action': { 'required': true, 'types': ['string',], 'values': ['set', 'get', 'del', 'addInArr', 'addInObj',], }, 'key': { 'required': true, 'types': ['string',], },
                'path': { 'types': ['string',], 'default': 'log/tempConfig.json', }, 'value': { 'required': needVal, 'allowEmpty': true, 'types': ['string', 'number', 'boolean', 'object', 'array', 'null',], },
                'functionLocal': { 'types': ['boolean',], 'default': false, }, 'returnValueKey': { 'types': ['boolean',], 'default': false, }, 'returnValueAll': { 'types': ['boolean',], 'default': false, },
                'concat': { 'types': ['boolean',], 'default': false, },
            },
        };
        let retValidatePar = validatePar({ 'par': inf, rules, nameFun, 'action': act, }); if (!retValidatePar.ret) { return retValidatePar; } inf = retValidatePar.res;
        let { action, key, value, path, functionLocal, returnValueKey, returnValueAll, concat, } = inf;

        // VALIDAÇÕES ESPECÍFICAS
        if (['addInArr', 'addInObj',].includes(action) && key === '*') { return setRet([action, `'key' NÃO PODE SER '*'`,]); }
        if (((action === 'set' && key === '*') || action === 'addInObj') && getTypeof(value) !== 'object') { return setRet([action, `'value' DEVE SER OBJETO`,]); }

        // LER DADOS DO AMBIENTE
        let rd = await configStorage_helper({ 'step': 'read', path, functionLocal, }); if (!rd.ret) { return setRet([action, rd.msg,]); } let data = rd.res || {};

        // HELPERS DE CAMINHO ANINHADO (chaveA.chaveB[0].chaveC)
        let isPath = key !== '*' && (key.includes('.') || key.includes('['));
        let parseSteps = (k) => { let s = [], m, re = /([^.[\]]+)|\[(\d+)\]/g; while ((m = re.exec(k))) { s.push(m[2] !== undefined ? Number(m[2]) : m[1]); } return s; };
        let steps = isPath ? parseSteps(key) : null;
        let getBy = (obj, st) => {
            let cur = obj, fp = ''; for (let p of st) {
                let isNum = getTypeof(p) === 'number'; fp += isNum ? `[${p}]` : (fp ? `.${p}` : p);
                if (cur === null || cur === undefined || (isNum ? getTypeof(cur) !== 'array' || cur[p] === undefined : getTypeof(cur) !== 'object' || !(p in cur))) { return { 'ret': false, fp, }; }
                cur = cur[p];
            } return { 'ret': true, 'res': cur, };
        };
        let setBy = (obj, st, fn) => {
            let cur = obj; for (let i = 0; i < st.length - 1; i++) {
                let p = st[i], want = getTypeof(st[i + 1]) === 'number' ? 'array' : 'object'; if (getTypeof(cur[p]) !== want) { cur[p] = want === 'array' ? [] : {}; } cur = cur[p];
            } fn(cur, st[st.length - 1]); return obj;
        };
        let chkTypes = (obj, st) => {
            let cur = obj; for (let i = 0; i < st.length - 1; i++) {
                let p = st[i], want = getTypeof(st[i + 1]) === 'number' ? 'array' : 'object', at = cur[p];
                if (at === undefined) { return { 'ret': true, }; } if (getTypeof(at) !== want) { return { 'ret': false, 'bad': getTypeof(at), want, }; } cur = at;
            } return { 'ret': true, };
        };

        // PROCESSAR ACTION
        if (['get', 'del',].includes(action) && key !== '*') {
            if (isPath) { let g = getBy(data, steps); if (!g.ret) { return setRet([action, `CAMINHO NÃO ENCONTRADO '${g.fp}'`,]); } }
            else if (!(key in data)) { return setRet([action, `CHAVE NÃO ENCONTRADA '${key}'`,]); }
        }
        if (action === 'set') {
            if (key === '*') { data = value; } else if (isPath) { setBy(data, steps, (o, k) => { o[k] = value; }); } else { data[key] = value; }
        } else if (action === 'del') {
            if (key === '*') { data = {}; } else if (isPath) { setBy(data, steps, (o, k) => { if (Array.isArray(o)) { o.splice(k, 1); } else { delete o[k]; } }); } else { delete data[key]; }
        } else if (['addInArr', 'addInObj',].includes(action)) {
            let want = action === 'addInArr' ? 'array' : 'object', tmp;
            if (isPath) {
                let c = chkTypes(data, steps); if (!c.ret) { return setRet([action, `TIPO INCOMPATÍVEL ('${c.bad}' ≠ '${c.want}')`,]); }
                let g = getBy(data, steps); tmp = g.ret ? g.res : (want === 'array' ? [] : {});
            } else { tmp = data[key] !== undefined ? data[key] : (want === 'array' ? [] : {}); }
            if (getTypeof(tmp) !== want) { return setRet([action, `TIPO INCOMPATÍVEL ('${getTypeof(tmp)}' ≠ '${want}')`,]); }
            if (action === 'addInArr') { tmp.push(...(concat && Array.isArray(value) ? value : [value,])); } else { tmp = { ...tmp, ...value, }; }
            if (isPath) { setBy(data, steps, (o, k) => { o[k] = tmp; }); } else { data[key] = tmp; }
        }

        // SALVAR NO AMBIENTE (SE HOUVE ALTERAÇÃO)
        if (action !== 'get') {
            let wr = await configStorage_helper({ 'step': 'write', path, functionLocal, data, }); if (!wr.ret) { return setRet([action, wr.msg,]); }
        }

        // MONTAR RETORNO
        let out = { 'ret': true, }, hasRes = action === 'get' || (action !== 'del' && returnValueKey) || returnValueAll;
        if (hasRes) { out.res = (returnValueAll || key === '*') ? data : (isPath ? getBy(data, steps).res : data[key]); }
        ret = setRet([action, false,], out);

    } catch (catchErr) {
        return setRet(`<TRY CATCH> ${catchErr.message || catchErr}`);
    }

    return setRet(ret);
}

// ----------------------------------------------------------------------
// HELPER (LEITURA E ESCRITA POR AMBIENTE)
// ----------------------------------------------------------------------
async function configStorage_helper(inf = {}) {
    let { step, path, functionLocal, data, } = inf;
    try {
        // [0: UNKNOWN | 1: EXTENSION | 2: NODE | 3: GOOGLE | 4: HTML | 5: CLOUDFLARE] 

        if (engName === 'EXTENSION') {
            if (step === 'read') { let res = await new Promise((r) => chrome.storage.local.get(null, (d) => r(d || {}))); return { 'ret': true, res, }; }
            await new Promise((r) => chrome.storage.local.clear(() => r(true)));
            await new Promise((r) => chrome.storage.local.set(data, () => r(true))); return { 'ret': true, };

        } else if (engName === 'NODE') {
            let p = engSystem === 'WINDOWS' && !path.includes(':') ? `../Functions/${path}` : path;
            if (step === 'read') { let r = await file({ 'action': 'read', 'path': p, functionLocal, }); return { 'ret': true, 'res': r.ret ? JSON.parse(r.res || '{}') : {}, }; }
            let w = await file({ 'action': 'write', 'path': p, 'content': JSON.stringify(data, null, 2), functionLocal, });
            return w.ret ? { 'ret': true, } : { 'ret': false, 'msg': w.msg, };

        } else if (engName === 'GOOGLE') {
            let props = typeof properties !== 'undefined' ? properties : PropertiesService.getScriptProperties(); // NÃO COLOCAR A 'getTypeof' AQUI!!!
            if (step === 'read') { let raw = props.getProperty(_KEY); return { 'ret': true, 'res': raw ? JSON.parse(raw) : {}, }; }
            props.setProperty(_KEY, JSON.stringify(data)); return { 'ret': true, };

        } else if (engName === 'HTML') {
            if (step === 'read') { return { 'ret': true, 'res': globalThis[_KEY] || {}, }; }
            globalThis[_KEY] = data; return { 'ret': true, };

        } else if (engName === 'CLOUDFLARE') {
            let kv = globalThis.envTemp?.OBJ_KV; if (!kv) { return { 'ret': false, 'msg': `'OBJ_KV' NÃO ENCONTRADO`, }; }
            if (step === 'read') { let raw = await kv.get(_KEY, { 'type': 'text', }); return { 'ret': true, 'res': raw ? JSON.parse(raw) : {}, }; }
            await kv.put(_KEY, JSON.stringify(data)); return { 'ret': true, };

        }

        return { 'ret': false, 'msg': `INDISPONÍVEL NO AMBIENTE '${engName}'`, };

    } catch (catchErr) {
        return { 'ret': false, 'msg': `<TRY CATCH HELPER> ${catchErr.message || catchErr}`, };
    }
}

globalThis['configStorage'] = configStorage;



// 'path': 'log/tempConfig.json' (APENAS NODE) | 'functionLocal': true/false (APENAS NODE)
// 'returnValueKey': true (RETORNA O VALOR DA CHAVE) | 'returnValueAll': true (RETORNA TODO O OBJETO) | 'concat': true (NO addInArr, ESPALHA O ARRAY)

// let infConfigStorage, retConfigStorage;

// [set] (SIMPLES, ANINHADO E RAIZ '*')
// infConfigStorage = { 'action': 'set', 'key': 'chaveA', 'value': 'CASA', };
// infConfigStorage = { 'action': 'set', 'key': 'chaveA.chaveB', 'value': 'CARRO', };
// infConfigStorage = { 'action': 'set', 'key': 'chaveA.chaveB[0]', 'value': 'CADEIRA', };
// infConfigStorage = { 'action': 'set', 'key': '*', 'value': { 'chaveA': 'CASA', }, };
// infConfigStorage = { 'action': 'set', 'key': 'chaveA', 'value': 'VALOR', 'returnValueKey': true, };
// infConfigStorage = { 'action': 'set', 'key': 'chaveA', 'value': 'VALOR', }; // CLOUDFLARE

// [get] (SIMPLES, ANINHADO E RAIZ '*')
// infConfigStorage = { 'action': 'get', 'key': 'chaveA', };
// infConfigStorage = { 'action': 'get', 'key': 'chaveA.chaveB', };
// infConfigStorage = { 'action': 'get', 'key': 'chaveA.chaveB[0]', };
// infConfigStorage = { 'action': 'get', 'key': '*', };

// [del] (SIMPLES, ANINHADO E RAIZ '*')
// infConfigStorage = { 'action': 'del', 'key': 'chaveA.chaveB[0]', };
// infConfigStorage = { 'action': 'del', 'key': 'chaveA.chaveB', };
// infConfigStorage = { 'action': 'del', 'key': 'chaveA', };
// infConfigStorage = { 'action': 'del', 'key': '*', };

// [addInArr]
// infConfigStorage = { 'action': 'addInArr', 'key': 'lista', 'value': `CASA ${Math.trunc(Date.now() / 1000)}`, };
// infConfigStorage = { 'action': 'addInArr', 'key': 'chaveA.lista', 'value': ['ITEM_1', 'ITEM_2',], 'concat': true, };
// infConfigStorage = { 'action': 'addInArr', 'key': 'chaveA.chaveB[0].lista', 'value': 'CADEIRA', 'returnValueKey': true, };

// [addInObj]
// infConfigStorage = { 'action': 'addInObj', 'key': 'chaveA', 'value': { 'chaveB': { 'keyA': 'AAA', 'keyB': 'BBB', }, }, };
// infConfigStorage = { 'action': 'addInObj', 'key': 'chaveA.chaveB', 'value': { 'keyC': 'CCC', }, };
// infConfigStorage = { 'action': 'addInObj', 'key': 'chaveA.chaveC[0]', 'value': { 'keyD': 'DDD', }, 'returnValueAll': true, };

// retConfigStorage = await configStorage(infConfigStorage); console.log(retConfigStorage);


