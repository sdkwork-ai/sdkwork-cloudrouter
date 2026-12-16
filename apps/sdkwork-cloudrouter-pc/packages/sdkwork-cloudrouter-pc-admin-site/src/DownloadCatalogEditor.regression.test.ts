import { describe, expect, it } from 'vitest';
import { installerExtensionOf } from './DownloadCatalogEditor';

describe('structured catalog installer extension classification', () => {
  it('accepts only the suffix that is actually present on the file', () => {
    expect(installerExtensionOf('CloudRouterSetup.EXE')).toBe('.exe');
    expect(installerExtensionOf('CloudRouterSetup.msi')).toBe('.msi');
    expect(installerExtensionOf('archive.tar.gz')).toBe('.tar.gz');
  });
  it('rejects an installer extension embedded in an unsupported suffix', () => {
    for (const name of ['setup.msi.exe.bak', 'setup.exe.bak', 'setup.msi.incomplete', 'setup.tar.gz.bak', 'setup.png']) {
      expect(installerExtensionOf(name), name).toBeUndefined();
    }
  });
});
