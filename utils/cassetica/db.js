import { neon } from '@neondatabase/serverless';

// One HTTP query per call; each statement runs in its own transaction.
const sql = neon(process.env.DATABASE_URL);

export default sql;
