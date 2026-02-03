class TaskGraph {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.tasks = [];
        this.links = [];
        this.selectedTask = null;
        this.editingTask = null;
        this.isDragging = false;
        this.draggedNode = null;
        this.dragOffset = { x: 0, y: 0 };
        this.zoom = 1;
        this.pan = { x: 0, y: 0 };
        this.isPanning = false;
        this.lastPanPoint = { x: 0, y: 0 };
        
        this.init();
    }

    init() {
        this.setupCanvas();
        this.loadFromStorage();
        this.setupEventListeners();
        this.setupPWA();
        this.updateUI();
        this.render();
    }

    setupCanvas() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    resizeCanvas() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth;
        this.canvas.height = container.clientHeight;
        this.render();
    }

    setupEventListeners() {
        // Form submission
        document.getElementById('taskForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleTaskSubmit();
        });

        // Cancel edit button
        document.getElementById('cancelBtn').addEventListener('click', () => {
            this.cancelEdit();
        });

        // Canvas interactions
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.canvas.addEventListener('wheel', (e) => this.handleWheel(e));
        this.canvas.addEventListener('dblclick', (e) => this.handleDoubleClick(e));

        // Control buttons
        document.getElementById('zoomInBtn').addEventListener('click', () => this.zoomIn());
        document.getElementById('zoomOutBtn').addEventListener('click', () => this.zoomOut());
        document.getElementById('centerBtn').addEventListener('click', () => this.centerView());
        document.getElementById('clearBtn').addEventListener('click', () => this.clearAll());

        // Touch events for mobile
        this.canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e));
        this.canvas.addEventListener('touchmove', (e) => this.handleTouchMove(e));
        this.canvas.addEventListener('touchend', (e) => this.handleTouchEnd(e));
    }

    setupPWA() {
        // PWA install prompt
        let deferredPrompt;
        
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredPrompt = e;
            document.getElementById('installPrompt').classList.add('show');
        });

        document.getElementById('installBtn').addEventListener('click', async () => {
            if (deferredPrompt) {
                deferredPrompt.prompt();
                const { outcome } = await deferredPrompt.userChoice;
                deferredPrompt = null;
                document.getElementById('installPrompt').classList.remove('show');
            }
        });

        document.getElementById('dismissBtn').addEventListener('click', () => {
            document.getElementById('installPrompt').classList.remove('show');
        });
    }

    // Task Management
    generateId() {
        return '_' + Math.random().toString(36).substr(2, 9);
    }

    addTask(title, description = '', status = 'pending', dependencies = []) {
        const task = {
            id: this.generateId(),
            title,
            description,
            status,
            dependencies: [...dependencies],
            x: Math.random() * (this.canvas.width - 200) + 100,
            y: Math.random() * (this.canvas.height - 200) + 100,
            vx: 0,
            vy: 0,
            createdAt: new Date().toISOString()
        };

        this.tasks.push(task);
        this.updateLinks();
        this.saveToStorage();
        this.updateUI();
        this.render();
        
        return task;
    }

    updateTask(taskId, updates) {
        const taskIndex = this.tasks.findIndex(t => t.id === taskId);
        if (taskIndex !== -1) {
            this.tasks[taskIndex] = { ...this.tasks[taskIndex], ...updates };
            this.updateLinks();
            this.saveToStorage();
            this.updateUI();
            this.render();
        }
    }

    deleteTask(taskId) {
        this.tasks = this.tasks.filter(t => t.id !== taskId);
        // Remove dependencies from other tasks
        this.tasks.forEach(task => {
            task.dependencies = task.dependencies.filter(depId => depId !== taskId);
        });
        this.updateLinks();
        this.saveToStorage();
        this.updateUI();
        this.render();
    }

    updateLinks() {
        this.links = [];
        this.tasks.forEach(task => {
            task.dependencies.forEach(depId => {
                const sourceTask = this.tasks.find(t => t.id === depId);
                if (sourceTask) {
                    this.links.push({
                        source: sourceTask,
                        target: task
                    });
                }
            });
        });
    }

    // Form Handling
    handleTaskSubmit() {
        const title = document.getElementById('taskTitle').value.trim();
        const description = document.getElementById('taskDescription').value.trim();
        const status = document.getElementById('taskStatus').value;
        const dependenciesSelect = document.getElementById('taskDependencies');
        const dependencies = Array.from(dependenciesSelect.selectedOptions).map(option => option.value);

        if (!title) return;

        if (this.editingTask) {
            this.updateTask(this.editingTask.id, { title, description, status, dependencies });
            this.cancelEdit();
        } else {
            this.addTask(title, description, status, dependencies);
        }

        document.getElementById('taskForm').reset();
    }

    editTask(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;

        this.editingTask = task;
        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskDescription').value = task.description;
        document.getElementById('taskStatus').value = task.status;
        
        const dependenciesSelect = document.getElementById('taskDependencies');
        Array.from(dependenciesSelect.options).forEach(option => {
            option.selected = task.dependencies.includes(option.value);
        });

        document.getElementById('submitBtn').textContent = 'Update Task';
        document.getElementById('cancelBtn').style.display = 'block';
        
        this.selectTask(taskId);
    }

    cancelEdit() {
        this.editingTask = null;
        document.getElementById('taskForm').reset();
        document.getElementById('submitBtn').textContent = 'Add Task';
        document.getElementById('cancelBtn').style.display = 'none';
    }

    selectTask(taskId) {
        this.selectedTask = this.tasks.find(t => t.id === taskId);
        this.updateTaskList();
        this.render();
    }

    // Canvas Rendering
    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.ctx.save();
        this.ctx.translate(this.pan.x, this.pan.y);
        this.ctx.scale(this.zoom, this.zoom);

        // Draw links
        this.drawLinks();
        
        // Draw nodes
        this.drawNodes();
        
        this.ctx.restore();

        // Update empty state
        const emptyState = document.getElementById('emptyState');
        emptyState.style.display = this.tasks.length === 0 ? 'block' : 'none';
    }

    drawLinks() {
        this.links.forEach(link => {
            const source = link.source;
            const target = link.target;
            
            this.ctx.beginPath();
            this.ctx.moveTo(source.x, source.y);
            
            // Calculate control point for curved link
            const dx = target.x - source.x;
            const dy = target.y - source.y;
            const controlX = source.x + dx * 0.5;
            const controlY = source.y + dy * 0.5 - 50;
            
            this.ctx.quadraticCurveTo(controlX, controlY, target.x, target.y);
            
            // Style based on target status
            const targetStatus = target.status;
            if (targetStatus === 'completed') {
                this.ctx.strokeStyle = '#10b981';
                this.ctx.lineWidth = 3;
            } else if (targetStatus === 'in-progress') {
                this.ctx.strokeStyle = '#3b82f6';
                this.ctx.lineWidth = 2;
            } else {
                this.ctx.strokeStyle = '#9ca3af';
                this.ctx.lineWidth = 1;
            }
            
            this.ctx.stroke();
            
            // Draw arrow
            const angle = Math.atan2(target.y - controlY, target.x - controlX);
            const arrowLength = 10;
            const arrowAngle = Math.PI / 6;
            
            this.ctx.beginPath();
            this.ctx.moveTo(target.x - 60 * Math.cos(angle), target.y - 60 * Math.sin(angle));
            this.ctx.lineTo(
                target.x - 60 * Math.cos(angle) - arrowLength * Math.cos(angle - arrowAngle),
                target.y - 60 * Math.sin(angle) - arrowLength * Math.sin(angle - arrowAngle)
            );
            this.ctx.moveTo(target.x - 60 * Math.cos(angle), target.y - 60 * Math.sin(angle));
            this.ctx.lineTo(
                target.x - 60 * Math.cos(angle) - arrowLength * Math.cos(angle + arrowAngle),
                target.y - 60 * Math.sin(angle) - arrowLength * Math.sin(angle + arrowAngle)
            );
            this.ctx.stroke();
        });
    }

    drawNodes() {
        this.tasks.forEach(task => {
            const isSelected = this.selectedTask && this.selectedTask.id === task.id;
            const nodeRadius = 40;
            
            // Node shadow
            this.ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
            this.ctx.shadowBlur = 10;
            this.ctx.shadowOffsetX = 2;
            this.ctx.shadowOffsetY = 2;
            
            // Node background
            this.ctx.beginPath();
            this.ctx.arc(task.x, task.y, nodeRadius, 0, Math.PI * 2);
            
            // Color based on status
            switch (task.status) {
                case 'completed':
                    this.ctx.fillStyle = '#10b981';
                    break;
                case 'in-progress':
                    this.ctx.fillStyle = '#3b82f6';
                    break;
                default:
                    this.ctx.fillStyle = '#6b7280';
            }
            
            this.ctx.fill();
            
            // Selection border
            if (isSelected) {
                this.ctx.strokeStyle = '#f59e0b';
                this.ctx.lineWidth = 3;
                this.ctx.stroke();
            }
            
            this.ctx.shadowColor = 'transparent';
            
            // Task title
            this.ctx.fillStyle = 'white';
            this.ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            
            // Truncate long text
            let displayText = task.title;
            if (displayText.length > 10) {
                displayText = displayText.substring(0, 9) + '...';
            }
            
            this.ctx.fillText(displayText, task.x, task.y);
            
            // Status indicator
            const statusRadius = 8;
            this.ctx.beginPath();
            this.ctx.arc(task.x + nodeRadius - 10, task.y - nodeRadius + 10, statusRadius, 0, Math.PI * 2);
            this.ctx.fillStyle = task.status === 'completed' ? '#ffffff' : 
                                 task.status === 'in-progress' ? '#fbbf24' : '#ef4444';
            this.ctx.fill();
        });
    }

    // Mouse/Touch Events
    handleMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left - this.pan.x) / this.zoom;
        const y = (e.clientY - rect.top - this.pan.y) / this.zoom;
        
        const clickedNode = this.getNodeAt(x, y);
        
        if (clickedNode) {
            this.isDragging = true;
            this.draggedNode = clickedNode;
            this.dragOffset.x = x - clickedNode.x;
            this.dragOffset.y = y - clickedNode.y;
            this.canvas.classList.add('grabbing');
            this.selectTask(clickedNode.id);
        } else {
            this.isPanning = true;
            this.lastPanPoint = { x: e.clientX, y: e.clientY };
            this.canvas.classList.add('grabbing');
        }
    }

    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left - this.pan.x) / this.zoom;
        const y = (e.clientY - rect.top - this.pan.y) / this.zoom;
        
        if (this.isDragging && this.draggedNode) {
            this.draggedNode.x = x - this.dragOffset.x;
            this.draggedNode.y = y - this.dragOffset.y;
            this.saveToStorage();
            this.render();
        } else if (this.isPanning) {
            this.pan.x += e.clientX - this.lastPanPoint.x;
            this.pan.y += e.clientY - this.lastPanPoint.y;
            this.lastPanPoint = { x: e.clientX, y: e.clientY };
            this.render();
        } else {
            const hoveredNode = this.getNodeAt(x, y);
            this.canvas.style.cursor = hoveredNode ? 'pointer' : 'grab';
        }
    }

    handleMouseUp(e) {
        this.isDragging = false;
        this.draggedNode = null;
        this.isPanning = false;
        this.canvas.classList.remove('grabbing');
    }

    handleWheel(e) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        this.zoom *= delta;
        this.zoom = Math.max(0.1, Math.min(3, this.zoom));
        this.render();
    }

    handleDoubleClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left - this.pan.x) / this.zoom;
        const y = (e.clientY - rect.top - this.pan.y) / this.zoom;
        
        const clickedNode = this.getNodeAt(x, y);
        if (clickedNode) {
            this.editTask(clickedNode.id);
        }
    }

    // Touch Events
    handleTouchStart(e) {
        if (e.touches.length === 1) {
            const touch = e.touches[0];
            const rect = this.canvas.getBoundingClientRect();
            const mouseEvent = new MouseEvent('mousedown', {
                clientX: touch.clientX,
                clientY: touch.clientY
            });
            this.handleMouseDown(mouseEvent);
        }
    }

    handleTouchMove(e) {
        if (e.touches.length === 1) {
            e.preventDefault();
            const touch = e.touches[0];
            const mouseEvent = new MouseEvent('mousemove', {
                clientX: touch.clientX,
                clientY: touch.clientY
            });
            this.handleMouseMove(mouseEvent);
        }
    }

    handleTouchEnd(e) {
        const mouseEvent = new MouseEvent('mouseup');
        this.handleMouseUp(mouseEvent);
    }

    getNodeAt(x, y) {
        const nodeRadius = 40;
        return this.tasks.find(task => {
            const dx = x - task.x;
            const dy = y - task.y;
            return Math.sqrt(dx * dx + dy * dy) <= nodeRadius;
        });
    }

    // Controls
    zoomIn() {
        this.zoom *= 1.2;
        this.zoom = Math.min(3, this.zoom);
        this.render();
    }

    zoomOut() {
        this.zoom *= 0.8;
        this.zoom = Math.max(0.1, this.zoom);
        this.render();
    }

    centerView() {
        if (this.tasks.length === 0) return;
        
        let minX = Infinity, minY = Infinity;
        let maxX = -Infinity, maxY = -Infinity;
        
        this.tasks.forEach(task => {
            minX = Math.min(minX, task.x);
            minY = Math.min(minY, task.y);
            maxX = Math.max(maxX, task.x);
            maxY = Math.max(maxY, task.y);
        });
        
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        
        this.pan.x = this.canvas.width / 2 - centerX * this.zoom;
        this.pan.y = this.canvas.height / 2 - centerY * this.zoom;
        
        this.render();
    }

    clearAll() {
        if (confirm('Are you sure you want to delete all tasks? This cannot be undone.')) {
            this.tasks = [];
            this.links = [];
            this.selectedTask = null;
            this.editingTask = null;
            this.saveToStorage();
            this.updateUI();
            this.render();
        }
    }

    // Storage
    saveToStorage() {
        const data = {
            tasks: this.tasks,
            version: '1.0'
        };
        localStorage.setItem('taskGraph', JSON.stringify(data));
    }

    loadFromStorage() {
        try {
            const stored = localStorage.getItem('taskGraph');
            if (stored) {
                const data = JSON.parse(stored);
                this.tasks = data.tasks || [];
                this.updateLinks();
            }
        } catch (error) {
            console.error('Error loading from storage:', error);
            this.tasks = [];
        }
    }

    // UI Updates
    updateUI() {
        this.updateTaskList();
        this.updateDependencyOptions();
        this.updateStats();
    }

    updateTaskList() {
        const taskList = document.getElementById('taskList');
        
        if (this.tasks.length === 0) {
            taskList.innerHTML = '<p style="text-align: center; color: #9ca3af; padding: 20px;">No tasks yet. Add your first task!</p>';
            return;
        }
        
        taskList.innerHTML = '';
        this.tasks.forEach(task => {
            const taskItem = document.createElement('div');
            taskItem.className = `task-item ${task.status} ${this.selectedTask && this.selectedTask.id === task.id ? 'selected' : ''}`;
            
            taskItem.innerHTML = `
                <div class="task-title">${task.title}</div>
                ${task.description ? `<div class="task-description">${task.description}</div>` : ''}
                <div class="task-meta">
                    <span class="task-status status-${task.status}">${task.status.replace('-', ' ')}</span>
                    <button class="delete-btn" data-id="${task.id}" style="background: none; border: none; color: #ef4444; cursor: pointer;">🗑️</button>
                </div>
            `;
            
            taskItem.addEventListener('click', (e) => {
                if (!e.target.classList.contains('delete-btn')) {
                    this.selectTask(task.id);
                }
            });
            
            taskItem.querySelector('.delete-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm(`Delete task "${task.title}"?`)) {
                    this.deleteTask(task.id);
                }
            });
            
            taskList.appendChild(taskItem);
        });
    }

    updateDependencyOptions() {
        const select = document.getElementById('taskDependencies');
        const currentValue = Array.from(select.selectedOptions).map(option => option.value);
        
        select.innerHTML = '';
        this.tasks.forEach(task => {
            if (!this.editingTask || task.id !== this.editingTask.id) {
                const option = document.createElement('option');
                option.value = task.id;
                option.textContent = task.title;
                option.selected = currentValue.includes(task.id);
                select.appendChild(option);
            }
        });
    }

    updateStats() {
        const total = this.tasks.length;
        const completed = this.tasks.filter(t => t.status === 'completed').length;
        const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
        
        document.getElementById('totalTasks').textContent = total;
        document.getElementById('completedTasks').textContent = completed;
        document.getElementById('progressPercent').textContent = progress + '%';
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new TaskGraph();
});