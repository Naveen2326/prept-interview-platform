const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await c.connect();
    const result = await c.query(
      'SELECT email, role FROM public."User" ORDER BY email'
    );
    console.log(result.rows);
  } catch (error) {
    console.log("ERROR:", error.message);
  } finally {
    await c.end();
  }
})();
