// @ts-check

const ESCAPE_MARKER = 'keep:';

const TOOLING_PREFIXES = [
  'eslint',
  'global ',
  'globals ',
  'exported ',
  '@ts-',
  '@type ',
  '@jsx',
  '/ <reference',
  'prettier-ignore',
  'istanbul ignore',
  'c8 ignore',
  '@vite-ignore',
  '@__PURE__',
  '#__PURE__',
  ESCAPE_MARKER,
];

const normalize = (/** @type {string} */ value) => value.replace(/^\*+/, '').trim();

/** @type {import('eslint').Rule.RuleModule} */
export const noComments = {
  meta: {
    type: 'suggestion',
    docs: {
      description: `Disallow comments unless they are tooling directives or start with "${ESCAPE_MARKER}"`,
    },
    schema: [],
    messages: {
      noComment: `Comments are not allowed. If this one is strictly necessary, start it with "${ESCAPE_MARKER}".`,
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type !== 'Line' && comment.type !== 'Block') continue;
          const text = normalize(comment.value);
          if (TOOLING_PREFIXES.some((prefix) => text.startsWith(prefix))) continue;
          context.report({ loc: comment.loc ?? { line: 1, column: 0 }, messageId: 'noComment' });
        }
      },
    };
  },
};

export default {
  meta: { name: 'local' },
  rules: { 'no-comments': noComments },
};
