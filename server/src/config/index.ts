import path from "node:path";

import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const DEFAULT_PORT = 4173;
const DEFAULT_BODY_LIMIT = "1mb";
const MIN_SECRET_LENGTH = 32;
const AUTH_COOKIE_NAME_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const BODY_LIMIT_PATTERN = /^\d+\s*(b|kb|mb)$/i;

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().trim().min(1).default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(DEFAULT_PORT),
  BASE_URL: z.string().trim().url().optional(),
  SESSION_SECRET: z.string().min(MIN_SECRET_LENGTH, "SESSION_SECRET must be at least 32 characters."),
  JWT_SECRET: z.string().min(MIN_SECRET_LENGTH, "JWT_SECRET must be at least 32 characters."),
  AUTH_COOKIE_NAME: z
    .string()
    .trim()
    .regex(
      AUTH_COOKIE_NAME_PATTERN,
      "AUTH_COOKIE_NAME must contain only letters, numbers, hyphens, or underscores."
    )
    .default("csskin_auth"),
  STEAM_API_KEY: z.string().trim().min(1, "STEAM_API_KEY is required."),
  DB_HOST: z.string().trim().min(1).default("127.0.0.1"),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_NAME: z.string().trim().min(1).default("csskin"),
  DB_USER: z.string().trim().min(1).default("root"),
  DB_PASS: z.string().default(""),
  BODY_LIMIT: z
    .string()
    .trim()
    .regex(BODY_LIMIT_PATTERN, "BODY_LIMIT must be a byte string such as 1mb or 512kb.")
    .default(DEFAULT_BODY_LIMIT),
  TRUST_PROXY: z.union([z.literal("true"), z.literal("false")]).optional()
});

const env = envSchema.parse(process.env);
const rootDir = path.resolve(__dirname, "..", "..", "..");
const publicDir = path.join(rootDir, "public");
const baseUrl = new URL(env.BASE_URL ?? `http://127.0.0.1:${env.PORT}`);
const isProduction = env.NODE_ENV === "production";
const secureCookies = isProduction || baseUrl.protocol === "https:";

if (isProduction && !secureCookies) {
  throw new Error("BASE_URL must use https in production.");
}

export const config = Object.freeze({
  nodeEnv: env.NODE_ENV,
  isProduction,
  host: env.HOST,
  port: env.PORT,
  rootDir,
  publicDir,
  baseUrl,
  authCookieName: env.AUTH_COOKIE_NAME,
  trustProxy: env.TRUST_PROXY === "true" || (isProduction && secureCookies),
  request: {
    bodyLimit: env.BODY_LIMIT
  },
  session: {
    name: "csskin_session",
    secret: env.SESSION_SECRET,
    maxAgeMs: 1000 * 60 * 60 * 24 * 7
  },
  cookies: {
    secure: secureCookies,
    maxAgeMs: 1000 * 60 * 60 * 24 * 7
  },
  auth: {
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: "7d"
  },
  steam: {
    apiKey: env.STEAM_API_KEY
  },
  database: {
    host: env.DB_HOST,
    port: env.DB_PORT,
    name: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASS
  }
});
