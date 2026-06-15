// ESLint v9 flat config —— AI求职助手
// 浏览器扩展 ESM 项目，零框架依赖
import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default [
    {
        ignores: [
            'node_modules/**',
            'dist/**',
            '.vite/**',
            'tests/e2e/reports/**',
            'playwright-report/**',
            'test-results/**',
            'tests/_archive/**',
            '.aicoding/**',
            '**/*.min.js',
            '**/lib/**',
            '**/pdfjs/**',
        ],
    },
    js.configs.recommended,
    {
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {
                ...globals.browser,
                ...globals.node,
                chrome: 'readonly',
            },
        },
        rules: {
            // 风格类
            'no-var': 'warn',
            'prefer-const': 'warn',
            'prefer-arrow-callback': 'warn',
            'no-console': 'off',
            // 质量类
            eqeqeq: ['warn', 'always', { null: 'ignore' }],
            'no-unused-vars': [
                'warn',
                {
                    argsIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    caughtErrorsIgnorePattern: '^_',
                },
            ],
            'no-undef': 'error',
            'no-undefined': 'off',
            'no-empty': ['warn', { allowEmptyCatch: true }],
        },
    },
    {
        files: ['tests/**/*.js', 'tests/**/*.cjs'],
        languageOptions: {
            globals: {
                ...globals.node,
                ...globals.browser,
                // Vitest 全局函数
                describe: 'readonly',
                it: 'readonly',
                test: 'readonly',
                expect: 'readonly',
                beforeAll: 'readonly',
                afterAll: 'readonly',
                beforeEach: 'readonly',
                afterEach: 'readonly',
                vi: 'readonly',
                vitest: 'readonly',
            },
        },
        rules: {
            'no-console': 'off',
        },
    },
    prettier,
];
