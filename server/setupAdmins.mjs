import './env.mjs';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import {
  getDb,
  closeDb,
  ensureAdminAccounts,
  setAdminPassword,
  PRIMARY_ADMIN_ACCOUNTS,
} from './db.mjs';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--from-env') args.fromEnv = true;
    else if (token === '--email' && argv[i + 1]) {
      args.email = argv[i + 1];
      i += 1;
    } else if (token === '--password' && argv[i + 1]) {
      args.password = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const db = getDb();

  try {
    ensureAdminAccounts(db);

    if (args.email && args.password) {
      const res = setAdminPassword(db, args.email, args.password);
      if (res.error) {
        console.error(`Error: ${res.error}`);
        process.exitCode = 1;
        return;
      }
      console.log(`Updated admin credentials for ${res.profile.email}.`);
      return;
    }

    if (args.fromEnv) {
      for (const admin of PRIMARY_ADMIN_ACCOUNTS) {
        const row = db
          .prepare('SELECT email, role, account_status, password_hash IS NOT NULL AS has_password FROM profiles WHERE lower(email) = lower(?)')
          .get(admin.email);
        console.log(
          `- ${row.email}: role=${row.role}, status=${row.account_status}, passwordConfigured=${Boolean(row.has_password)}`
        );
      }
      return;
    }

    const rl = readline.createInterface({ input, output });
    try {
      console.log('LinkRMG Primary Admin Setup');
      console.log('Press Enter on any prompt to keep the existing password (if already configured).\n');

      for (const admin of PRIMARY_ADMIN_ACCOUNTS) {
        const current = db
          .prepare('SELECT password_hash IS NOT NULL AS has_password FROM profiles WHERE lower(email) = lower(?)')
          .get(admin.email);
        const statusLabel = current?.has_password ? 'configured' : 'not configured';
        const pw = (
          await rl.question(`Set password for ${admin.email} (currently ${statusLabel}, min 6 chars): `)
        ).trim();

        if (!pw) continue;

        const res = setAdminPassword(db, admin.email, pw);
        if (res.error) {
          console.error(`  Skipped ${admin.email}: ${res.error}`);
          process.exitCode = 1;
        } else {
          console.log(`  Password updated for ${res.profile.email}.`);
        }
      }
    } finally {
      rl.close();
    }
  } finally {
    closeDb();
  }
}

main();
