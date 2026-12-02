/** @type {import('stylelint').Config} */
export default {
  extends: [
    'stylelint-config-standard',
    'stylelint-config-html/html',
    'stylelint-config-html/astro',
    'stylelint-config-recess-order',
  ],
  plugins: ['stylelint-order'],
  rules: {
    'order/order': ['custom-properties', 'declarations'],
    'selector-class-pattern': ['^[a-z][a-zA-Z0-9-]+$'],
    // .toc a と .pager a のように同じ要素に当たらないセレクタ同士でも順番を求め、並べ替えても別の組で指摘が出続けるため無効にする
    'no-descending-specificity': null,
    'import-notation': 'string',
  },
}
