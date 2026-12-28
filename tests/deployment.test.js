import { test, expect } from 'bun:test';
import { deployment } from '../backend/deployment.js';

function req(host, origin, site='same-origin') {
  return new Request('http://'+host+'/api/auth/login', {method:'POST',
    headers:{host,origin,'sec-fetch-site':site}});
}
test('Local default and Render port, binding, TLS origin',()=>{
  const local=deployment({});
  expect(local.port).toBe(3000);
  expect(local.hostname).toBe('127.0.0.1');
  expect(local.acceptOrigin(req('localhost:3000','http://localhost:3000'))).toBe(true);
  const render=deployment({RENDER_EXTERNAL_URL:'https://test.onrender.com'});
  expect(render.port).toBe(10000);
  expect(render.hostname).toBe('0.0.0.0');
  expect(render.acceptOrigin(req('test.onrender.com','https://test.onrender.com'))).toBe(true);
  expect(render.acceptOrigin(req('chess.example.test','https://chess.example.test'))).toBe(true);
  expect(render.acceptOrigin(req('chess.example.test','https://evil.example.test','cross-site'))).toBe(false);
  expect(render.acceptOrigin(req('chess.example.test','https://evil.example.test'))).toBe(false);
  expect(render.acceptOrigin(req('chess.example.test','http://chess.example.test'))).toBe(false);
});
test('Legacy ORIGIN and explicit port',()=>{
  const render=deployment({RENDER_EXTERNAL_URL:'https://test.onrender.com',ORIGIN:'https://chess.example.test',PORT:'12345'});
  expect(render.port).toBe(12345);
  expect(render.acceptOrigin(req('chess.example.test','https://chess.example.test'))).toBe(true);
  expect(render.acceptOrigin(req('test.onrender.com','https://test.onrender.com'))).toBe(true);
  expect(render.acceptOrigin(req('other.example.test','https://other.example.test'))).toBe(false);
});
