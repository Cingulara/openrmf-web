const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function createUI() {
	const successes = [];
	const errors = [];
	const downloads = [];
	const blobs = [];
	const requests = [];
	const document = {
		createElement() {
			return {
				style: {},
				click() { downloads.push(this.download); }
			};
		},
		body: { appendChild() {}, removeChild() {} }
	};
	const $ = () => ({
		0: { checked: true },
		on() { return this; },
		val() { return 'Test System'; },
		text() { return 'Test Title'; },
		is() { return true; },
		prop() { return true; }
	});
	$.trim = value => value.trim();
	const toastr = {
		options: {},
		info() { return {}; },
		clear() {},
		success(message) { successes.push(message); },
		error(message) { errors.push(message); }
	};
	function XMLHttpRequest() {
		this.listeners = {};
		this.headers = {};
		this.open = (method, url) => { this.method = method; this.url = url; };
		this.setRequestHeader = (name, value) => { this.headers[name] = value; };
		this.addEventListener = (name, handler) => { this.listeners[name] = handler; };
		this.getResponseHeader = () => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
		this.send = () => {};
		requests.push(this);
	}
	const context = vm.createContext({
		document, $, toastr, XMLHttpRequest, Blob,
		window: {
			navigator: {},
			URL: { createObjectURL(blob) { blobs.push(blob); return 'blob:test'; } },
			setTimeout() {}
		},
		console: { error() {} },
		keycloak: { token: 'test-token' },
		readAPI: '/read/',
		templateAPI: '/template/',
		complianceAPI: '/compliance/',
		sessionStorage: { getItem() { return 'system-id'; } }
	});
	context.window.document = document;
	const source = fs.readFileSync(path.join(__dirname, '../wwwroot/js/openrmfoss.js'), 'utf8');
	vm.runInContext(source, context);
	context.getParameterByName = name => name === 'id' ? 'system-id' : null;
	return { context, successes, errors, downloads, blobs, requests };
}

test('checklist and template downloads preserve format, content and authorization', async t => {
	for (const [template, format, expectedFormat, contentType] of [
		[true, undefined, 'ckl', 'application/xml;charset=utf-8'],
		[false, 'ckl', 'ckl', 'application/xml;charset=utf-8'],
		[false, 'cklb', 'cklb', 'application/json;charset=utf-8']
	]) {
		await t.test(`${template ? 'template' : 'checklist'} ${expectedFormat}`, async () => {
			const { context, successes, errors, downloads, blobs } = createUI();
			let request;
			context.fetch = async (url, options) => {
				request = { url, authorization: options.headers.Authorization };
				return { ok: true, text: async () => 'test \u20ac content' };
			};
			await context.downloadChecklistFile('artifact-id', template, format);
			assert.equal(request.url, `${template ? '/template/' : '/read/'}download/artifact-id/?format=${expectedFormat}`);
			assert.equal(request.authorization, 'Bearer test-token');
			assert.deepEqual(downloads, [`test_title.${expectedFormat}`]);
			assert.equal(blobs[0].type, contentType);
			assert.equal(await blobs[0].text(), 'test \u20ac content');
			assert.equal(successes.length, 1);
			assert.equal(errors.length, 0);
		});
	}
});

test('checklist download failures report errors without starting a download', async t => {
	for (const [name, fetch] of [
		['HTTP failure', async () => ({ ok: false })],
		['network failure', async () => { throw new Error('network'); }],
		['response body failure', async () => ({ ok: true, text: async () => { throw new Error('body'); } })]
	]) {
		await t.test(name, async () => {
			const { context, successes, errors, downloads } = createUI();
			context.fetch = fetch;
			await context.downloadChecklistFile('artifact-id', false, 'ckl');
			assert.equal(errors.length, 1);
			assert.equal(successes.length, 0);
			assert.equal(downloads.length, 0);
		});
	}
});

test('XLSX exports report success and HTTP failures', async t => {
	for (const [name, args, suffix] of [
		['exportNessusXML', ['system-id', true], '-NessusScanSummary.xlsx'],
		['exportNessusXML', ['system-id', false], '-NessusScanSummaryByHost.xlsx'],
		['exportTestPlan', ['system-id'], '.xlsx'],
		['exportPOAM', ['system-id'], '.xlsx'],
		['exportChecklistListingXLSX', [], '-listing.xlsx'],
		['exportChecklistXLSX', ['artifact-id'], '.xlsx'],
		['getComplianceBySystemExport', [], '.xlsx']
	]) {
		await t.test(`${name} ${args.join(' ')}`, async () => {
			const { context, successes, errors, downloads, blobs, requests } = createUI();
			await context[name](...args);
			const request = requests[0];
			assert.equal(request.headers.Authorization, 'Bearer test-token');
			assert.equal(request.responseType, 'blob');
			request.status = 200;
			request.response = new Blob(['spreadsheet']);
			request.onload();
			assert.equal(successes.length, 1);
			assert.ok(downloads[0].endsWith(suffix));
			assert.equal(await blobs[0].text(), 'spreadsheet');
			request.status = 500;
			request.onload();
			assert.equal(errors.length, 1);
			assert.equal(successes.length, 1);
		});
	}
});

test('single-checklist export reports network and timeout failures', async () => {
	const { context, errors, successes, requests } = createUI();
	await context.exportChecklistXLSX('artifact-id');
	requests[0].listeners.error();
	requests[0].listeners.timeout();
	assert.equal(errors.length, 2);
	assert.equal(successes.length, 0);
});

test('browser download initiation failures are reported', () => {
	const { context, errors, successes } = createUI();
	context.window.URL.createObjectURL = () => { throw new Error('blocked'); };
	context.startFileDownload('content', 'test.ckl', 'application/xml');
	assert.equal(errors.length, 1);
	assert.equal(successes.length, 0);
});

test('a failed download click removes its link and reports the failure', () => {
	const { context, errors, successes } = createUI();
	let removed = false;
	context.document.createElement = () => ({
		style: {},
		click() { throw new Error('blocked'); }
	});
	context.document.body.removeChild = () => { removed = true; };
	context.startFileDownload('content', 'test.ckl', 'application/xml');
	assert.equal(removed, true);
	assert.equal(errors.length, 1);
	assert.equal(successes.length, 0);
});

test('download object URLs are released', () => {
	const { context } = createUI();
	let cleanup;
	let revoked;
	context.window.setTimeout = callback => { cleanup = callback; };
	context.window.URL.revokeObjectURL = url => { revoked = url; };
	context.startFileDownload('content', 'test.ckl', 'application/xml');
	cleanup();
	assert.equal(revoked, 'blob:test');
});

test('legacy browser download uses the requested filename', () => {
	const { context, successes, errors } = createUI();
	let filename;
	context.window.navigator.msSaveOrOpenBlob = true;
	context.window.navigator.msSaveBlob = (blob, name) => { filename = name; return true; };
	context.startFileDownload('content', 'test.xlsx', 'application/octet-stream');
	assert.equal(filename, 'test.xlsx');
	assert.equal(successes.length, 1);
	assert.equal(errors.length, 0);
});

test('legacy browser download refusal is reported', () => {
	const { context, successes, errors } = createUI();
	context.window.navigator.msSaveOrOpenBlob = true;
	context.window.navigator.msSaveBlob = () => false;
	context.startFileDownload('content', 'test.xlsx', 'application/octet-stream');
	assert.equal(successes.length, 0);
	assert.equal(errors.length, 1);
});
