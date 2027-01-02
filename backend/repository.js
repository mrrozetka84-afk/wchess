import { drizzle } from 'drizzle-orm/bun-sqlite';
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { and, eq, gt, lte, or } from 'drizzle-orm';

const users = sqliteTable('users', {
  name: text('name').primaryKey(), salt: text('salt').notNull(), pw: text('pw').notNull()
});
const sessions = sqliteTable('sessions', {
  token: text('token').primaryKey(),
  name: text('name').notNull().references(() => users.name),
  expires: integer('expires').notNull()
});
const rooms = sqliteTable('rooms', {
  code: text('code').primaryKey(), data: text('data', {mode:'json'}).notNull()
});
const active = sqliteTable('active', {
  name: text('name').primaryKey().references(() => users.name),
  code: text('code').notNull().references(() => rooms.code)
});

export function repository(sqlite) {
  const orm = drizzle({ client: sqlite });
  return {
    user: name => orm.select().from(users).where(eq(users.name,name)).get(),
    register: record => orm.insert(users).values(record).onConflictDoNothing().returning({name:users.name}).get(),
    session: token => orm.select().from(sessions).where(and(eq(sessions.token,token),gt(sessions.expires,Date.now()))).get(),
    revoke: token => orm.delete(sessions).where(or(eq(sessions.token,token),lte(sessions.expires,Date.now()))).run(),
    issue: record => orm.insert(sessions).values(record).run(),
    current: name => orm.select().from(active).where(eq(active.name,name)).get()?.code,
    room: code => code ? orm.select().from(rooms).where(eq(rooms.code,code)).get()?.data : null,
    saveRoom(game, {activate=true}={}) {
      const {code} = game;
      orm.insert(rooms).values({code,data:game}).onConflictDoUpdate({target:rooms.code,set:{data:game}}).run();
      if (!activate) return;
      for (const name of [game.w,game.b]) if (name && name!==game.bot?.name)
        orm.insert(active).values({name,code}).onConflictDoUpdate({target:active.name,set:{code}}).run();
    }
  };
}
