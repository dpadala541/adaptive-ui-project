/**
 * adaptation-engine.js
 * ====================
 * AI-Based Adaptation Engine
 *
 * Consumes the UserModel to make real-time adaptation decisions.
 * Implements rule-based reasoning combined with simple statistical
 * inference (weighted scoring) to determine UI modifications.
 *
 * Adaptation Dimensions:
 *   1. Theme (light/dark based on time + preference)
 *   2. Layout (list/grid/kanban based on learned preference)
 *   3. Greeting & suggestions (contextual, time-aware)
 *   4. Default category/priority (pre-select most-used)
 *   5. Task sorting (AI-recommended order)
 *   6. Font size (based on task title length patterns)
 *   7. Content density (simplified for new users, detailed for power users)
 *
 * Author: Dheeraj Padala
 * Course: MSAI-631 - AI for Human-Computer Interaction
 * University of the Cumberlands
 */

class AdaptationEngine {
    constructor(userModel) {
        this.userModel = userModel;
        this.adaptations = [];
    }

    /**
     * Run all adaptation rules and return a list of changes to apply.
     * @returns {Array} List of adaptation objects { type, value, reason }
     */
    computeAdaptations() {
        this.adaptations = [];
        const profile = this.userModel.profile;

        this.adaptTheme(profile);
        this.adaptLayout(profile);
        this.adaptGreeting(profile);
        this.adaptDefaults(profile);
        this.adaptContentDensity(profile);
        this.adaptSuggestions(profile);

        return this.adaptations;
    }

    /**
     * Theme Adaptation
     * Rule: If user has set a preference, honor it.
     *       Otherwise, use dark theme in the evening/night.
     */
    adaptTheme(profile) {
        let theme;
        let reason;

        if (profile.preferredTheme) {
            theme = profile.preferredTheme;
            reason = `User previously selected ${theme} theme`;
        } else {
            const timeOfDay = this.userModel.getTimeOfDay();
            if (timeOfDay === 'evening' || timeOfDay === 'night') {
                theme = 'dark';
                reason = 'Auto-switched to dark theme for evening/night usage';
            } else {
                theme = 'light';
                reason = 'Using light theme for daytime';
            }
        }

        this.adaptations.push({ type: 'theme', value: theme, reason });
        this.userModel.logAdaptation(`Theme: ${reason}`);
    }

    /**
     * Layout Adaptation
     * Rule: Default to grid for new users. After 5+ layout switches,
     *       auto-select the user's most-used layout.
     */
    adaptLayout(profile) {
        const totalLayoutSwitches = Object.values(profile.layoutUsage)
            .reduce((a, b) => a + b, 0);

        let layout;
        let reason;

        if (totalLayoutSwitches >= 5 && profile.preferredLayout) {
            layout = profile.preferredLayout;
            reason = `Auto-selected "${layout}" layout (your most-used view)`;
        } else if (profile.userType === 'power') {
            layout = 'kanban';
            reason = 'Kanban view recommended for power users with many tasks';
        } else {
            layout = 'grid';
            reason = 'Grid layout set as default for new/casual users';
        }

        this.adaptations.push({ type: 'layout', value: layout, reason });
        this.userModel.logAdaptation(`Layout: ${reason}`);
    }

    /**
     * Greeting Adaptation
     * Generates a personalized greeting based on:
     *   - Time of day
     *   - Session count (familiarity)
     *   - Productivity score
     *   - Pending tasks context
     */
    adaptGreeting(profile) {
        const timeOfDay = this.userModel.getTimeOfDay();
        const greetings = {
            morning: ['Good morning!', 'Rise and shine!', 'Morning!'],
            afternoon: ['Good afternoon!', 'Hope your day is going well!'],
            evening: ['Good evening!', 'Wrapping up for the day?'],
            night: ['Working late?', 'Burning the midnight oil?']
        };

        let greeting;
        if (profile.totalSessions <= 1) {
            greeting = 'Welcome to AdaptiveTask! This app learns your preferences as you use it.';
        } else if (profile.totalSessions <= 3) {
            const base = greetings[timeOfDay][0];
            greeting = `${base} Welcome back! I'm still learning your preferences.`;
        } else {
            const options = greetings[timeOfDay];
            const base = options[profile.totalSessions % options.length];
            if (profile.productivityScore >= 70) {
                greeting = `${base} You've been very productive lately - keep it up!`;
            } else if (profile.completionRate < 30 && profile.totalTasksCreated > 5) {
                greeting = `${base} You have several open tasks. Let's tackle them!`;
            } else {
                greeting = `${base} Ready to be productive?`;
            }
        }

        this.adaptations.push({
            type: 'greeting',
            value: greeting,
            reason: `Personalized for ${timeOfDay}, session #${profile.totalSessions}`
        });
    }

    /**
     * Default Selections Adaptation
     * Pre-select the category and priority the user most frequently chooses.
     */
    adaptDefaults(profile) {
        if (profile.preferredCategory) {
            this.adaptations.push({
                type: 'defaultCategory',
                value: profile.preferredCategory,
                reason: `"${profile.preferredCategory}" is your most-used category`
            });
            this.userModel.logAdaptation(
                `Default category: "${profile.preferredCategory}" (most used)`
            );
        }

        if (profile.preferredPriority) {
            this.adaptations.push({
                type: 'defaultPriority',
                value: profile.preferredPriority,
                reason: `"${profile.preferredPriority}" is your most-used priority`
            });
            this.userModel.logAdaptation(
                `Default priority: "${profile.preferredPriority}" (most used)`
            );
        }
    }

    /**
     * Content Density Adaptation
     * New users see a simplified view with guidance cues.
     * Power users see compact, information-dense cards.
     */
    adaptContentDensity(profile) {
        let density;
        let reason;

        if (profile.userType === 'new') {
            density = 'spacious';
            reason = 'Spacious layout with guidance for new users';
        } else if (profile.userType === 'power') {
            density = 'compact';
            reason = 'Compact layout for experienced users';
        } else {
            density = 'normal';
            reason = 'Standard density';
        }

        this.adaptations.push({ type: 'contentDensity', value: density, reason });
    }

    /**
     * Smart Suggestions Adaptation
     * Based on patterns, suggest relevant actions.
     */
    adaptSuggestions(profile) {
        const suggestions = [];
        const timeOfDay = this.userModel.getTimeOfDay();

        // Time-based suggestion
        if (timeOfDay === 'morning' && profile.categoryFrequency.work > 0) {
            suggestions.push('Your most productive time for work tasks is in the morning.');
        }

        // Completion rate feedback
        if (profile.completionRate < 40 && profile.totalTasksCreated > 5) {
            suggestions.push(
                'Tip: Try breaking large tasks into smaller ones for better completion rates.'
            );
        }

        // Category-specific insight
        if (profile.preferredCategory === 'study' && timeOfDay === 'evening') {
            suggestions.push('Evening study session? Consider using the focus timer!');
        }

        // Layout suggestion for many tasks
        if (profile.totalTasksCreated > 15 &&
            profile.layoutUsage.kanban === 0) {
            suggestions.push(
                'With many tasks, try the Kanban view to organize by priority.'
            );
        }

        if (suggestions.length === 0) {
            suggestions.push('The UI adapts to your usage patterns over time.');
        }

        this.adaptations.push({
            type: 'suggestions',
            value: suggestions[0],
            reason: 'AI-generated contextual suggestion'
        });
    }

    /**
     * AI-Based Task Scoring
     * Scores each task to determine recommended order.
     * Uses a weighted combination of factors:
     *   - Priority weight (high=3, medium=2, low=1)
     *   - Category alignment with user preference
     *   - Age of task (older incomplete tasks get higher scores)
     *   - Time-of-day alignment
     *
     * @param {Array} tasks - Array of task objects
     * @returns {Array} Tasks sorted by AI score (descending)
     */
    scoreAndSortTasks(tasks) {
        const profile = this.userModel.profile;
        const timeOfDay = this.userModel.getTimeOfDay();

        return tasks.map(task => {
            let score = 0;

            // Priority weight
            const priorityWeights = { high: 30, medium: 20, low: 10 };
            score += priorityWeights[task.priority] || 10;

            // Category alignment: boost tasks matching preferred category
            if (task.category === profile.preferredCategory) {
                score += 15;
            }

            // Age factor: older incomplete tasks get a boost (urgency signal)
            if (!task.completed) {
                const ageHours = (Date.now() - task.createdAt) / 3600000;
                score += Math.min(ageHours * 2, 20); // Cap at 20
            }

            // Time-of-day alignment heuristic
            const timeAlignment = {
                morning: { work: 10, study: 8, health: 5, personal: 3 },
                afternoon: { work: 8, personal: 6, study: 5, health: 5 },
                evening: { personal: 10, health: 8, study: 6, work: 3 },
                night: { study: 8, personal: 5, work: 3, health: 3 }
            };
            score += (timeAlignment[timeOfDay]?.[task.category] || 0);

            // Penalize completed tasks
            if (task.completed) {
                score -= 50;
            }

            return { ...task, aiScore: Math.round(score) };
        }).sort((a, b) => b.aiScore - a.aiScore);
    }

    /**
     * Predict the most likely category for a new task
     * based on the current time of day and user history.
     * @returns {string} Predicted category
     */
    predictCategory() {
        const profile = this.userModel.profile;
        const timeOfDay = this.userModel.getTimeOfDay();

        // Simple Bayesian-inspired approach:
        // P(category | timeOfDay) proportional to frequency * time_weight
        const timeWeights = {
            morning: { work: 2.0, study: 1.5, health: 1.2, personal: 0.8 },
            afternoon: { work: 1.5, personal: 1.3, study: 1.0, health: 0.8 },
            evening: { personal: 2.0, health: 1.5, study: 1.2, work: 0.5 },
            night: { study: 1.5, personal: 1.0, work: 0.5, health: 0.5 }
        };

        const weights = timeWeights[timeOfDay] || timeWeights.afternoon;
        let bestCat = 'work';
        let bestScore = -1;

        for (const [cat, freq] of Object.entries(profile.categoryFrequency)) {
            const score = freq * (weights[cat] || 1);
            if (score > bestScore) {
                bestScore = score;
                bestCat = cat;
            }
        }

        return bestCat;
    }
}
