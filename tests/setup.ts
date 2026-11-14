// Unit tests never call a real LLM.
process.env.LLM_API_KEY = "";
process.env.AUTH_SECRET = process.env.AUTH_SECRET || "test-secret-test-secret-test-secret-123";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "file:./test.db";
