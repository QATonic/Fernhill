// "npm run health": is Fernhill up, is test mode on, and is your test key right?
import { FERNHILL_URL } from './fernhill.ts';

async function main(): Promise<void> {
  let health: Response;
  try {
    health = await fetch(`${FERNHILL_URL}/api/health`);
  } catch {
    console.log(`Fernhill is not answering at ${FERNHILL_URL}. Is it running?`);
    process.exitCode = 1;
    return;
  }
  console.log(`Fernhill:  ${health.ok ? 'up' : `answered ${health.status}`} at ${FERNHILL_URL}`);

  const config = (await (await fetch(`${FERNHILL_URL}/api/config`)).json()) as { testMode?: unknown };
  const testMode = config.testMode === true;
  console.log(`Test mode: ${testMode ? 'on' : 'off (set FERNHILL_TEST_MODE=1 in the app\'s .env and restart it)'}`);

  const key = process.env.FERNHILL_TEST_KEY;
  if (!testMode) return;
  if (!key) {
    console.log('Test key:  not set in this terminal (set FERNHILL_TEST_KEY)');
    return;
  }
  // A harmless test control: clearing the faults of a customer who does not exist.
  const check = await fetch(`${FERNHILL_URL}/api/test/faults?customerId=key-check`, {
    method: 'DELETE',
    headers: { 'x-fernhill-test-key': key },
  });
  console.log(`Test key:  ${check.status === 204 ? 'accepted' : 'rejected (it must match FERNHILL_TEST_KEY in the app\'s .env)'}`);
}

await main();
