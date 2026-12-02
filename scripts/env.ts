import fs from "node:fs";
import path from "node:path";

export function loadProjectEnv(): void {
  const root = process.cwd();
  for (const name of [".env.local", ".env"]) {
    const filePath = path.join(root, name);
    if (fs.existsSync(filePath)) {
      process.loadEnvFile(filePath);
    }
  }
}
