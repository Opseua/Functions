// src\resources\@imports.js

/* eslint-disable custom/regraA */

// FUNÇÕES COMPARTILHADAS
import './@functions.js';

// FUNÇÕES
import './api.js';
import './file.js';

// LIBS
import '../scripts/libs/blowfish.js';
import '../scripts/libs/spark-md5.js';

// -----------------------------------------------

let env = ['NODE', 'CLOUDFLARE',].includes(engName) ? envTemp : {}; globalThis['env'] = env; globalThis['config'] = {};
let readConfig = (['EXTENSION', 'HTML',].includes(engName) || engSystem === 'WINDOWS') ? 1 : ['NODE', 'CLOUDFLARE',].includes(engName) ? 2 : 0;

async function prepareAll() {

    // LER CONFIG
    console.log('→', 'prepareAll', 111);

    // if (engName === 'NODE') { readConfig = 2; } // TESTES
    if (engName === 'EXTENSION') { for (let t = Date.now() + 3000; !globalThis['_extensionPaths'] && Date.now() < t;) { await new Promise(r => setTimeout(r, 25)); } } // MANTER DENTRO E ANTES DA LEITURA!!!
    if (readConfig === 1) { let x = 'src/config.json'; config = (await file({ 'action': 'read', 'path': engSystem === 'WINDOWS' ? x : `src/Functions/${x}`, 'functionLocal': true, })).res; }
    else { await import(`../config.json.enc.js`); config = encryptDecrypt(encryptDecrypt(env.confSecurityPass, 'B89D2CEE76D850D7', false), config.data, false); } config = JSON.parse(config || '{}');

    console.log('→', 'prepareAll', 222, config.passwordRaw);

}
globalThis['prepareAll'] = prepareAll;


