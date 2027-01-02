export const gothamLines={
  hello:['Welcome to the board. Please keep all your rooks inside the game.'],
  rook:['HE SACRIFICED THE ROOOOOOK!!!'],
  queen:['THE QUEEEEEEN?! ARE YOU INSANE?!'],
  brilliant:["WAIT. HOLD ON. THAT'S ACTUALLY BRILLIANT!"],
  blunder:['What are you doing?!','One move. One beautiful position. Gone.'],
  mistake:['You had a plan. I would love to know what it was.'],
  lostQueen:['NO. NO. NO. NOOOOO! My queen!'],
  check:['CHECK!','My king would like a word with you.'],
  opening:['What opening is this?!','Well, that’s one way to leave the book.'],
  capture:['That piece had a family!','Okay. You can have that one.'],
  quiet:['Interesting. Very interesting.','Bro thinks he’s Magnus Carlsen.','Ladies and gentlemen, we are witnessing something extraordinary.'],
  win:['And that, ladies and gentlemen, is checkmate.'],
  lose:["I'm retiring from chess."],
  draw:['After all that? A DRAW?!']
};

export function gothamEvent(engine,before,move,after,grade,ply){
  const piece=before.board[move.from].toLowerCase();
  const victim=before.board[move.to]?.toLowerCase();
  if(grade==='brilliant'){
    if(piece==='r')return 'rook';
    if(piece==='q')return 'queen';
    return 'brilliant';
  }
  if(victim==='q')return 'lostQueen';
  if(grade==='blunder'||grade==='mistake')return grade;
  if(engine.check(after))return 'check';
  if(victim||move.ep)return 'capture';
  if(ply<=6&&grade!=='book')return 'opening';
  if(ply%6===0)return 'quiet';
}
