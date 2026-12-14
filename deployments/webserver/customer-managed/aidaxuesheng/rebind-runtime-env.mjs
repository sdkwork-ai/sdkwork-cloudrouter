#!/usr/bin/env node
/**
 * Retired deployment-time base-URL rebind.
 *
 * Replacing only the base URLs of a canonical default-brand build leaves the
 * default brand's public application token embedded in the bundle. The customer
 * IAM server then rejects the token with `40103 invalid or expired IAM access
 * token`. Build with the aidaxuesheng OEM env configuration instead.
 */

console.error(
  '[rebind-runtime-env] retired: deployment-time base-URL rebinding is forbidden.\n'
  + 'Use the aidaxuesheng OEM env config under '
  + 'etc/oem/aidaxuesheng/config/aidaxuesheng.com/, then rebuild with --oem-domain aidaxuesheng.com:\n'
  + '  node ../sdkwork-specs/tools/oem-build-context.mjs --root . --oem-domain aidaxuesheng.com\n'
  + '  node ../sdkwork-specs/tools/build-browser-client.mjs --root . --architecture pc '
  + '--environment prod --deployment-profile cloud --oem-domain aidaxuesheng.com\n'
  + '  node ../sdkwork-specs/tools/build-browser-client.mjs --root . --architecture h5 '
  + '--environment prod --deployment-profile cloud --oem-domain aidaxuesheng.com\n'
  + '  node scripts/check-cloud-router-oem-build.mjs --root . --oem-domain aidaxuesheng.com '
  + '--environment production',
);
process.exit(1);
