import "express-serve-static-core";

declare global {
  namespace Express {
    interface User {
      id?: string;
      displayName?: string;
      username?: string;
      _json?: {
        steamid?: string;
      };
      photos?: Array<{
        value?: string;
      }>;
    }
  }
}

declare module "express-serve-static-core" {
  interface Request {
    auth: import("../validation/loadout-schemas").SessionUser;
    authToken?: string;
    requestId: string;
  }
}

export {};
