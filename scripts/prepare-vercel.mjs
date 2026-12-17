import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const sourceDir = path.join(rootDir, 'src', 'main', 'resources', 'static');
const outDir = path.join(rootDir, 'dist-vercel');

const rawBase = process.env.QUANTIX_API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || '';
const apiBaseUrl = rawBase.trim().replace(/\/+$/, '');

fs.rmSync(outDir, { recursive: true, force: true });
fs.cpSync(sourceDir, outDir, { recursive: true });

const runtimeConfigPath = path.join(outDir, 'js', 'runtime-config.js');
const content = `// Generated at Vercel build time from QUANTIX_API_BASE_URL
window.__QUANTIX_RUNTIME_CONFIG__ = {
    apiBaseUrl: ${JSON.stringify(apiBaseUrl)}
};
`;

fs.writeFileSync(runtimeConfigPath, content, 'utf8');
console.log(`Prepared Vercel static output in dist-vercel (apiBaseUrl=${apiBaseUrl ? apiBaseUrl : '<same-origin>'})`);

