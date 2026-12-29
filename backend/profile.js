export const renamePrice=1000;
export const renamePeriod=30*24*60*60*1000;
export function renameTerms(profile,now=Date.now()){
  const next=profile?.free_renamed_at?profile.free_renamed_at+renamePeriod:0;
  return {nextFreeRename:next,renameCost:now>=next?0:renamePrice};
}
export function normalizeName(value){
  const name=typeof value==='string'?value.trim().toLowerCase():'';
  return /^[a-zа-яё0-9_]{3,24}$/u.test(name)?name:null;
}

// Must run inside one database transaction. Insert/delete all changed primary
// keys explicitly: Turso replication uses the row's primary key as its address.
export function renameAccount(db,oldName,newName,profile,paid,now){
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  run('INSERT INTO users(name,salt,pw) SELECT ?,salt,pw FROM users WHERE name=?',newName,oldName);
  for(const [table,fields] of [['active','code'],['ratings','elo']]){
    run('INSERT INTO '+table+'(name,'+fields+') SELECT ?,'+fields+' FROM '+table+' WHERE name=?',newName,oldName);
    run('DELETE FROM '+table+' WHERE name=?',oldName);
  }
  for(const [table,fields] of [['skin_purchases','skin,amount,purchased_at'],['skin_selection','skin'],['finisher_selection','finisher']]){
    run('INSERT INTO '+table+'(owner,'+fields+') SELECT ?,'+fields+' FROM '+table+' WHERE owner=?',newName,oldName);
    run('DELETE FROM '+table+' WHERE owner=?',oldName);
  }
  run('UPDATE admin_accounts SET owner=? WHERE owner=?',newName,oldName);
  run('UPDATE sessions SET name=? WHERE name=?',newName,oldName);
  run('UPDATE coin_rewards SET owner=? WHERE owner=?',newName,oldName);
  run('DELETE FROM matchmaking WHERE name=?',oldName);
  const friends=all('SELECT * FROM friends WHERE lo=? OR hi=?',oldName,oldName);
  run('DELETE FROM friends WHERE lo=? OR hi=?',oldName,oldName);
  const replace=name=>name===oldName?newName:name;
  for(const row of friends){
    const [lo,hi]=[replace(row.lo),replace(row.hi)].sort();
    run('INSERT INTO friends(lo,hi,sender,accepted,challenger,expires) VALUES (?,?,?,?,?,?)',
      lo,hi,replace(row.sender),row.accepted,replace(row.challenger),row.expires);
  }
  run(`UPDATE rooms SET data=json_set(data,'$.w',? ) WHERE json_extract(data,'$.w')=?`,newName,oldName);
  run(`UPDATE rooms SET data=json_set(data,'$.b',? ) WHERE json_extract(data,'$.b')=?`,newName,oldName);
  run('INSERT INTO player_profiles(name,avatar,free_renamed_at,rename_spent) VALUES (?,?,?,?)',
    newName,profile?.avatar??0,paid?(profile?.free_renamed_at??0):now,(profile?.rename_spent??0)+(paid?renamePrice:0));
  run('DELETE FROM player_profiles WHERE name=?',oldName);
  run('DELETE FROM users WHERE name=?',oldName);
}
