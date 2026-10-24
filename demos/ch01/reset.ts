// "npm run reset": puts Fernhill's data back to the seed. Needs test mode.
import { FERNHILL_URL, testKey } from './fernhill.ts';

const response = await fetch(`${FERNHILL_URL}/api/test/reset`, {
  method: 'POST',
  headers: { 'x-fernhill-test-key': testKey() },
});
if (response.status === 204) {
  console.log('Fernhill is back to its seed data.');
} else {
  console.log(`Reset failed with status ${response.status}. Run "npm run health" to see why.`);
  process.exitCode = 1;
}
