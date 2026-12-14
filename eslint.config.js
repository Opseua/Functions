import { jsConfig } from '../../../ARQUIVOS/PROJETOS/Extension/src/.eslintrc.js';

export default [
    ...jsConfig,
    {
        'rules': {
            'max-len': ['error', { ...jsConfig[0].rules['max-len'][1], 'code': 210, },],
        },
    },
];


