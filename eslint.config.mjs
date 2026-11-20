import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'public-gen/**/*', '_next/**/*', 'node_modules/**/*', 'scrollcraft/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
