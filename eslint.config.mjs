import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'dev-dist/**/*', 'node_modules/**/*', 'src/**/*', 'public/**/*', '*.ts', '*.js', '*.mjs']
  },
  firebaseRulesPlugin.configs['flat/recommended']
];
