import * as fs from 'node:fs';
import * as path from 'node:path';

export type LogTransport = {
  write: (line: string) => void;
};

export function createConsoleTransport(): LogTransport {
  return {
    write: (line) => {
      console.log(line);
    }
  };
}

export function createFileTransport(options: {
  dir?: string;
  fileName?: string;
  maxBytes?: number;
}): LogTransport {
  const dir = options.dir ?? path.join(process.cwd(), 'logs');
  const fileName = options.fileName ?? 'app.log';
  const filePath = path.join(dir, fileName);
  const maxBytes = options.maxBytes ?? 25 * 1024 * 1024;

  fs.mkdirSync(dir, { recursive: true });

  return {
    write: (line) => {
      try {
        if (fs.existsSync(filePath)) {
          const stat = fs.statSync(filePath);
          if (stat.size > maxBytes) {
            const rotated = `${filePath}.${Date.now()}.log`;
            fs.renameSync(filePath, rotated);
          }
        }
        fs.appendFileSync(filePath, `${line}\n`, 'utf8');
      } catch {
        // ignore transport failures to avoid cascading issues
      }
    }
  };
}
