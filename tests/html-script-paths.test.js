const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('application HTML uses root-relative paths for application JavaScript', () => {
	const root = path.join(__dirname, '../wwwroot');
	for (const directory of ['', 'includes', 'reports']) {
		for (const name of fs.readdirSync(path.join(root, directory))) {
			if (!name.endsWith('.html')) continue;
			const file = path.join(directory, name);
			const html = fs.readFileSync(path.join(root, file), 'utf8');
			for (const match of html.matchAll(/\bsrc\s*=\s*(["'])(.*?)\1/gi)) {
				const source = match[2];
				assert.doesNotMatch(source, /^(?:\.\.?\/)*js\//, `${file}: ${source}`);
				if (source.startsWith('/js/')) {
					assert.ok(fs.existsSync(path.join(root, source.split(/[?#]/)[0])), `${file}: ${source}`);
				}
			}
		}
	}
});
