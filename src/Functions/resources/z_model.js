// src\Functions\resources\z_model.js

// let infModel, retModel;
// infModel = { 'action': 'get', 'text': `UMdoisTRES`, 'folder': 'exemplo', };
// infModel = { 'action': 'run', 'text': `UMdoisTRES`, 'hides': ['folder',], };
// retModel = await model(infModel); console.log(retModel);

// DEIXAR 'nameFun' FORA DA FUNÇÃO SE FOR USAR HELPER (ASSIM O HELPER TAMBÉM ENXERGA O NOME)
let nameFun = `model`;
async function model(inf = {}) {
    let ret = { 'ret': false, }, hides = inf.hides || []; function setRet(p1, p2) { ret = setRetRun({ p1, p2, nameFun, hides, }); return ret; }
    try {
        // 1. REGRAS DE VALIDAÇÃO (validatePar)
        let rulesModel = {
            'keepOrder': true, // EM ÚLTIMO CASO
            'keepOnly': true,
            'keys': {
                'action': { 'required': true, 'types': ['string',], 'values': ['VALOR A', 'VALOR B',], 'default': 'padrao', },
            },
        };

        // 2. VALIDAÇÃO DOS PARÂMETROS (FLUXO DESCENDO ATÉ O FINAL, SEM RETURN NO MEIO)
        let retValidatePar = validatePar({ 'par': inf, 'rules': rulesModel, nameFun, 'action': inf?.action, }); if (!retValidatePar.ret) { return retValidatePar; } inf = retValidatePar.res;
        let { action, } = inf;

        if (action !== 'AAA') {
            return setRet(`VALIDAÇÃO`); // { ret: false, msg: 'model: ERRO | VALIDAÇÃO' }
        }

        if (action !== 'BBB') {
            return setRet([`get`, `VALIDAÇÃO`,]); // { ret: false, msg: 'model [get]: ERRO | VALIDAÇÃO' }
        }

        ret = setRet({ 'ret': true, 'msg': 'AAA', 'res': 'RESULTADO', }); // { ret: true, msg: 'AAA', res: 'RESULTADO' }
        ret = setRet(`CONCLUÍDO`, { 'ret': true, 'res': 'RESULTADO', }); // { ret: true, msg: 'model: OK | CONCLUÍDO', res: 'RESULTADO' }
        ret = setRet([`get`, `CONCLUÍDO`,], { 'ret': true, 'res': 'RESULTADO', }); // { ret: true, msg: 'model [get]: OK | CONCLUÍDO', res: 'RESULTADO' }
        ret = setRet([`get`, null,], { 'ret': true, 'res': 'RESULTADO', }); // { ret: true, msg: 'model [get]: OK', res: 'RESULTADO' }
        ret = setRet([null, `CONCLUÍDO`,], { 'ret': true, 'res': 'RESULTADO', }); // { ret: true, msg: 'model: OK | CONCLUÍDO', res: 'RESULTADO' }

    } catch (catchErr) {
        setRet(`<TRY CATCH> ${catchErr.message || catchErr}`);
    }

    return setRet(ret);
}

// ----------------------------------------------------------------------
// HELPER (OPCIONAL — USAR APENAS QUANDO HOUVER LÓGICA COMPLEXA POR AMBIENTE)
// ----------------------------------------------------------------------
// eslint-disable-next-line no-unused-vars
async function model_helper(inf = {}) {
    let ret = { 'ret': false, 'msg': `STEP INVÁLIDO`, };
    let { step, } = inf;

    try {
        // IMPORTAR LIBS ([APENAS NODE] SE NECESSÁRIO)
        // if (['NODE',].includes(engName) && !globalThis._minhaLib) {
        //     globalThis['_minhaLib'] = await import('minha-lib');
        // }

        if (step === 'process') {
            let { data, folder, } = inf;

            if (['NODE',].includes(engName)) {
                ret = { 'ret': true, 'res': { 'env': engName, folder, data, }, };
            } else if (['GOOGLE',].includes(engName)) {
                ret = { 'ret': true, 'res': { 'env': engName, folder, data, }, };
            } else {
                // EXTENSION | HTML | CLOUDFLARE
                ret = { 'ret': true, 'res': { 'env': engName, folder, data, }, };
            }
        }
    } catch (catchErr) {
        ret = { 'ret': false, 'msg': `<TRY CATCH HELPER> ${catchErr.message || catchErr}`, };
    }

    return ret;
}

globalThis['model'] = model;


