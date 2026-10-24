// "npm run seed": puts the database back to the seed. Stop the app first.
import { config } from './config.js';
import { initDatabase, resetDatabase } from './db.js';

initDatabase();
resetDatabase();
console.log(`Seeded ${config.databaseFile}: 24 products, 4 categories, 2 staff accounts.`);
