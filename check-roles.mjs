import "dotenv/config";
import pg from "pg";
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});
try {
  const result = await pool.query(
    'SELECT role, COUNT(*)::int AS total FROM "User" GROUP BY role ORDER BY role'
  );
  console.log("Database User Roles:");
  console.table(result.rows);
} catch (error) {
  console.error("Database Error:", error.message);
} finally {
  await pool.end();
}
