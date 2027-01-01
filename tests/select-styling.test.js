const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('application single-select dropdowns use Tabler select styling', () => {
	const root = path.join(__dirname, '../wwwroot');
	for (const directory of ['', 'includes', 'reports']) {
		for (const name of fs.readdirSync(path.join(root, directory))) {
			if (!name.endsWith('.html')) continue;
			const file = path.join(directory, name);
			const html = fs.readFileSync(path.join(root, file), 'utf8');
			for (const [select] of html.matchAll(/<select\b[^>]*>/gi)) {
				if (/\bmultiple\b/i.test(select)) continue;
				const classes = select.match(/\bclass\s*=\s*["']([^"']*)["']/i)?.[1].split(/\s+/) || [];
				assert.ok(classes.includes('form-select'), `${file}: ${select}`);
				assert.ok(!classes.includes('form-control'), `${file}: ${select}`);
			}
		}
	}
});
