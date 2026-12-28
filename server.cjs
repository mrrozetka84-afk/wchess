// Compatibility entry point for the existing Render start command: node server.cjs
const { spawn, spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const cwd = __dirname;
function step(args) {
  const r = spawnSync('bun',args,{cwd,stdio:'inherit'});
  if(r.error) throw r.error;
  if(r.status !== 0) process.exit(r.status || 1);
}
if (!existsSync(join(cwd,'node_modules','elysia')) ||
    (process.env.TURSO_DATABASE_URL && !existsSync(join(cwd,'node_modules','@libsql','client')))) step(['install','--production']);
if (!existsSync(join(cwd,'frontend','dist','index.html'))) step(['run','build']);
const child = spawn('bun',['backend/server.js'],{cwd,stdio:'inherit'});
child.on('error', e => {console.error(e); process.exitCode=1;});
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>child.kill(signal));
child.on('exit',(code,signal)=>{process.exitCode=code ?? (signal ? 1 : 0);});
