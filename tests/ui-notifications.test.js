const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function createUI() {
	const handlers = {};
	const cleared = [];
	const errors = [];
	const document = {};
	const toastr = {
		options: {},
		info(message, title, options) {
			return { message, title, options: { ...this.options, ...options } };
		},
		clear(notification) {
			cleared.push(notification);
		},
		error(message) {
			errors.push(message);
		}
	};
	const $ = () => ({
		on(event, selector, handler) {
			handlers[event] = handler || selector;
			return this;
		}
	});
	const context = vm.createContext({ document, toastr, $, console });
	const source = fs.readFileSync(path.join(__dirname, '../wwwroot/js/openrmfoss.js'), 'utf8');
	vm.runInContext(source, context);
	return { context, handlers, cleared, errors };
}

test('progress notifications are replaced and dismissed', () => {
	const { context, cleared } = createUI();
	context.showLoading('First operation');
	const first = context.loadingNotification;
	assert.equal(first.options.timeOut, 5000);
	assert.equal(first.options.extendedTimeOut, 1000);
	assert.equal(first.options.progressBar, true);
	assert.equal(first.options.toastClass, undefined);
	assert.equal(first.options.closeButton, true);

	context.showLoading('Second operation');
	const second = context.loadingNotification;
	assert.deepEqual(cleared, [first]);
	context.hideLoading();
	assert.deepEqual(cleared, [first, second]);
	assert.equal(context.loadingNotification, null);
});

test('timed notifications show a countdown with the requested durations', () => {
	const { context } = createUI();
	assert.equal(context.toastr.options.progressBar, true);
	assert.equal(context.toastr.options.timeOut, 5000);
	assert.equal(context.toastr.options.extendedTimeOut, 1000);
	assert.equal(context.toastr.options.escapeHtml, true);
	assert.equal(context.toastr.options.closeButton, true);
});

test('table failures dismiss progress and report errors, but aborted requests do not', () => {
	const { context, handlers, cleared, errors } = createUI();
	context.showLoading('Loading table');
	handlers['xhr.dt'](null, null, null, { status: 0, statusText: 'abort' });
	assert.equal(cleared.length, 0);
	assert.equal(errors.length, 0);

	handlers['xhr.dt'](null, null, null, { status: 500, statusText: 'error' });
	assert.equal(cleared.length, 1);
	assert.equal(errors.length, 1);
});

test('download notices remain until their requests finish', async t => {
	for (const name of [
		'downloadNessusXML',
		'exportNessusXML',
		'exportTestPlan',
		'exportPOAM',
		'downloadAllSystemChecklists',
		'exportChecklistListingXLSX',
		'getComplianceBySystemExport'
	]) {
		await t.test(name, async () => {
			const { context, cleared, errors } = createUI();
			const listeners = {};
			const request = {
				open() {},
				setRequestHeader() {},
				addEventListener(event, handler) { listeners[event] = handler; },
				send() {}
			};
			context.XMLHttpRequest = function () { return request; };
			context.keycloak = { token: 'test-token' };
			context.readAPI = '/read/';
			context.complianceAPI = '/compliance/';
			context.getParameterByName = () => 'system-id';
			context.$ = () => ({
				0: { checked: true },
				val() { return 'system-id'; },
				is() { return true; }
			});

			await context[name]('system-id', false);
			assert.ok(context.loadingNotification);
			assert.equal(cleared.length, 0);
			assert.equal(typeof listeners.loadend, 'function');
			listeners.error();
			assert.equal(errors.length, 1);
			listeners.loadend();
			assert.equal(context.loadingNotification, null);
			assert.equal(cleared.length, 1);
		});
	}
});

test('download HTTP failures are reported', async () => {
	const { context, errors } = createUI();
	let request;
	context.XMLHttpRequest = function () {
		request = {
			open() {},
			setRequestHeader() {},
			addEventListener() {},
			send() {}
		};
		return request;
	};
	context.keycloak = { token: 'test-token' };
	context.readAPI = '/read/';
	context.getParameterByName = () => 'system-id';
	context.$ = () => ({
		val() { return 'system-id'; },
		is() { return true; }
	});

	for (const name of ['downloadNessusXML', 'downloadAllSystemChecklists', 'exportChecklistListingXLSX']) {
		await context[name]('system-id');
		request.onload.call({ status: 500 });
	}
	assert.equal(errors.length, 3);
});

test('an earlier download cannot dismiss a newer loading notice', async () => {
	const { context, cleared } = createUI();
	const listeners = {};
	context.XMLHttpRequest = function () {
		return {
			open() {},
			setRequestHeader() {},
			addEventListener(event, handler) { listeners[event] = handler; },
			send() {}
		};
	};
	context.keycloak = { token: 'test-token' };
	context.readAPI = '/read/';

	await context.downloadNessusXML('system-id');
	context.showLoading('A newer operation');
	const newer = context.loadingNotification;
	listeners.loadend();
	assert.equal(context.loadingNotification, newer);
	assert.equal(cleared.length, 1);
});
