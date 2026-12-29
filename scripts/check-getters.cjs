const babel = require('@babel/core');
const path = require('node:path');
const source = 'const client = { ...{}, get serverOnly() { throw new Error("Server getter evaluated"); } };';
const { code } = babel.transformSync(source, { configFile: path.resolve('babel.config.js'), filename: 'getter-test.js' });
new Function('require', code)(require);
console.log('PASS: los getters de servidor no se evalúan al construir el cliente.');
