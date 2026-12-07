/**
 * user-model.js
 * =============
 * AI-inspired User Modeling Module
 *
 * Maintains a behavioral profile of the user by tracking interactions.
 * Uses lightweight statistical learning to build preferences over time.
 * This module acts as the "sensing" layer in the adaptive UI pipeline.
 *
 * Author: Dheeraj Padala
 * Course: MSAI-631 - AI for Human-Computer Interaction
 * University of the Cumberlands
 */

class UserModel {
    constructor() {
        this.storageKey = 'adaptiveTask_userModel';
        this.profile = this.loadProfile();
        this.sessionStart = Date.now();
        this.adaptationLog = [];
    }

    /**
     * Returns the default user profile structure.
     * Each field tracks a behavioral dimension the adaptation engine uses.
     */
    getDefaultProfile() {
        return {
            // Interaction counters
            totalSessions: 0,
            totalTasksCreated: 0,
            totalTasksCompleted: 0,
            totalClicks: 0,

            // Time-based patterns
            sessionTimestamps: [],        // Last 20 session start times
            activeHours: new Array(24).fill(0), // Activity histogram by hour

            // Task preference patterns
            categoryFrequency: {          // How often each category is used
                work: 0,
                personal: 0,
                study: 0,
                health: 0
            },
            priorityFrequency: {          // How often each priority is set
                high: 0,
                medium: 0,
                low: 0
            },
            avgTaskLength: 0,             // Average character length of task titles
            taskLengthSum: 0,

            // Layout preferences (learned via interaction counts)
            layoutUsage: {
                list: 0,
                grid: 0,
                kanban: 0
            },

            // Theme preference
            preferredTheme: null,         // null = auto, 'light', 'dark'
            themeToggles: 0,

            // Completion behavior
            completionTimes: [],          // Time-to-complete in minutes (last 20)
            completionRate: 0,            // Percentage of tasks completed

            // Sort preference tracking
            sortUsage: {
                created: 0,
                priority: 0,
                category: 0,
                'ai-recommended': 0
            },

            // Filter usage
            filterUsage: {
                all: 0,
                active: 0,
                completed: 0
            },

            // Derived traits (computed by the adaptation engine)
            userType: 'new',              // 'new', 'casual', 'power', 'focused'
            preferredCategory: null,
            preferredPriority: null,
            preferredLayout: null,
            productivityScore: 50         // 0-100 adaptive score
        };
    }

    /**
     * Load profile from localStorage, or create a new one.
     */
    loadProfile() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            if (stored) {
                const parsed = JSON.parse(stored);
                // Merge with defaults to handle schema evolution
                return { ...this.getDefaultProfile(), ...parsed };
            }
        } catch (e) {
            console.warn('UserModel: Failed to load profile, starting fresh.', e);
        }
        return this.getDefaultProfile();
    }

    /**
     * Persist current profile to localStorage.
     */
    saveProfile() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.profile));
        } catch (e) {
            console.warn('UserModel: Failed to save profile.', e);
        }
    }

    /**
     * Record a new session start.
     */
    recordSession() {
        this.profile.totalSessions++;
        const now = Date.now();
        this.profile.sessionTimestamps.push(now);
        // Keep only last 20 session timestamps
        if (this.profile.sessionTimestamps.length > 20) {
            this.profile.sessionTimestamps.shift();
        }
        // Record active hour
        const hour = new Date().getHours();
        this.profile.activeHours[hour]++;
        this.saveProfile();
    }

    /**
     * Record a task being created.
     * @param {Object} task - The task object { title, category, priority }
     */
    recordTaskCreated(task) {
        this.profile.totalTasksCreated++;
        this.profile.categoryFrequency[task.category] =
            (this.profile.categoryFrequency[task.category] || 0) + 1;
        this.profile.priorityFrequency[task.priority] =
            (this.profile.priorityFrequency[task.priority] || 0) + 1;

        // Update average task title length using running average
        this.profile.taskLengthSum += task.title.length;
        this.profile.avgTaskLength =
            this.profile.taskLengthSum / this.profile.totalTasksCreated;

        this.updateDerivedTraits();
        this.saveProfile();
    }

    /**
     * Record a task being completed.
     * @param {number} createdAt - Timestamp when task was created
     */
    recordTaskCompleted(createdAt) {
        this.profile.totalTasksCompleted++;
        const elapsed = (Date.now() - createdAt) / 60000; // minutes
        this.profile.completionTimes.push(Math.round(elapsed));
        if (this.profile.completionTimes.length > 20) {
            this.profile.completionTimes.shift();
        }
        // Recalculate completion rate
        if (this.profile.totalTasksCreated > 0) {
            this.profile.completionRate = Math.round(
                (this.profile.totalTasksCompleted / this.profile.totalTasksCreated) * 100
            );
        }
        this.updateDerivedTraits();
        this.saveProfile();
    }

    /**
     * Record a layout switch.
     * @param {string} layout - 'list', 'grid', or 'kanban'
     */
    recordLayoutSwitch(layout) {
        this.profile.layoutUsage[layout] =
            (this.profile.layoutUsage[layout] || 0) + 1;
        this.updateDerivedTraits();
        this.saveProfile();
    }

    /**
     * Record a theme toggle event.
     * @param {string} theme - 'light' or 'dark'
     */
    recordThemeToggle(theme) {
        this.profile.themeToggles++;
        this.profile.preferredTheme = theme;
        this.saveProfile();
    }

    /**
     * Record sort preference usage.
     * @param {string} sortType
     */
    recordSortUsage(sortType) {
        this.profile.sortUsage[sortType] =
            (this.profile.sortUsage[sortType] || 0) + 1;
        this.saveProfile();
    }

    /**
     * Record filter usage.
     * @param {string} filterType
     */
    recordFilterUsage(filterType) {
        this.profile.filterUsage[filterType] =
            (this.profile.filterUsage[filterType] || 0) + 1;
        this.saveProfile();
    }

    /**
     * Record a generic click for engagement tracking.
     */
    recordClick() {
        this.profile.totalClicks++;
    }

    /**
     * Derive higher-level user traits from raw interaction data.
     * This is the "learning" step — a lightweight form of classification
     * based on behavioral thresholds (a rule-based classifier).
     */
    updateDerivedTraits() {
        const p = this.profile;

        // Determine user type based on engagement level
        if (p.totalTasksCreated >= 20 && p.totalSessions >= 5) {
            p.userType = 'power';
        } else if (p.totalTasksCreated >= 10 || p.totalSessions >= 3) {
            p.userType = 'focused';
        } else if (p.totalTasksCreated >= 3) {
            p.userType = 'casual';
        } else {
            p.userType = 'new';
        }

        // Determine preferred category (argmax of frequency)
        p.preferredCategory = this.argMax(p.categoryFrequency);

        // Determine preferred priority
        p.preferredPriority = this.argMax(p.priorityFrequency);

        // Determine preferred layout
        p.preferredLayout = this.argMax(p.layoutUsage);

        // Compute a simple productivity score (0-100)
        const completionFactor = p.completionRate; // 0-100
        const volumeFactor = Math.min(p.totalTasksCreated * 5, 100);
        p.productivityScore = Math.round(
            completionFactor * 0.6 + volumeFactor * 0.4
        );
    }

    /**
     * Utility: return the key with the highest value in an object.
     * @param {Object} obj
     * @returns {string|null}
     */
    argMax(obj) {
        let maxKey = null;
        let maxVal = -1;
        for (const [key, val] of Object.entries(obj)) {
            if (val > maxVal) {
                maxVal = val;
                maxKey = key;
            }
        }
        return maxVal > 0 ? maxKey : null;
    }

    /**
     * Get the user's most active hour of the day.
     * @returns {number} Hour (0-23)
     */
    getMostActiveHour() {
        let maxIdx = 0;
        let maxVal = 0;
        this.profile.activeHours.forEach((count, idx) => {
            if (count > maxVal) {
                maxVal = count;
                maxIdx = idx;
            }
        });
        return maxIdx;
    }

    /**
     * Get the time-of-day period.
     * @returns {string} 'morning', 'afternoon', 'evening', 'night'
     */
    getTimeOfDay() {
        const hour = new Date().getHours();
        if (hour >= 5 && hour < 12) return 'morning';
        if (hour >= 12 && hour < 17) return 'afternoon';
        if (hour >= 17 && hour < 21) return 'evening';
        return 'night';
    }

    /**
     * Reset user profile to defaults.
     */
    resetProfile() {
        this.profile = this.getDefaultProfile();
        this.saveProfile();
    }

    /**
     * Log an adaptation event for transparency.
     * @param {string} description
     */
    logAdaptation(description) {
        this.adaptationLog.push({
            time: new Date().toLocaleTimeString(),
            description
        });
        // Keep last 50 entries
        if (this.adaptationLog.length > 50) {
            this.adaptationLog.shift();
        }
    }
}
