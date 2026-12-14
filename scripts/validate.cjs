#!/usr/bin/env node
// Checks data/conferences.yml. Run locally with:  node scripts/validate.cjs
const fs = require('fs');
const path = require('path');
const yaml = require('../assets/vendor/js-yaml.min.js');
const { validateData } = require('../assets/validate.js');

const file = path.join(__dirname, '..', 'data', 'conferences.yml');
let data;
try {
  data = yaml.load(fs.readFileSync(file, 'utf8'));
} catch (e) {
  console.error('✗ YAML syntax error in data/conferences.yml\n\n' + e.message);
  process.exit(1);
}
const errors = validateData(data);
if (errors.length) {
  console.error('✗ ' + errors.length + ' problem(s) in data/conferences.yml:\n');
  errors.forEach((e) => console.error('  - ' + e));
  process.exit(1);
}
const n = data.conferences.reduce((s, c) => s + c.confs.length, 0);
console.log(`✓ data/conferences.yml is valid (${data.conferences.length} conferences, ${n} editions)`);
