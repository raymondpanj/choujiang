// 抽奖系统主逻辑
class LotterySystem {
    constructor() {
        this.phoneNumbers = []; // 所有电话号码
        this.remainingPhones = []; // 剩余可抽号码
        this.levels = []; // 中奖级别设置
        this.winners = []; // 中奖名单
        this.currentLevelIndex = 0; // 当前抽奖级别索引
        this.isDrawing = false; // 是否正在抽奖
        this.animationId = null; // 动画ID
        this.defaultLevels = [
            { name: '一等奖', count: 1, prize: 'iPhone 15', color: '#FF6B6B' },
            { name: '二等奖', count: 3, prize: 'iPad Air', color: '#4ECDC4' },
            { name: '三等奖', count: 5, prize: '智能手表', color: '#FFD166' }
        ];

        this.init();
    }

    // 初始化
    init() {
        this.bindEvents();
        this.loadDefaultLevels();
        this.updateUI();
    }

    // 绑定事件
    bindEvents() {
        // 文件选择
        document.getElementById('selectFileBtn').addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });

        document.getElementById('fileInput').addEventListener('change', (e) => {
            this.handleFileSelect(e);
        });

        // 拖放功能
        const dropArea = document.getElementById('dropArea');
        dropArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropArea.style.borderColor = '#4776E6';
            dropArea.style.backgroundColor = '#f0ebff';
        });

        dropArea.addEventListener('dragleave', (e) => {
            e.preventDefault();
            dropArea.style.borderColor = '#8E54E9';
            dropArea.style.backgroundColor = '#f9f7ff';
        });

        dropArea.addEventListener('drop', (e) => {
            e.preventDefault();
            dropArea.style.borderColor = '#8E54E9';
            dropArea.style.backgroundColor = '#f9f7ff';

            if (e.dataTransfer.files.length) {
                this.handleFileSelect({ target: { files: e.dataTransfer.files } });
            }
        });

        // 级别管理
        document.getElementById('addLevelBtn').addEventListener('click', () => {
            this.addLevel();
        });

        document.getElementById('resetLevelsBtn').addEventListener('click', () => {
            this.resetLevels();
        });

        // 抽奖控制
        document.getElementById('startLotteryBtn').addEventListener('click', () => {
            this.startLottery();
        });

        document.getElementById('stopLotteryBtn').addEventListener('click', () => {
            this.stopLottery();
        });

        document.getElementById('resetLotteryBtn').addEventListener('click', () => {
            this.resetLottery();
        });

        // 中奖名单管理
        document.getElementById('exportBtn').addEventListener('click', () => {
            this.exportWinners();
        });

        document.getElementById('clearWinnersBtn').addEventListener('click', () => {
            this.clearWinners();
        });
    }

    // 处理文件选择
    async handleFileSelect(event) {
        const file = event.target.files[0];
        if (!file) return;

        // 显示文件信息
        document.getElementById('fileInfo').innerHTML = `
            <p><i class="fas fa-file-excel"></i> 已选择文件: ${this.escapeHtml(file.name)}</p>
            <p>文件大小: ${(file.size / 1024).toFixed(2)} KB</p>
        `;

        try {
            // 读取Excel文件
            const data = await this.readExcelFile(file);
            this.phoneNumbers = this.extractPhoneNumbers(data);
            this.remainingPhones = [...this.phoneNumbers];

            // 更新UI
            this.updatePhoneCount();
            this.updateRemainingPhones();
            this.updateStartButtonState();

            this.showNotification(`成功导入 ${this.phoneNumbers.length} 个电话号码`, 'success');
        } catch (error) {
            this.showNotification(`导入失败: ${error.message}`, 'error');
            console.error('Excel读取错误:', error);
        }
    }

    // 读取Excel文件
    readExcelFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });

                    // 获取第一个工作表
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];

                    // 转换为JSON
                    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                    resolve(jsonData);
                } catch (error) {
                    reject(error);
                }
            };

            reader.onerror = () => {
                reject(new Error('文件读取失败'));
            };

            reader.readAsArrayBuffer(file);
        });
    }

    // 提取电话号码
    extractPhoneNumbers(data) {
        const phones = [];

        // 判断是否为有效电话号码
        const isValidPhone = (str) => {
            const digits = String(str).replace(/\D/g, '');
            return digits.length >= 7 && digits.length <= 15;
        };

        // 尝试从表头识别电话号码列
        let phoneColumnIndex = -1;
        const headerRow = data[0];
        if (Array.isArray(headerRow)) {
            for (let i = 0; i < headerRow.length; i++) {
                const header = String(headerRow[i] || '').toLowerCase();
                if (/电话|phone|手机|mobile|tel/i.test(header)) {
                    phoneColumnIndex = i;
                    break;
                }
            }
        }

        // 如果有表头列，只从该列提取
        const startRow = phoneColumnIndex >= 0 ? 1 : 0;
        if (phoneColumnIndex >= 0) {
            for (let rowIdx = startRow; rowIdx < data.length; rowIdx++) {
                const row = data[rowIdx];
                if (!Array.isArray(row)) continue;
                const cell = row[phoneColumnIndex];
                if (cell && isValidPhone(cell)) {
                    phones.push(String(cell).replace(/\D/g, ''));
                }
            }
        } else {
            // 回退：遍历所有单元格
            data.forEach(row => {
                if (Array.isArray(row)) {
                    row.forEach(cell => {
                        if (cell && isValidPhone(cell)) {
                            phones.push(String(cell).replace(/\D/g, ''));
                        }
                    });
                }
            });
        }

        // 去重
        return [...new Set(phones)];
    }

    // 加载默认级别
    loadDefaultLevels() {
        this.levels = JSON.parse(JSON.stringify(this.defaultLevels));
        this.renderLevels();
    }

    // 添加级别
    addLevel() {
        const newLevel = {
            name: `奖项${this.levels.length + 1}`,
            count: 1,
            prize: '奖品',
            color: this.getRandomColor()
        };

        this.levels.push(newLevel);
        this.renderLevels();
    }

    // 重置级别
    resetLevels() {
        if (confirm('确定要重置所有奖项级别吗？')) {
            this.loadDefaultLevels();
        }
    }

    // 渲染级别设置
    renderLevels() {
        const container = document.getElementById('levelsContainer');
        container.innerHTML = '';

        this.levels.forEach((level, index) => {
            const levelElement = document.createElement('div');
            levelElement.className = 'level-item';
            levelElement.innerHTML = `
                <div class="level-header">
                    <span class="level-name">${this.escapeHtml(level.name)}</span>
                    <button class="btn-delete-level" data-index="${index}">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="level-controls">
                    <div class="control-group">
                        <label>中奖数量:</label>
                        <input type="number" class="level-count" min="1"
                               value="${level.count}" data-index="${index}">
                    </div>
                    <div class="control-group">
                        <label>奖品名称:</label>
                        <input type="text" class="prize-name"
                               value="${this.escapeHtml(level.prize)}" data-index="${index}">
                    </div>
                    <div class="color-picker">
                        <label>显示颜色:</label>
                        <input type="color" class="level-color"
                               value="${level.color}" data-index="${index}">
                    </div>
                </div>
            `;

            container.appendChild(levelElement);
        });

        // 绑定删除事件
        document.querySelectorAll('.btn-delete-level').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.closest('.btn-delete-level').dataset.index);
                this.deleteLevel(index);
            });
        });

        // 绑定输入变化事件
        document.querySelectorAll('.level-count').forEach(input => {
            input.addEventListener('change', (e) => {
                const index = parseInt(e.target.dataset.index);
                let count = parseInt(e.target.value);
                if (isNaN(count) || count < 1) {
                    count = 1;
                    e.target.value = 1;
                    this.showNotification('每级中奖数量至少为1', 'warning');
                }
                this.levels[index].count = count;
            });
        });

        document.querySelectorAll('.prize-name').forEach(input => {
            input.addEventListener('input', (e) => {
                const index = parseInt(e.target.dataset.index);
                this.levels[index].prize = e.target.value;
            });
        });

        document.querySelectorAll('.level-color').forEach(input => {
            input.addEventListener('input', (e) => {
                const index = parseInt(e.target.dataset.index);
                this.levels[index].color = e.target.value;
            });
        });
    }

    // 删除级别
    deleteLevel(index) {
        if (this.levels.length <= 1) {
            this.showNotification('至少需要保留一个奖项级别', 'warning');
            return;
        }

        if (confirm(`确定要删除"${this.levels[index].name}"吗？`)) {
            this.levels.splice(index, 1);
            this.renderLevels();
        }
    }

    // 开始抽奖
    startLottery() {
        if (this.remainingPhones.length === 0) {
            this.showNotification('没有可抽奖的电话号码', 'warning');
            return;
        }

        if (this.levels.length === 0) {
            this.showNotification('请先设置奖项级别', 'warning');
            return;
        }

        // 检查中奖总数是否超过可用号码数
        const totalNeeded = this.levels.reduce((sum, l) => sum + l.count, 0);
        if (totalNeeded > this.remainingPhones.length) {
            this.showNotification(
                `奖项总数(${totalNeeded})超过可用号码数(${this.remainingPhones.length})，请调整奖项设置`,
                'warning'
            );
            return;
        }

        // 检查当前级别是否还有剩余奖项
        const currentLevel = this.levels[this.currentLevelIndex];
        const drawnCount = this.winners.filter(w => w.level === currentLevel.name).length;

        if (drawnCount >= currentLevel.count) {
            // 当前级别已抽完，尝试切换到下一级别
            if (!this.switchToNextLevel()) {
                this.showNotification('所有奖项都已抽完', 'info');
                return;
            }
        }

        this.isDrawing = true;
        document.getElementById('startLotteryBtn').disabled = true;
        document.getElementById('stopLotteryBtn').disabled = false;

        this.startAnimation();
    }

    // 停止抽奖
    stopLottery() {
        this.isDrawing = false;
        document.getElementById('startLotteryBtn').disabled = false;
        document.getElementById('stopLotteryBtn').disabled = true;

        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        // 抽取中奖号码
        this.drawWinner();
    }

    // 重置抽奖
    resetLottery() {
        if (confirm('确定要重置抽奖吗？这将清空中奖名单并重置所有号码')) {
            this.remainingPhones = [...this.phoneNumbers];
            this.winners = [];
            this.currentLevelIndex = 0;

            // 清空中奖显示区
            document.getElementById('displayArea').innerHTML = `
                <div class="initial-message">
                    <i class="fas fa-star"></i>
                    <p>中奖号码将在这里显示</p>
                </div>
            `;

            // 清空表格和禁用导出
            this.renderWinnersTable();
            document.getElementById('exportBtn').disabled = true;

            this.updateUI();
            this.showNotification('抽奖已重置', 'info');
        }
    }

    // 开始动画
    startAnimation() {
        const displayArea = document.getElementById('displayArea');
        let lastTime = 0;
        const interval = 50; // 50毫秒切换一次

        const animate = (currentTime) => {
            if (!this.isDrawing) return;

            if (currentTime - lastTime >= interval) {
                // 随机显示一个号码
                if (this.remainingPhones.length > 0) {
                    const randomIndex = Math.floor(Math.random() * this.remainingPhones.length);
                    const randomPhone = this.remainingPhones[randomIndex];

                    displayArea.innerHTML = `
                        <div class="winner-number" style="color: ${this.escapeHtml(this.levels[this.currentLevelIndex].color)}">
                            ${this.escapeHtml(randomPhone)}
                        </div>
                        <div style="margin-top: 10px; font-size: 1.2rem;">
                            正在抽取: ${this.escapeHtml(this.levels[this.currentLevelIndex].name)}
                        </div>
                    `;
                }

                lastTime = currentTime;
            }

            this.animationId = requestAnimationFrame(animate);
        };

        this.animationId = requestAnimationFrame(animate);
    }

    // 抽取中奖者
    drawWinner() {
        if (this.remainingPhones.length === 0) {
            this.showNotification('没有可抽奖的电话号码', 'warning');
            return;
        }

        const currentLevel = this.levels[this.currentLevelIndex];

        // 随机选择一个号码
        const winnerIndex = Math.floor(Math.random() * this.remainingPhones.length);
        const winnerPhone = this.remainingPhones[winnerIndex];

        // 移除已中奖号码
        this.remainingPhones.splice(winnerIndex, 1);

        // 添加到中奖名单
        const winner = {
            phone: winnerPhone,
            level: currentLevel.name,
            prize: currentLevel.prize,
            time: new Date().toLocaleString('zh-CN'),
            color: currentLevel.color
        };

        this.winners.push(winner);

        // 更新UI
        this.updateUI();
        this.updateRemainingPhones();
        this.updateDrawnPrizes();
        this.renderWinnerDisplay(winner);
        this.renderWinnersTable();

        // 检查是否切换下一级别
        const drawnCount = this.winners.filter(w => w.level === currentLevel.name).length;
        if (drawnCount >= currentLevel.count) {
            this.switchToNextLevel();
        }

        // 更新导出按钮状态
        document.getElementById('exportBtn').disabled = this.winners.length === 0;

        this.showNotification(`恭喜 ${winnerPhone} 获得 ${currentLevel.name}!`, 'success');
    }

    // 切换到下一级别
    switchToNextLevel() {
        if (this.currentLevelIndex < this.levels.length - 1) {
            this.currentLevelIndex++;
            document.getElementById('currentLevel').textContent = this.levels[this.currentLevelIndex].name;
            this.showNotification(`已切换到 ${this.levels[this.currentLevelIndex].name}`, 'info');
            return true;
        }
        return false;
    }

    // 渲染中奖显示
    renderWinnerDisplay(winner) {
        const displayArea = document.getElementById('displayArea');
        displayArea.innerHTML = `
            <div style="text-align: center;">
                <div class="winner-number" style="color: ${this.escapeHtml(winner.color)}; font-size: 3.5rem;">
                    ${this.escapeHtml(winner.phone)}
                </div>
                <div style="margin-top: 20px; font-size: 1.5rem;">
                    <div>${this.escapeHtml(winner.level)}</div>
                    <div style="font-size: 1.2rem; margin-top: 10px;">奖品: ${this.escapeHtml(winner.prize)}</div>
                    <div style="font-size: 1rem; margin-top: 10px; opacity: 0.8;">${this.escapeHtml(winner.time)}</div>
                </div>
            </div>
        `;
    }

    // 渲染中奖表格
    renderWinnersTable() {
        const tbody = document.querySelector('#winnersTable tbody');
        tbody.innerHTML = '';

        this.winners.forEach(winner => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td style="color: ${this.escapeHtml(winner.color)}; font-weight: bold;">${this.escapeHtml(winner.level)}</td>
                <td>${this.escapeHtml(winner.phone)}</td>
                <td>${this.escapeHtml(winner.prize)}</td>
                <td>${this.escapeHtml(winner.time)}</td>
            `;
            tbody.appendChild(row);
        });
    }

    // 导出中奖名单
    exportWinners() {
        if (this.winners.length === 0) {
            this.showNotification('没有中奖名单可导出', 'warning');
            return;
        }

        // 转义 CSV 字段：包裹双引号，内部双引号转义为两个双引号
        const escapeCSV = (field) => `"${String(field).replace(/"/g, '""')}"`;

        // 创建CSV内容
        let csvContent = 'data:text/csv;charset=utf-8,\uFEFF';
        csvContent += '奖项级别,中奖号码,奖品,中奖时间\n';

        this.winners.forEach(winner => {
            csvContent += `${escapeCSV(winner.level)},${escapeCSV(winner.phone)},${escapeCSV(winner.prize)},${escapeCSV(winner.time)}\n`;
        });

        // 创建下载链接
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `中奖名单_${new Date().toISOString().slice(0,10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        this.showNotification('中奖名单已导出为CSV文件', 'success');
    }

    // 清空中奖名单
    clearWinners() {
        if (this.winners.length === 0) {
            this.showNotification('中奖名单已是空的', 'info');
            return;
        }

        if (confirm('确定要清空中奖名单吗？')) {
            this.winners = [];
            this.renderWinnersTable();
            document.getElementById('exportBtn').disabled = true;
            this.showNotification('中奖名单已清空', 'info');
        }
    }

    // 更新UI状态
    updateUI() {
        this.updatePhoneCount();
        this.updateRemainingPhones();
        this.updateDrawnPrizes();
        this.updateCurrentLevel();
        this.updateStartButtonState();
    }

    updatePhoneCount() {
        const countElement = document.querySelector('.phone-count span');
        if (countElement) {
            countElement.textContent = this.phoneNumbers.length;
        }
    }

    updateRemainingPhones() {
        document.getElementById('remainingPhones').textContent = this.remainingPhones.length;
    }

    updateDrawnPrizes() {
        document.getElementById('drawnPrizes').textContent = this.winners.length;
    }

    updateCurrentLevel() {
        if (this.levels.length > 0) {
            document.getElementById('currentLevel').textContent = this.levels[this.currentLevelIndex].name;
        } else {
            document.getElementById('currentLevel').textContent = '未设置';
        }
    }

    updateStartButtonState() {
        const startBtn = document.getElementById('startLotteryBtn');
        startBtn.disabled = this.phoneNumbers.length === 0 || this.levels.length === 0;
    }

    // 显示通知
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        const text = document.getElementById('notificationText');

        // 设置颜色
        const colors = {
            success: '#4CAF50',
            error: '#f44336',
            warning: '#ff9800',
            info: '#2196F3'
        };

        notification.style.backgroundColor = colors[type] || colors.info;
        text.textContent = message;

        // 显示通知
        notification.classList.add('show');

        // 3秒后隐藏
        setTimeout(() => {
            notification.classList.remove('show');
        }, 3000);
    }

    // HTML 转义，防止 XSS 攻击
    escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // 生成随机颜色
    getRandomColor() {
        const colors = [
            '#FF6B6B', '#4ECDC4', '#FFD166', '#06D6A0',
            '#118AB2', '#EF476F', '#FF9A76', '#7B68EE',
            '#20B2AA', '#FFA500', '#9ACD32', '#FF1493'
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    window.lotterySystem = new LotterySystem();
});