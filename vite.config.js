import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import { resolve, join, dirname } from 'node:path';
import { readFileSync, copyFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// 读取现有 manifest.json
const manifest = JSON.parse(
    readFileSync(resolve(__dirname, 'src/manifest.json'), 'utf-8')
);

/**
 * 复制整个目录的递归工具
 */
function copyDirSync(src, dest) {
    mkdirSync(dest, { recursive: true });
    for (const entry of readdirSync(src)) {
        const sPath = join(src, entry);
        const dPath = join(dest, entry);
        if (statSync(sPath).isDirectory()) {
            copyDirSync(sPath, dPath);
        } else {
            copyFileSync(sPath, dPath);
        }
    }
}

/**
 * 自定义 Vite 插件：build 结束后把 lib/ 整个复制到 dist/lib/
 * 解决 CRXJS 不把非入口静态资源复制到 dist 的问题
 */
function copyLibPlugin() {
    return {
        name: 'copy-lib-to-dist',
        apply: 'build',
        closeBundle() {
            const src = resolve(__dirname, 'src/lib');
            const dest = resolve(__dirname, 'dist/lib');
            try {
                copyDirSync(src, dest);
                console.log('[copy-lib] lib/ → dist/lib/ ✓');
            } catch (e) {
                this.error(`[copy-lib] 失败: ${e.message}`);
            }
        },
    };
}

export default defineConfig({
    root: resolve(__dirname, 'src'),
    publicDir: resolve(__dirname, 'src/icons'),
    build: {
        outDir: resolve(__dirname, 'dist'),
        emptyOutDir: true,
        rollupOptions: {
            input: {
                sidepanel: resolve(__dirname, 'src/sidepanel.html'),
                options: resolve(__dirname, 'src/options.html'),
                recordsPage: resolve(__dirname, 'src/records-page.html'),
                background: resolve(__dirname, 'src/background.js'),
                content: resolve(__dirname, 'src/content.js'),
            },
            output: {
                entryFileNames: (chunk) => {
                    if (['background', 'content'].includes(chunk.name)) {
                        return '[name].js';
                    }
                    return 'assets/[name]-[hash].js';
                },
                chunkFileNames: 'assets/[name]-[hash].js',
                assetFileNames: 'assets/[name]-[hash][extname]',
            },
        },
    },
    plugins: [crx({ manifest }), copyLibPlugin()],
    server: {
        port: 5173,
        strictPort: true,
        hmr: {
            port: 5174,
        },
    },
});
