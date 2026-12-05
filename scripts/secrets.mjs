// Prints two new random secrets for Vercel. Run: node scripts/secrets.mjs
// Copy each one into your password manager, then into Vercel. Never into chat or files.
import { randomBytes } from 'node:crypto';

const make = () => randomBytes(32).toString('hex');
console.log('');
console.log('SESSION_SECRET  ' + make());
console.log('CRON_SECRET     ' + make());
console.log('');
console.log('Each run gives new values. Close this window after copying them.');
