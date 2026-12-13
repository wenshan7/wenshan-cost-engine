'use strict';
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const path = require('node:path');
const read = (name) => fs.readFileSync(path.join(__dirname, name), 'utf8');
const integrity = (text) =>
  "'sha256-" + createHash('sha256').update(text).digest('base64') + "'";
const css = read('style.css');
const scripts = [];
const source = read('index.html')
  .replace('<body>', '<body data-example="shop">')
  .replace(
    '<link rel="stylesheet" href="style.css" />',
    () => '<style>' + css + '</style>',
  )
  .replace(/<script src="([a-z]+\.js)"><\/script>/g, (_, file) => {
    const script = read(file);
    scripts.push(integrity(script));
    return '<script>' + script + '</script>';
  });
if (scripts.length !== 3 || !source.includes('<style>'))
  throw Error('Check stylesheet and script links');
const html = source.replace(
  "script-src 'self'; style-src 'self'",
  'script-src ' + scripts.join(' ') + '; style-src ' + integrity(css),
);
fs.writeFileSync('Wenshan-Cost-v0.4.0.html', html, { flag: 'wx' });
