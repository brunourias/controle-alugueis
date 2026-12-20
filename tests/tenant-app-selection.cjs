'use strict';

const assert = require('node:assert/strict');
const calls = [];
global.location = { hostname: 'brunourias.github.io' };
global.firebase = {
  apps: [],
  initializeApp(config, name) {
    const app = {
      name,
      options: config,
      auth() { return { useEmulator: (...args) => calls.push(['auth-emulator', ...args]) }; },
      firestore() { return { useEmulator: (...args) => calls.push(['firestore-emulator', ...args]) }; }
    };
    this.apps.push(app);
    return app;
  }
};

const service = require('../inquilino/tenant-invitations.js');
const production = service.appForCurrentEnvironment();
assert.equal(production.name, 'tenant-portal-production');
assert.equal(production.options.projectId, 'controle-alugueis-38871');
assert.equal(calls.length, 0, 'o site público não deve conectar aos emuladores');
global.location.hostname = 'outside.example';
assert.throws(() => service.appForCurrentEnvironment(), /endereço oficial/);

global.location.hostname = 'localhost';
const emulator = service.appForCurrentEnvironment();
assert.equal(emulator.name, 'tenant-portal-emulator');
assert.deepEqual(calls.map(item => item[0]), ['auth-emulator', 'firestore-emulator']);

console.log('PASS: GitHub Pages usa Firebase de produção; localhost permanece isolado nos emuladores.');
