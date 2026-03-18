import mysql from "mysql2/promise";

import { config } from "../config";

export const pool = mysql.createPool({
  host: config.database.host,
  port: config.database.port,
  database: config.database.name,
  user: config.database.user,
  password: config.database.password,
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true,
  enableKeepAlive: true,
  decimalNumbers: true
});
