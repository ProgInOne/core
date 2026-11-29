/**
 * What tells one language app from another where the shared server code needs it (third
 * extraction 2a): names in messages, the production data folder, and the default ports. The
 * JavaScript app is `ProgInOne` on 4310 (web dev 5173); the Go app `ProgInOne Go` on 4311 (5174),
 * so both can run side by side.
 */
export interface AppIdentity {
  /** Shown in messages: `ProgInOne`, `ProgInOne Go`. */
  displayName: string;
  /** Production data folder name under the OS data folder (macOS `~/Library/Application Support`). */
  dataFolderName: string;
  /** Server port when neither config.json nor `PROGINONE_PORT` sets one. */
  defaultPort: number;
  /** Port of the web app's Vite dev server, allowed as an API origin in development. */
  webDevPort: number;
}

/** API origins of the web dev server (development only). */
export function devOrigins(identity: Pick<AppIdentity, 'webDevPort'>): string[] {
  const port = String(identity.webDevPort);
  return [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
}
