import {test,expect} from 'bun:test';
import {eloChange} from '../backend/elo.js';

test('Equal ratings, upsets and draws',()=>{
  expect(eloChange(1000,1000,'w')).toEqual({w:16,b:-16});
  expect(eloChange(1000,1000,'b')).toEqual({w:-16,b:16});
  expect(eloChange(1000,1000)).toEqual({w:0,b:0});
  expect(eloChange(800,1200,'w')).toEqual({w:29,b:-29});
  expect(eloChange(1200,800)).toEqual({w:-13,b:13});
  expect(eloChange(0,0,'b')).toEqual({w:0,b:0});
});
