import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startupError } from '../utils/startupError.js';

test('startup diagnostics identify MongoDB SRV errors without logging secrets', () => {
  const error = Object.assign(new Error('mongodb+srv://student:credential@private.example.edu'), {
    code: 'ECONNREFUSED', syscall: 'querySrv',
  });
  const result = startupError('MongoDB connection', error);
  assert.match(result, /MongoDB connection.*ECONNREFUSED.*SRV/);
  assert.doesNotMatch(result, /credential|private\.example/);
});

test('startup diagnostics distinguish database, configuration, and HTTP failures', () => {
  assert.match(startupError('configuration', { name: 'Error', code: 'PORT_INVALID' }), /PORT must be an integer/);
  assert.match(startupError('MongoDB indexes', { name: 'MongoServerError', code: 11000 }), /unique index/);
  assert.match(startupError('HTTP listener', { name: 'Error', code: 'EADDRINUSE' }), /port is already in use/);
});
