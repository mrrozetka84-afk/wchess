export const pages = Object.freeze({
  home: '/', singleplayer: '/bots', multiplayer: '/online', sandbox: '/editor',
  friends: '/friends', shop: '/shop', profile: '/profile'
});
export const groups = {
  auth: ['register', 'login', 'logout'],
  admin: ['adminSelf','adminDashboard','adminManage'],
  voice: ['steveVoice','gothamVoice'],
  account: ['inbox','changeNick','setAvatar','dailyTasks','dailySolve'],
  games: ['state', 'create', 'join', 'move', 'captureKing', 'resign', 'claim', 'cancel', 'findMatch', 'matchStatus', 'cancelSearch', 'setRules'],
  social: ['friends', 'invite', 'befriend', 'unlink', 'challenge', 'decline', 'duel', 'watch'],
  wallet: ['botWin','buySkin','equipSkin','buyFinisher','equipFinisher']
};
export const routes = new Map(Object.entries(groups).flatMap(([group, actions]) =>
  actions.map(action => ['/api/' + group + '/' + action, action])
));
export function endpoint(action) {
  for (const [path, name] of routes) if (name === action) return path;
  throw Error('Неизвестное действие');
}
