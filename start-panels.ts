import { spawn, type ChildProcess } from 'node:child_process';
import { getInternalSyncSecret } from './src/server/sync-secret.ts';

// Ensure the shared sync secret file exists before spawning child servers.
getInternalSyncSecret();

const children: ChildProcess[] = [];

function launch(name: string, script: string) {
  const child = spawn(process.execPath, ['--import', 'tsx', script], {
    stdio: 'inherit',
    env: process.env,
  });

  child.on('exit', (code, signal) => {
    if (signal !== 'SIGINT' && signal !== 'SIGTERM' && code && code !== 0) {
      console.error(`[${name}] توقف بخطأ (code=${code}).`);
    }
  });

  children.push(child);
}

console.log('جارٍ تشغيل لوحات إدارة تومية TOUMIA...');
console.log('- لوحة الإدارة والطلبات: http://127.0.0.1:3001');
console.log('- لوحة إضافة وتعديل المنتجات: http://127.0.0.1:3002');

launch('admin', 'admin-server.ts');
launch('products', 'products-server.ts');

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
