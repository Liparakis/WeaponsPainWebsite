import { pool } from "../db/pool";
import { AuthTokenRepository } from "../repositories/auth-token-repository";
import { AuthService } from "./auth-service";

export const authTokenRepository = new AuthTokenRepository(pool);
export const authService = new AuthService(authTokenRepository);
