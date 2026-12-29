import {test,expect} from 'bun:test';
import {skins,paperPiece,arcadePiece} from '../frontend/public/skins.js';

test('Paper and Arcade have separate art for all 24 pieces and catalog prices',()=>{
  const images=new Set();
  for(const [id,price,render] of [['paper',35,paperPiece],['arcade',45,arcadePiece]]){
    expect(skins.find(s=>s.id===id).price).toBe(price);
    for(const side of 'wb')for(const type of 'kqbnrp'){
      const svg=render(type,side);
      expect(svg.startsWith('<svg ')&&svg.endsWith('</svg>')).toBe(true);
      expect(/undefined|NaN/.test(svg)).toBe(false);
      images.add(svg);
    }
    expect(render('unknown','w')).toBe('');
  }
  expect(images.size).toBe(24);
});
