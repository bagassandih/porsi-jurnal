// A local Supabase stub for tests. No deployed project is needed.
process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";
delete process.env.GEMINI_API_KEY;
delete process.env.GEMINI_MODEL;
