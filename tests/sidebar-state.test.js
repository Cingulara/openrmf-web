const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../wwwroot/js/openrmfoss.js'), 'utf8');

function createPage(storage, width, initiallyCollapsed = false) {
	const handlers = {};
	const classes = new Set(initiallyCollapsed ? ['enlarged'] : []);
	const warnings = [];
	const button = { attributes: {} };
	const document = {};
	const window = { localStorage: storage };
	const main = {
		toggleClass(name, force) {
			const enabled = force === undefined ? !classes.has(name) : force;
			if (enabled) classes.add(name);
			else classes.delete(name);
			return this;
		},
		addClass(name) { classes.add(name); return this; },
		hasClass(name) { return classes.has(name); }
	};
	const $ = element => {
		if (element === document) return { on(event, selector, handler) {
			if (event === 'click' && selector === '#includeNavBarLink .open-left') handlers.sidebar = handler;
		} };
		if (element === window) return { width() { return width; } };
		if (element === '#main') return main;
		if (element === button) return { attr(name, value) { button.attributes[name] = value; } };
		throw new Error(`Unexpected selector: ${element}`);
	};
	const context = vm.createContext({ document, window, $, toastr: { options: {} }, console: { warn: (...args) => warnings.push(args) } });
	vm.runInContext(source, context);
	return { context, classes, button, warnings, click: () => handlers.sidebar.call(button) };
}

function createStorage() {
	const values = new Map();
	return {
		getItem: key => values.has(key) ? values.get(key) : null,
		setItem: (key, value) => values.set(key, value)
	};
}

test('sidebar choices persist across page loads in both directions', () => {
	const storage = createStorage();
	const first = createPage(storage, 1200);
	first.click();
	assert.equal(first.button.attributes['aria-expanded'], false);

	const next = createPage(storage, 1200);
	next.context.restoreSidebarPreference();
	assert.ok(next.classes.has('enlarged'));
	assert.ok(next.classes.has('forced'));
	next.click();
	assert.equal(next.button.attributes['aria-expanded'], true);

	const last = createPage(storage, 1200, true);
	last.context.restoreSidebarPreference();
	assert.ok(!last.classes.has('enlarged'));
	assert.ok(last.classes.has('forced'));
});

test('desktop and mobile choices are independent of responsive defaults', () => {
	const storage = createStorage();
	createPage(storage, 1200).click();

	const mobile = createPage(storage, 375, true);
	mobile.context.restoreSidebarPreference();
	assert.ok(mobile.classes.has('enlarged'));
	assert.ok(!mobile.classes.has('forced'));
	mobile.click();

	const nextMobile = createPage(storage, 375, true);
	nextMobile.context.restoreSidebarPreference();
	assert.ok(!nextMobile.classes.has('enlarged'));
	const nextDesktop = createPage(storage, 1200);
	nextDesktop.context.restoreSidebarPreference();
	assert.ok(nextDesktop.classes.has('enlarged'));
});

test('unavailable browser storage does not prevent sidebar use', () => {
	const storage = {
		getItem() { throw new Error('storage unavailable'); },
		setItem() { throw new Error('storage unavailable'); }
	};
	const page = createPage(storage, 1200);
	page.context.restoreSidebarPreference();
	page.click();
	assert.ok(page.classes.has('enlarged'));
	assert.equal(page.button.attributes['aria-expanded'], false);
	assert.equal(page.warnings.length, 2);
});
