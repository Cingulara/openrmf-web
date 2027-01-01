const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function createUploadPage() {
	const ids = ['btnUploadChecklists', 'btnUploadTemplate', 'checklistUploadProgress',
		'templateUploadProgress', 'checklistUploadStatus', 'templateUploadStatus'];
	const elements = Object.fromEntries(ids.map(id => [id, {
		textContent: '', disabled: false, hidden: true, value: 0,
		removeAttribute(name) { if (name === 'value') this.value = undefined; }
	}]));
	const document = { getElementById: id => elements[id] };
	const notices = { success: [], error: [] };
	const requests = [];
	const uploadListeners = {};
	const fields = {
		'#checklistSystemText': { value: '', visible: false },
		'#checklistSystem': { value: 'system-123' },
		'#templateTitle': { value: 'Template' },
		'#templateDescription': { value: 'Description' },
		'#templateType': { value: 'type' }
	};
	const form = { reportValidity: () => true, reset() { this.resetCalled = true; } };
	const $ = selector => {
		if (selector === document) return { on() { return this; } };
		if (selector === '#frmTemplateUpload') return [form];
		const field = fields[selector];
		if (!field) throw new Error(`Unexpected selector: ${selector}`);
		return { val: () => field.value, is: () => field.visible };
	};
	$.ajaxSettings = { xhr: () => ({
		upload: { addEventListener(name, callback) { uploadListeners[name] = callback; } }
	}) };
	$.ajax = options => { requests.push(options); };

	const zones = [];
	class Dropzone {
		constructor(selector, options) {
			this.selector = selector;
			this.options = options;
			this.files = [];
			this.element = {};
			this.previewsContainer = {};
			this.events = {};
			zones.push(this);
		}
		on(name, callback) { this.events[name] = callback; }
		getAcceptedFiles() { return this.files.slice(); }
		removeFile(file) { this.files = this.files.filter(candidate => candidate !== file); }
	}
	class FormData {
		constructor() { this.entries = []; }
		append(name, value) { this.entries.push([name, value]); }
	}
	const context = vm.createContext({
		document, $, Dropzone, FormData, console,
		toastr: {
			options: {},
			success: message => notices.success.push(message),
			error: message => notices.error.push(message)
		},
		uploadAPI: '/upload/', templateAPI: '/template/', keycloak: { token: 'test-token' }
	});
	const source = fs.readFileSync(path.join(__dirname, '../wwwroot/js/openrmfoss.js'), 'utf8');
	vm.runInContext(source, context);
	context.initializeUploadDropzones();
	return { context, elements, fields, form, zones, notices, requests, uploadListeners };
}

test('checklist batches retain multipart fields, authorization, progress, and queue on success', () => {
	const page = createUploadPage();
	const zone = page.zones[0];
	const files = [{ name: 'one.ckl', size: 12 }, { name: 'two.xml', size: 20 }];
	zone.files = files.slice();
	page.context.uploadChecklist();
	const request = page.requests[0];
	assert.equal(request.url, '/upload/');
	assert.equal(request.type, 'POST');
	assert.equal(request.processData, false);
	assert.equal(request.contentType, false);
	assert.deepEqual(request.data.entries, [
		['checklistFiles', files[0]], ['checklistFiles', files[1]], ['systemGroupId', 'system-123']
	]);
	const headers = {};
	request.beforeSend({ setRequestHeader: (name, value) => { headers[name] = value; } });
	assert.equal(headers.Authorization, 'Bearer test-token');
	assert.equal(page.elements.btnUploadChecklists.disabled, true);
	assert.equal(zone.element.inert, true);
	request.xhr();
	page.uploadListeners.progress({ lengthComputable: true, loaded: 3, total: 4 });
	assert.equal(page.elements.checklistUploadProgress.value, 75);
	page.uploadListeners.load();
	assert.match(page.elements.checklistUploadStatus.textContent, /Waiting for the server/);
	request.success({ successful: 2, failed: 0, failedUploads: [] });
	request.complete();
	assert.equal(zone.files.length, 0);
	assert.equal(page.elements.btnUploadChecklists.disabled, false);
	assert.equal(zone.element.inert, false);
	assert.match(page.elements.checklistUploadStatus.textContent, /2 checklists processed successfully/);
	zone.events.addedfile();
	assert.equal(page.elements.checklistUploadProgress.hidden, true);
	assert.equal(page.elements.checklistUploadStatus.textContent, '');
});

test('partial and failed checklist requests retain files and report the server result', () => {
	const page = createUploadPage();
	page.zones[0].files = [{ name: 'ok.ckl', size: 1 }, { name: 'bad.ckl', size: 1 }];
	page.context.uploadChecklist();
	page.requests[0].success({ successful: 1, failed: 1, failedUploads: ['bad.ckl'] });
	page.requests[0].complete();
	assert.equal(page.zones[0].files.length, 2);
	assert.match(page.elements.checklistUploadStatus.textContent, /bad\.ckl/);
	assert.match(page.elements.checklistUploadStatus.textContent, /before retrying/);
	assert.equal(page.notices.error.length, 1);

	page.context.uploadChecklist();
	page.requests[1].error();
	page.requests[1].complete();
	assert.equal(page.zones[0].files.length, 2);
	assert.match(page.elements.checklistUploadStatus.textContent, /could not be confirmed/);
});

test('template uploads are independent and clear only after success', () => {
	const page = createUploadPage();
	const file = { name: 'template.ckl', size: 1 };
	page.zones[1].files = [file];
	page.zones[0].files = [{ name: 'checklist.ckl', size: 1 }];
	page.context.uploadTemplate();
	const request = page.requests[0];
	assert.equal(request.url, '/template/');
	assert.deepEqual(request.data.entries, [
		['type', 'type'], ['title', 'Template'], ['description', 'Description'], ['checklistFile', file]
	]);
	request.error();
	request.complete();
	assert.equal(page.zones[1].files.length, 1);
	assert.equal(page.form.resetCalled, undefined);
	page.context.uploadTemplate();
	page.requests[1].success({ title: 'Template' });
	page.requests[1].complete();
	assert.equal(page.elements.templateUploadProgress.value, 100);
	assert.equal(page.zones[1].files.length, 0);
	assert.equal(page.zones[0].files.length, 1);
	assert.equal(page.form.resetCalled, true);
});

test('both upload forms can track concurrent requests independently', () => {
	const page = createUploadPage();
	page.zones[0].files = [{ name: 'one.ckl', size: 1 }];
	page.zones[1].files = [{ name: 'template.ckl', size: 1 }];
	page.context.uploadChecklist();
	page.context.uploadTemplate();
	assert.equal(page.elements.btnUploadChecklists.disabled, true);
	assert.equal(page.elements.btnUploadTemplate.disabled, true);
	page.requests[0].success({ successful: 1, failed: 0 });
	page.requests[0].complete();
	assert.equal(page.elements.btnUploadChecklists.disabled, false);
	assert.equal(page.elements.btnUploadTemplate.disabled, true);
	assert.equal(page.zones[1].files.length, 1);
	page.requests[1].error();
	page.requests[1].complete();
	assert.equal(page.elements.btnUploadTemplate.disabled, false);
	assert.equal(page.zones[1].files.length, 1);
});

test('uploads require selected files and enforce the combined size limit', () => {
	const page = createUploadPage();
	page.context.uploadChecklist();
	page.context.uploadTemplate();
	assert.equal(page.requests.length, 0);
	assert.equal(page.notices.error.length, 2);

	const zone = page.zones[0];
	zone.files = [{ name: 'first.ckl', size: 20 * 1024 * 1024 }];
	let result;
	zone.options.accept.call(zone, { name: 'second.xml', size: 11 * 1024 * 1024 }, message => { result = message; });
	assert.match(result, /30 MiB/);
	zone.options.accept.call(zone, { name: 'second.xml', size: 10 * 1024 * 1024 }, message => { result = message; });
	assert.equal(result, undefined);
});

test('checklist uploads validate and send a new system name', () => {
	const page = createUploadPage();
	page.zones[0].files = [{ name: 'one.ckl', size: 1 }];
	page.fields['#checklistSystemText'].visible = true;
	page.context.uploadChecklist();
	assert.equal(page.requests.length, 0);
	assert.match(page.elements.checklistUploadStatus.textContent, /System Name/);
	page.fields['#checklistSystemText'].value = ' New System ';
	page.context.uploadChecklist();
	assert.deepEqual(page.requests[0].data.entries.map(entry => entry[0]), ['checklistFiles', 'system']);
	assert.equal(page.requests[0].data.entries[1][1], 'New System');
});

test('template validation prevents upload of an incomplete form', () => {
	const page = createUploadPage();
	page.zones[1].files = [{ name: 'template.ckl', size: 1 }];
	page.form.reportValidity = () => false;
	page.context.uploadTemplate();
	assert.equal(page.requests.length, 0);
	assert.equal(page.zones[1].files.length, 1);
});

test('unexpected checklist results retain the queue without reporting success', () => {
	for (const result of [{}, { successful: 0, failed: 0 }]) {
		const page = createUploadPage();
		page.zones[0].files = [{ name: 'one.ckl', size: 1 }];
		page.context.uploadChecklist();
		page.requests[0].success(result);
		page.requests[0].complete();
		assert.equal(page.zones[0].files.length, 1);
		assert.equal(page.notices.success.length, 0);
		assert.match(page.elements.checklistUploadStatus.textContent, /unexpected upload result/);
	}
});
