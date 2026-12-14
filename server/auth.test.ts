import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  sanitizeUserForClient,
  verifyAsaasWebhookToken,
} from './auth';

test('hashPassword e verifyPassword validam scrypt e migram senha legado', () => {
  const hashed = hashPassword('segredoSuper123');
  assert.ok(hashed.startsWith('scrypt$'));
  assert.deepEqual(verifyPassword('segredoSuper123', hashed), { valid: true, needsRehash: false });
  assert.deepEqual(verifyPassword('errada', hashed), { valid: false, needsRehash: false });

  // Compatibilidade controlada com senha em texto legado do seed
  assert.deepEqual(verifyPassword('caramelo123', 'caramelo123'), { valid: true, needsRehash: true });
  assert.deepEqual(verifyPassword('outra', 'caramelo123'), { valid: false, needsRehash: false });
});

test('signSessionToken e verifySessionToken detectam adulteracao e expiracao', () => {
  const token = signSessionToken({ sub: 'usr-1', role: 'admin' }, 60_000);
  const decoded = verifySessionToken(token);
  assert.equal(decoded?.sub, 'usr-1');
  assert.equal(decoded?.role, 'admin');

  const tampered = `${token.slice(0, -3)}xxx`;
  assert.equal(verifySessionToken(tampered), null);

  const expired = signSessionToken({ sub: 'usr-1', role: 'player' }, -1000);
  assert.equal(verifySessionToken(expired), null);
});

test('sanitizeUserForClient remove o campo senha sem mutar outros atributos', () => {
  const safe = sanitizeUserForClient({
    id: 'usr-1',
    nickname: 'Caramelo',
    senha: 'scrypt$salt$hash',
    role: 'player',
  });
  assert.equal('senha' in safe, false);
  assert.equal(safe.nickname, 'Caramelo');
});

test('verifyAsaasWebhookToken exige token valido quando configurado ou em producao', () => {
  assert.equal(verifyAsaasWebhookToken('tok_123', 'tok_123', 'production'), true);
  assert.equal(verifyAsaasWebhookToken('errado', 'tok_123', 'production'), false);
  assert.equal(verifyAsaasWebhookToken(undefined, undefined, 'production'), false);
  assert.equal(verifyAsaasWebhookToken(undefined, undefined, 'sandbox'), true);
});
