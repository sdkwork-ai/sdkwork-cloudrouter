import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { WORKSPACE_SOURCE_RESOLVE_EXTENSIONS } from '../../scripts/lib/workspace-source-resolution.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      // Drive-owned admin packages are linked from a sibling checkout that has
      // its own React. Pin the whole React surface to this app's copy so a
      // component rendered in a test cannot read a different React context.
      react: path.resolve(__dirname, 'node_modules/react'),
      'react/jsx-runtime': path.resolve(__dirname, 'node_modules/react/jsx-runtime.js'),
      'react/jsx-dev-runtime': path.resolve(__dirname, 'node_modules/react/jsx-dev-runtime.js'),
      'react-dom': path.resolve(__dirname, 'node_modules/react-dom'),
    },
    // Same source-first extension order the app's vite.config uses: workspace
    // packages are consumed as source and an extensionless internal import must
    // bind to authored TypeScript, not a gitignored `tsc` artifact left beside
    // it (`src/*.js`), which would test a stale revision.
    extensions: [...WORKSPACE_SOURCE_RESOLVE_EXTENSIONS],
  },
  test: {
    environment: 'jsdom',
    server: {
      deps: {
        inline: [
          /sdkwork-drive-pc-admin-storage-buckets/,
          /sdkwork-drive-pc-file-preview/,
          /@sdkwork\/ui-pc-react/,
        ],
      },
    },
    include: [
      'packages/sdkwork-cloudrouter-pc-admin-storage/src/__tests__/**/*.test.tsx',
      'packages/sdkwork-cloudrouter-pc-console-gateway/src/ModelGroupsView.test.tsx',
      'packages/sdkwork-cloudrouter-pc-console-api-keys/src/accountGroups.test.ts',
      'packages/sdkwork-cloudrouter-pc-console-api-keys/src/quick-import/quickImport.test.ts',
      'packages/sdkwork-cloudroutes-pc-commons/src/file-upload/upload-declaration.test.ts',
      'packages/sdkwork-cloudroutes-pc-commons/src/drive-media.test.ts',
      'packages/sdkwork-cloudrouter-pc-admin-billing/tests/**/*.test.ts',
      'packages/sdkwork-cloudrouter-pc-admin-invite/tests/**/*.test.ts',
    ],
  },
});
