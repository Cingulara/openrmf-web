const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('chart save actions are icon buttons in their chart headers', () => {
	const pages = {
		'checklists.html': { chartSystemScore: 'btnDownloadChartSystemScore' },
		'single-checklist.html': {
			chartSeverity: 'btnDownloadChartSeverity',
			chartCategory: 'btnDownloadChartCategory',
			barChart: 'btnDownloadBarChart'
		},
		'single-template.html': { chartSeverity: null, chartCategory: null, barChart: null },
		'reports/checklistdashboard.html': { chartChecklistTypeBreakdown: null },
		'reports/systempackagescore.html': { chartReportSystemTotalsBreakdown: null }
	};

	for (const [file, charts] of Object.entries(pages)) {
		const html = fs.readFileSync(path.join(__dirname, '../wwwroot', file), 'utf8');
		const buttons = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)]
			.filter(match => /downloadChart\(/.test(match[1]));
		assert.equal(buttons.length, Object.keys(charts).length, file);
		const seen = new Set();

		for (const button of buttons) {
			const target = button[1].match(/downloadChart\('([^']+)'\)/)?.[1];
			assert.ok(Object.hasOwn(charts, target), `${file}: unexpected chart ${target}`);
			assert.ok(!seen.has(target), `${file}: duplicate chart ${target}`);
			seen.add(target);
			assert.match(button[1], /title="Download this chart to a \.jpg"/);
			assert.match(button[1], /aria-label="Download this chart to a \.jpg"/);
			assert.match(button[1], /\bbtn-icon\b/);
			assert.match(button[1], /\bbtn-outline-info\b/);
			assert.match(button[1], /\bchart-save-button\b/);
			assert.match(button[2], /class="fa fa-save fa-lg"/);
			assert.doesNotMatch(button[2], /Save Chart/);

			const headerStart = html.lastIndexOf('<div class="card-header flex-nowrap">', button.index);
			const headerEnd = html.indexOf('</div>', headerStart);
			const nextHeader = html.indexOf('<div class="card-header', headerEnd);
			const canvas = html.indexOf(`<canvas id="${target}"`, headerEnd);
			assert.ok(headerStart >= 0 && button.index < headerEnd, `${file}: ${target} is not in a card header`);
			assert.ok(canvas > headerEnd && (nextHeader < 0 || canvas < nextHeader), `${file}: ${target} is in the wrong card`);
			if (charts[target]) {
				assert.match(button[1], new RegExp(`id="${charts[target]}"`));
				assert.match(button[1], /style="display: none;"/);
			}
		}
	}
});
