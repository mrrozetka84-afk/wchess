import { createHash } from 'node:crypto';
import { initialElo } from './elo.js';

export function playerKey(name,salt){
  return createHash('sha256').update('admin-target:'+name+':'+salt).digest('hex');
}

export function adminDashboard(db,search,page){
  const now=Date.now(),size=20;
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const matching=one('SELECT COUNT(*) AS total FROM users WHERE instr(name,?)>0',search).total;
  const pages=Math.max(1,Math.ceil(matching/size));
  page=Math.min(page,pages-1);
  const players=all(`SELECT u.name,u.salt,COALESCE(p.avatar,0) AS avatar,
    COALESCE(r.elo,?) AS elo, a.slot IS NOT NULL AS admin,
    EXISTS(SELECT 1 FROM sessions s WHERE s.name=u.name AND s.expires>?) AS signedIn,
    EXISTS(SELECT 1 FROM active ac JOIN rooms g ON g.code=ac.code WHERE ac.name=u.name
      AND json_extract(g.data,'$.b') IS NOT NULL AND json_extract(g.data,'$.result') IS NULL) AS playing,
    COALESCE((SELECT SUM(amount) FROM coin_rewards WHERE owner=u.name),0)
      -COALESCE((SELECT SUM(amount) FROM skin_purchases WHERE owner=u.name),0)
      -COALESCE(p.rename_spent,0) AS balance,
    (SELECT COUNT(*) FROM rooms WHERE json_extract(data,'$.result') IS NOT NULL
      AND json_extract(data,'$.b') IS NOT NULL
      AND (json_extract(data,'$.w')=u.name OR json_extract(data,'$.b')=u.name)) AS games
    FROM users u LEFT JOIN player_profiles p ON p.name=u.name
    LEFT JOIN ratings r ON r.name=u.name LEFT JOIN admin_accounts a ON a.owner=u.name
    WHERE instr(u.name,?)>0 ORDER BY u.name LIMIT ? OFFSET ?`,initialElo,now,search,size,page*size)
    .map(({salt,...player})=>({...player,key:playerKey(player.name,salt)}));
  const overview=one(`SELECT
    (SELECT COUNT(*) FROM users) AS players,
    (SELECT COUNT(DISTINCT name) FROM sessions WHERE expires>?) AS signedIn,
    (SELECT COUNT(*) FROM matchmaking WHERE expires>?) AS searching,
    (SELECT COUNT(*) FROM rooms WHERE json_extract(data,'$.b') IS NOT NULL AND json_extract(data,'$.result') IS NULL) AS live,
    (SELECT COUNT(*) FROM rooms WHERE json_extract(data,'$.b') IS NOT NULL AND json_extract(data,'$.result') IS NOT NULL) AS finished,
    (SELECT COALESCE(SUM(c.amount),0) FROM coin_rewards c JOIN users u ON u.name=c.owner)
    -(SELECT COALESCE(SUM(p.amount),0) FROM skin_purchases p JOIN users u ON u.name=p.owner)
    -(SELECT COALESCE(SUM(rename_spent),0) FROM player_profiles) AS balance`,now,now);
  const rooms=all(`SELECT code,json_extract(data,'$.w') AS white,json_extract(data,'$.b') AS black,
    json_array_length(data,'$.moves') AS moves,json_extract(data,'$.bot') IS NOT NULL AS bot,
    json_extract(data,'$.variant') IS NOT NULL AS custom FROM rooms
    WHERE json_extract(data,'$.b') IS NOT NULL AND json_extract(data,'$.result') IS NULL
    ORDER BY rowid DESC LIMIT 12`);
  const history=all(`SELECT actor,target,operation,amount,created_at FROM (
    SELECT e.actor,e.target,e.operation,e.amount,e.created_at FROM admin_player_events e
    UNION ALL
    SELECT COALESCE(a.owner,'#'||e.slot),COALESCE(a.owner,'#'||e.slot),e.operation,e.amount,e.created_at
      FROM admin_events e JOIN admin_accounts a ON a.slot=e.slot
    ) ORDER BY created_at DESC LIMIT 40`);
  return {overview,players,rooms,history,page,pages,matching};
}
