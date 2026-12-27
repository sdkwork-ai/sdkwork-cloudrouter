import os
import subprocess
import sys
import tempfile
import unittest

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPT = os.path.join(REPO, 'deployments', 'edge', 'inject-bootstrap-tag.py')

EDGE_DEFER = '<script defer src="/__sdkwork/credential-entry-bootstrap.js"></script>'
EDGE_LEGACY = '<script src="/__sdkwork/credential-entry-bootstrap.js"></script>'
BUILD_SYNC = '<script src="/credential-entry-bootstrap-35c636e4d57d.js"></script>'
BUILD_DEFER = '<script defer src="/credential-entry-bootstrap-35c636e4d57d.js"></script>'


class InjectBootstrapTagTest(unittest.TestCase):
    def run_script(self, root):
        env = dict(os.environ, SDKWORK_CLOUDROUTER_WEB_ROOT=root)
        return subprocess.run(
            [sys.executable, SCRIPT],
            env=env,
            check=True,
            capture_output=True,
            text=True,
        )

    def write(self, root, rel, body):
        path = os.path.join(root, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w', encoding='utf-8') as handle:
            handle.write(body)
        return path

    def read(self, path):
        with open(path, encoding='utf-8') as handle:
            return handle.read()

    def test_pc_renderer_token_script_is_deferred_so_public_token_wins(self):
        with tempfile.TemporaryDirectory() as root:
            html = (
                '<html><head>\n'
                f'    {EDGE_DEFER}\n'
                f'    {BUILD_SYNC}\n'
                '    <script type="module" src="/runtime-env.js"></script>\n'
                '</head></html>\n'
            )
            pc = self.write(root, 'pc/index.html', html)
            self.run_script(root)
            result = self.read(pc)
            self.assertIn(f'{EDGE_DEFER}\n    {BUILD_DEFER}', result)
            self.assertLess(result.index(EDGE_DEFER), result.index(BUILD_DEFER))
            self.assertNotIn(BUILD_SYNC, result)
            # idempotent second run
            second = self.run_script(root)
            self.assertEqual(self.read(pc), result)
            self.assertIn('bootstrap tag present', second.stdout)

    def test_legacy_edge_tag_and_missing_tag_become_deferred_pair(self):
        with tempfile.TemporaryDirectory() as root:
            legacy = self.write(
                root,
                'pc/index.html',
                f'<html><head>\n    {EDGE_LEGACY}\n    {BUILD_SYNC}\n</head></html>\n',
            )
            h5 = self.write(
                root,
                'h5/index.html',
                f'<html><head>\n    {BUILD_SYNC}\n</head></html>\n',
            )
            self.run_script(root)
            for path in (legacy, h5):
                result = self.read(path)
                self.assertIn(EDGE_DEFER, result)
                self.assertIn(BUILD_DEFER, result)
                self.assertLess(result.index(EDGE_DEFER), result.index(BUILD_DEFER))
                self.assertNotIn(EDGE_LEGACY, result)

    def test_h5_deferred_pair_is_left_unchanged(self):
        with tempfile.TemporaryDirectory() as root:
            html = (
                '<html><head>\n'
                f'    {EDGE_DEFER}\n'
                f'    {BUILD_DEFER}\n'
                '</head></html>\n'
            )
            path = self.write(root, 'h5/index.html', html)
            self.run_script(root)
            self.assertEqual(self.read(path), html)


if __name__ == '__main__':
    unittest.main()
