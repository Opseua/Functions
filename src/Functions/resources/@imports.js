// src\Functions\resources\@imports.js

/* eslint-disable custom/regraA */

// FUNÇÕES COMPARTILHADAS
import './@functions.js';

// FUNÇÕES
import './api.js';
import './configStorage.js';
import './file.js';
import './getToken.js';
import './googleSheets.js';
import './regex.js';

// LIBS
import '../scripts/libs/blowfish.js';
import '../scripts/libs/spark-md5.js';

// SCRIPTS
import '../scripts/Server/runFunction.js';

// -----------------------------------------------

globalThis['config'] = ['NODE', 'CLOUDFLARE',].includes(engName) ? config : {};
let readConfig = (['EXTENSION', 'HTML',].includes(engName) || engSystem === 'WINDOWS') ? 1 : ['NODE', 'CLOUDFLARE',].includes(engName) ? 2 : 0;

async function prepareAll() {
    // LER CONFIG
    // console.log('→', 'prepareAll', 111, '| readConfig →', readConfig);

    // if (engName === 'NODE') { readConfig = 2; } // TESTES
    if (engName === 'EXTENSION') { for (let t = Date.now() + 3000; !globalThis['_getPathInfo'] && Date.now() < t;) { await new Promise(r => setTimeout(r, 25)); } } // MANTER DENTRO E ANTES DA LEITURA!!!
    let oriConfig = config; if (readConfig === 1) { config = (await file({ 'action': 'read', 'path': `src/Functions/config.json`, 'functionLocal': true, })).res; }
    else { await import(`../config.json.enc.js`); config = encryptDecrypt(encryptDecrypt(config.confSecurityPass, 'B89D2CEE76D850D7', false), ___config.data, false); } config = JSON.parse(config || '{}');
    globalThis['passwordRaw'] = config.passwordRaw; globalThis['confSecurityPass'] = config.confSecurityPass; config['env'] = oriConfig;

    // console.log('→', 'prepareAll', 222, '|', passwordRaw, '|', confSecurityPass);
}
globalThis['prepareAll'] = prepareAll;


