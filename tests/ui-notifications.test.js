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
			return { message, title, options };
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
	assert.equal(first.options.timeOut, 0);
	assert.equal(first.options.extendedTimeOut, 0);
	assert.equal(first.options.progressBar, false);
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
