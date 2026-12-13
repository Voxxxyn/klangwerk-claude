import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Erzeugt dist/sw.js aus src/pwa/sw-template.js.
 * Die App-Shell (HTML, JS, CSS, Schriften, Icons) wird vollständig vorab
 * gespeichert; die Klangpakete verwaltet der Offline-Manager separat, damit
 * sie App-Updates überstehen.
 */
function serviceWorker(): Plugin {
  return {
    name: 'klangwerk-sw',
    apply: 'build',
    closeBundle() {
      const dist = join(process.cwd(), 'dist');
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const f of readdirSync(dir)) {
          const p = join(dir, f);
          if (statSync(p).isDirectory()) {
            if (relative(dist, p) === 'samples') continue;
            walk(p);
          } else files.push(relative(dist, p).split('\\').join('/'));
        }
      };
      walk(dist);
      // .woff-Varianten sind nur Rückfall für sehr alte Browser; iPadOS lädt immer .woff2
      const shell = files.filter((f) => f !== 'sw.js' && !f.endsWith('.map') && !f.endsWith('.woff')).sort();
      const hash = createHash('sha256');
      for (const f of shell) hash.update(f).update(readFileSync(join(dist, f)));
      const version = hash.digest('hex').slice(0, 12);
      const tpl = readFileSync(join(process.cwd(), 'src/pwa/sw-template.js'), 'utf8');
      writeFileSync(
        join(dist, 'sw.js'),
        tpl.replaceAll('__VERSION__', version).replace('__SHELL__', JSON.stringify(['./', ...shell])),
      );
      writeFileSync(join(dist, 'version.json'), JSON.stringify({ version, built: new Date().toISOString() }));
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
  },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['./vitest.setup.ts'],
  },
} as any);
