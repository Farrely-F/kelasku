import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET || "dev-only-secret-change-me-in-production-0123456789",
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  database: drizzleAdapter(db, { provider: "sqlite", schema, usePlural: true }),
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 8 },
  user: {
    additionalFields: {
      schoolId: { type: "string", required: false, input: false },
      mustChangePassword: { type: "boolean", required: false, input: false },
      usernameChanged: { type: "boolean", required: false, input: false },
    },
  },
  // Cache sesi di cookie bertanda tangan: getSession tidak query DB tiap request (latensi Turso).
  session: { cookieCache: { enabled: true, maxAge: 60 } },
  rateLimit: { enabled: true, window: 300, max: 100, customRules: { "/sign-in/username": { window: 300, max: 5 } } },
  plugins: [username({ minUsernameLength: 3 }), nextCookies()],
});
