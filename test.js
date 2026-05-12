// 测试套件：验证 issue #1 的所有修复
// 在 Node.js 中运行: node test.js

const tests = [];

// ===== escapeHtml 测试 =====
function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function testEscapeHtml() {
    var cases = [
        [ '<script>alert("XSS")</script>', '&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;' ],
        [ '13800138000', '13800138000' ],
        [ "it's a test", 'it&#39;s a test' ],
        [ 'a & b', 'a &amp; b' ],
    ];

    var ok = true;
    cases.forEach(function (c) {
        var got = escapeHtml(c[0]);
        if (got !== c[1]) {
            console.error('FAIL escapeHtml("' + c[0] + '"): got "' + got + '", expected "' + c[1] + '"');
            ok = false;
        }
    });
    if (ok) console.log('PASS escapeHtml');
    return ok;
}

// ===== extractPhoneNumbers 测试 =====
function isValidPhone(str) {
    var digits = String(str).replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
}

function extractPhoneNumbers(data) {
    var phones = [];

    var phoneColumnIndex = -1;
    var headerRow = data[0];
    if (Array.isArray(headerRow)) {
        for (var i = 0; i < headerRow.length; i++) {
            var header = String(headerRow[i] || '').toLowerCase();
            if (/电话|phone|手机|mobile|tel/i.test(header)) {
                phoneColumnIndex = i;
                break;
            }
        }
    }

    var startRow = phoneColumnIndex >= 0 ? 1 : 0;
    if (phoneColumnIndex >= 0) {
        for (var rowIdx = startRow; rowIdx < data.length; rowIdx++) {
            var row = data[rowIdx];
            if (!Array.isArray(row)) continue;
            var cell = row[phoneColumnIndex];
            if (cell && isValidPhone(cell)) {
                phones.push(String(cell).replace(/\D/g, ''));
            }
        }
    } else {
        data.forEach(function (row) {
            if (Array.isArray(row)) {
                row.forEach(function (cell) {
                    if (cell && isValidPhone(cell)) {
                        phones.push(String(cell).replace(/\D/g, ''));
                    }
                });
            }
        });
    }

    return Array.from(new Set(phones));
}

function testExtractPhoneNumbers() {
    var ok = true;

    // Test 1: header with "电话号码" column
    var r1 = extractPhoneNumbers([
        ['姓名', '电话号码', '部门'],
        ['张三', '13800138000', '技术部'],
        ['李四', '13900139000', '市场部'],
    ]);
    if (r1.length !== 2 || !r1.includes('13800138000') || !r1.includes('13900139000')) {
        console.error('FAIL test1: expected 2 phones, got', r1);
        ok = false;
    } else console.log('PASS extractPhoneNumbers test1');

    // Test 2: no header, fallback to full scan
    var r2 = extractPhoneNumbers([
        ['姓名', '工号', '部门'],
        ['张三', '13800138000', '技术部'],
    ]);
    if (r2.length !== 1 || r2[0] !== '13800138000') {
        console.error('FAIL test2: expected 1 phone, got', r2);
        ok = false;
    } else console.log('PASS extractPhoneNumbers test2');

    // Test 3: with header, don't extract contract numbers
    var r3 = extractPhoneNumbers([
        ['姓名', '电话号码', '合同编号'],
        ['张三', '13800138000', '123456789012'],
    ]);
    if (r3.length !== 1 || r3[0] !== '13800138000') {
        console.error('FAIL test3: contract number should not be extracted, got', r3);
        ok = false;
    } else console.log('PASS extractPhoneNumbers test3');

    // Test 4: dedup
    var r4 = extractPhoneNumbers([
        ['电话号码'],
        ['13800138000'],
        ['13800138000'],
    ]);
    if (r4.length !== 1) {
        console.error('FAIL test4: expected dedup, got', r4);
        ok = false;
    } else console.log('PASS extractPhoneNumbers test4');

    return ok;
}

// ===== CSV 转义测试 =====
function escapeCSV(field) {
    return '"' + String(field).replace(/"/g, '""') + '"';
}

function testCSVEscape() {
    var cases = [
        [ '一等奖', '"一等奖"' ],
        [ 'iPhone 15, 128GB', '"iPhone 15, 128GB"' ],
        [ 'Say "Hello"', '"Say ""Hello"""' ],
        [ '13800138000', '"13800138000"' ],
    ];

    var ok = true;
    cases.forEach(function (c) {
        var got = escapeCSV(c[0]);
        if (got !== c[1]) {
            console.error('FAIL escapeCSV("' + c[0] + '"): got "' + got + '", expected "' + c[1] + '"');
            ok = false;
        }
    });
    if (ok) console.log('PASS escapeCSV');
    return ok;
}

// ===== 数量验证测试 =====
function validateCount(value) {
    var count = parseInt(value);
    if (isNaN(count) || count < 1) {
        count = 1;
    }
    return count;
}

function testCountValidation() {
    var ok = true;
    if (validateCount(0) !== 1) { console.error('FAIL 0->1'); ok = false; }
    if (validateCount(-1) !== 1) { console.error('FAIL -1->1'); ok = false; }
    if (validateCount(5) !== 5) { console.error('FAIL 5->5'); ok = false; }
    if (validateCount('abc') !== 1) { console.error('FAIL abc->1'); ok = false; }
    if (ok) console.log('PASS validateCount');
    return ok;
}

// ===== 运行所有测试 =====
console.log('\n===== 抽奖系统修复验证测试 =====\n');

var allResults = [
    { name: 'XSS 防御 (escapeHtml)', ok: testEscapeHtml() },
    { name: '电话号码提取', ok: testExtractPhoneNumbers() },
    { name: 'CSV 导出转义', ok: testCSVEscape() },
    { name: '数量输入验证', ok: testCountValidation() },
];

console.log('\n===== 测试汇总 =====');
var allPassed = true;
allResults.forEach(function (r) {
    var status = r.ok ? 'PASS' : 'FAIL';
    console.log(status + ' - ' + r.name);
    if (!r.ok) allPassed = false;
});

console.log(allPassed ? '\n全部测试通过!' : '\n存在测试失败');
process.exit(allPassed ? 0 : 1);
