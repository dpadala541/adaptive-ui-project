/**
 * app.js
 * ======
 * Main Application Controller for AdaptiveTask
 *
 * Ties together the UserModel and AdaptationEngine to deliver
 * an adaptive user interface experience. Handles DOM rendering,
 * event binding, and applies adaptations from the engine.
 *
 * Author: Dheeraj Padala
 * Course: MSAI-631 - AI for Human-Computer Interaction
 * University of the Cumberlands
 */

// ============================================================
// Initialize Core Modules
// ============================================================
const userModel = new UserModel();
const adaptationEngine = new AdaptationEngine(userModel);

// Task storage
const TASKS_KEY = 'adaptiveTask_tasks';
let tasks = loadTasks();
let currentFilter = 'all';
let currentLayout = 'grid';
let currentSort = 'created';

// ============================================================
// Application Startup
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    // Record this session
    userModel.recordSession();

    // Run adaptation engine and apply changes
    applyAdaptations();

    // Render tasks
    renderTasks();

    // Bind event listeners
    bindEvents();

    console.log('[AdaptiveTask] Initialized. User profile:', userModel.profile);
});

// ============================================================
// Adaptation Application
// ============================================================
function applyAdaptations() {
    const adaptations = adaptationEngine.computeAdaptations();

    adaptations.forEach(({ type, value, reason }) => {
        switch (type) {
            case 'theme':
                document.documentElement.setAttribute('data-theme', value);
                document.getElementById('theme-icon').textContent =
                    value === 'dark' ? '☀' : '☾';
                break;

            case 'layout':
                setLayout(value, false); // false = don't record as user action
                break;

            case 'greeting':
                document.getElementById('greeting-text').textContent = value;
                break;

            case 'suggestions':
                document.getElementById('suggestion-text').textContent = value;
                break;

            case 'defaultCategory':
                document.getElementById('task-category').value = value;
                break;

            case 'defaultPriority':
                document.getElementById('task-priority').value = value;
                break;

            case 'contentDensity':
                document.documentElement.setAttribute('data-density', value);
                break;
        }
    });
}

// ============================================================
// Task CRUD Operations
// ============================================================
function addTask() {
    const input = document.getElementById('task-input');
    const title = input.value.trim();
    if (!title) return;

    const task = {
        id: Date.now().toString(),
        title,
        category: document.getElementById('task-category').value,
        priority: document.getElementById('task-priority').value,
        completed: false,
        createdAt: Date.now()
    };

    tasks.push(task);
    saveTasks();

    // Record in user model
    userModel.recordTaskCreated(task);

    // Show AI suggestion for predicted next category
    showAiCategorySuggestion();

    // Re-apply adaptations (defaults may change)
    applyAdaptations();

    // Re-render
    renderTasks();

    // Clear input
    input.value = '';
    input.focus();
}

function toggleTask(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    task.completed = !task.completed;

    if (task.completed) {
        userModel.recordTaskCompleted(task.createdAt);
    }

    saveTasks();
    applyAdaptations();
    renderTasks();
}

function deleteTask(id) {
    tasks = tasks.filter(t => t.id !== id);
    saveTasks();
    renderTasks();
}

// ============================================================
// Task Rendering
// ============================================================
function renderTasks() {
    const container = document.getElementById('task-container');
    container.innerHTML = '';

    // Apply filter
    let filtered = tasks.filter(task => {
        if (currentFilter === 'active') return !task.completed;
        if (currentFilter === 'completed') return task.completed;
        return true;
    });

    // Apply sort
    if (currentSort === 'ai-recommended') {
        filtered = adaptationEngine.scoreAndSortTasks(filtered);
    } else if (currentSort === 'priority') {
        const order = { high: 0, medium: 1, low: 2 };
        filtered.sort((a, b) => order[a.priority] - order[b.priority]);
    } else if (currentSort === 'category') {
        filtered.sort((a, b) => a.category.localeCompare(b.category));
    } else {
        filtered.sort((a, b) => b.createdAt - a.createdAt);
    }

    // Empty state
    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="emoji">${tasks.length === 0 ? '&#128221;' : '&#128270;'}</div>
                <p>${tasks.length === 0
                    ? 'No tasks yet. Add your first task above!'
                    : 'No tasks match the current filter.'}</p>
            </div>
        `;
        return;
    }

    // Render based on current layout
    if (currentLayout === 'kanban') {
        renderKanban(container, filtered);
    } else {
        filtered.forEach(task => {
            container.appendChild(createTaskCard(task));
        });
    }
}

function createTaskCard(task) {
    const card = document.createElement('div');
    card.className = `task-card priority-${task.priority}${
        task.completed ? ' completed' : ''
    }`;

    const aiScoreHtml = task.aiScore !== undefined
        ? `<span class="ai-badge">AI Score: ${task.aiScore}</span>`
        : '';

    const timeAgo = getTimeAgo(task.createdAt);

    card.innerHTML = `
        <div class="task-content">
            <div class="task-title">
                ${escapeHtml(task.title)}${aiScoreHtml}
            </div>
            <div class="task-meta">
                <span class="task-badge badge-${task.category}">${task.category}</span>
                <span>${task.priority} priority</span>
                <span>${timeAgo}</span>
            </div>
        </div>
        <div class="task-actions">
            <button onclick="toggleTask('${task.id}')">
                ${task.completed ? '&#8634; Reopen' : '&#10003; Complete'}
            </button>
            <button onclick="deleteTask('${task.id}')">&#128465; Delete</button>
        </div>
    `;

    return card;
}

function renderKanban(container, filtered) {
    container.innerHTML = '';

    const columns = {
        high: filtered.filter(t => t.priority === 'high'),
        medium: filtered.filter(t => t.priority === 'medium'),
        low: filtered.filter(t => t.priority === 'low')
    };

    ['high', 'medium', 'low'].forEach(priority => {
        const col = document.createElement('div');
        col.className = `kanban-column ${priority}`;
        col.innerHTML = `<h3>${priority.charAt(0).toUpperCase() + priority.slice(1)} Priority (${columns[priority].length})</h3>`;

        columns[priority].forEach(task => {
            col.appendChild(createTaskCard(task));
        });

        if (columns[priority].length === 0) {
            col.innerHTML += '<p style="text-align:center;color:var(--text-secondary);font-size:0.85rem;">No tasks</p>';
        }

        container.appendChild(col);
    });
}

// ============================================================
// AI Category Suggestion
// ============================================================
function showAiCategorySuggestion() {
    const predicted = adaptationEngine.predictCategory();
    const el = document.getElementById('ai-suggestions');
    const currentCat = document.getElementById('task-category').value;

    if (predicted && predicted !== currentCat &&
        userModel.profile.totalTasksCreated > 2) {
        el.innerHTML = `
            <div class="suggestion-label">&#129302; AI Suggestion</div>
            Based on your patterns and the current time of day, you might want to
            use the <strong>${predicted}</strong> category.
            <button onclick="applySuggestedCategory('${predicted}')"
                    style="margin-left:8px;padding:2px 10px;border-radius:4px;
                    border:1px solid var(--accent);background:var(--accent);
                    color:#fff;cursor:pointer;font-size:0.8rem;">
                Apply
            </button>
        `;
        el.classList.remove('hidden');
    } else {
        el.classList.add('hidden');
    }
}

function applySuggestedCategory(category) {
    document.getElementById('task-category').value = category;
    document.getElementById('ai-suggestions').classList.add('hidden');
}

// ============================================================
// Layout Management
// ============================================================
function setLayout(layout, isUserAction = true) {
    currentLayout = layout;

    const container = document.getElementById('task-container');
    container.className = `task-container ${layout}-layout`;

    // Update active button
    document.querySelectorAll('.layout-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.layout === layout);
    });

    if (isUserAction) {
        userModel.recordLayoutSwitch(layout);
    }

    renderTasks();
}

// ============================================================
// Analytics Panel
// ============================================================
function showAnalyticsPanel() {
    const panel = document.getElementById('insights-panel');
    panel.classList.remove('hidden');

    const profile = userModel.profile;

    // Profile data
    const profileDisplay = document.getElementById('profile-data');
    profileDisplay.innerHTML = `
        <div><span class="label">User Type</span><span class="value">${profile.userType}</span></div>
        <div><span class="label">Sessions</span><span class="value">${profile.totalSessions}</span></div>
        <div><span class="label">Tasks Created</span><span class="value">${profile.totalTasksCreated}</span></div>
        <div><span class="label">Tasks Completed</span><span class="value">${profile.totalTasksCompleted}</span></div>
        <div><span class="label">Completion Rate</span><span class="value">${profile.completionRate}%</span></div>
        <div><span class="label">Productivity Score</span><span class="value">${profile.productivityScore}/100</span></div>
        <div><span class="label">Preferred Category</span><span class="value">${profile.preferredCategory || 'Learning...'}</span></div>
        <div><span class="label">Preferred Priority</span><span class="value">${profile.preferredPriority || 'Learning...'}</span></div>
        <div><span class="label">Preferred Layout</span><span class="value">${profile.preferredLayout || 'Learning...'}</span></div>
        <div><span class="label">Preferred Theme</span><span class="value">${profile.preferredTheme || 'Auto'}</span></div>
        <div><span class="label">Most Active Hour</span><span class="value">${formatHour(userModel.getMostActiveHour())}</span></div>
    `;

    // Adaptation log
    const logList = document.getElementById('log-list');
    logList.innerHTML = '';
    userModel.adaptationLog.forEach(entry => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="log-time">${entry.time}</span> ${entry.description}`;
        logList.prepend(li);
    });
}

// ============================================================
// Event Bindings
// ============================================================
function bindEvents() {
    // Add task
    document.getElementById('add-task-btn').addEventListener('click', addTask);
    document.getElementById('task-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTask();
    });

    // Theme toggle
    document.getElementById('theme-toggle').addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const newTheme = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        document.getElementById('theme-icon').textContent =
            newTheme === 'dark' ? '☀' : '☾';
        userModel.recordThemeToggle(newTheme);
    });

    // Analytics panel
    document.getElementById('analytics-toggle').addEventListener('click', showAnalyticsPanel);
    document.getElementById('close-panel').addEventListener('click', () => {
        document.getElementById('insights-panel').classList.add('hidden');
    });
    document.getElementById('reset-profile').addEventListener('click', () => {
        if (confirm('Reset your user profile? The UI will return to defaults.')) {
            userModel.resetProfile();
            tasks = [];
            saveTasks();
            applyAdaptations();
            renderTasks();
            showAnalyticsPanel();
        }
    });

    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            userModel.recordFilterUsage(currentFilter);
            renderTasks();
        });
    });

    // Layout buttons
    document.querySelectorAll('.layout-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            setLayout(btn.dataset.layout, true);
        });
    });

    // Sort select
    document.getElementById('sort-select').addEventListener('change', (e) => {
        currentSort = e.target.value;
        userModel.recordSortUsage(currentSort);
        renderTasks();
    });

    // Track clicks for engagement
    document.addEventListener('click', () => {
        userModel.recordClick();
    });
}

// ============================================================
// Storage Helpers
// ============================================================
function loadTasks() {
    try {
        const stored = localStorage.getItem(TASKS_KEY);
        return stored ? JSON.parse(stored) : [];
    } catch {
        return [];
    }
}

function saveTasks() {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

// ============================================================
// Utility Functions
// ============================================================
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function getTimeAgo(timestamp) {
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
}

function formatHour(hour) {
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const h = hour % 12 || 12;
    return `${h}:00 ${ampm}`;
}
