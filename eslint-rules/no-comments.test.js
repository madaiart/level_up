// @ts-check
import { after, describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import { noComments } from './no-comments.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.afterAll = after;

const error = { messageId: 'noComment' };

new RuleTester().run('no-comments', noComments, {
  valid: [
    'const a = 1;',
    '// keep: required by the pg driver\nconst a = 1;',
    '/* keep: multi\n line reason */\nconst a = 1;',
    '// eslint-disable-next-line no-console\nconsole.log(1);',
    '/* eslint-disable */\nconst a = 1;',
    '// @ts-expect-error broken upstream types\nconst a = 1;',
    '// @ts-check\nconst a = 1;',
    "/** @type {import('jest').Config} */\nconst a = {};",
    '/// <reference types="vite/client" />\nconst a = 1;',
    '// prettier-ignore\nconst a   = 1;',
    '#!/usr/bin/env node\nconst a = 1;',
  ],
  invalid: [
    { code: '// explains the code\nconst a = 1;', errors: [error] },
    { code: 'const a = 1; // trailing note', errors: [error] },
    { code: '/** Name of the product. */\nexport const a = 1;', errors: [error] },
    { code: '/* block */ const a = 1;', errors: [error] },
    { code: '// TODO later\n// keep: needed\n// another', errors: [error, error] },
    { code: '// Keep: wrong case\nconst a = 1;', errors: [error] },
  ],
});
