# AdaptiveTask - AI-Powered Adaptive Task Manager

**Course:** MSAI-631 - Artificial Intelligence for Human-Computer Interaction  
**Author:** Dheeraj Padala  
**University:** University of the Cumberlands  
**Date:** December 2026

## Overview

AdaptiveTask is a web-based task management application that demonstrates AI-based adaptive user interface principles. The application learns from user behavior and adjusts its interface in real time, including theme, layout, greeting messages, default selections, task sorting, and contextual suggestions.

## Adaptive Features

1. **Theme Adaptation** - Automatically switches between light and dark themes based on time of day and learned user preference.
2. **Layout Learning** - Tracks which layout (list, grid, kanban) the user prefers and auto-selects it after sufficient interaction data.
3. **Personalized Greetings** - Generates context-aware greetings based on time of day, session count, and productivity metrics.
4. **Smart Defaults** - Pre-selects the user's most frequently used category and priority level.
5. **AI Task Scoring** - Scores and sorts tasks using a weighted combination of priority, category alignment, task age, and time-of-day heuristics.
6. **Category Prediction** - Uses a Bayesian-inspired approach to predict the most likely task category based on usage history and time of day.
7. **Content Density** - Adjusts interface density based on user experience level (new, casual, focused, power user).
8. **Adaptation Transparency** - An analytics panel shows the full user profile and a log of all adaptation decisions.

## Architecture

```
index.html          - Main HTML structure
styles.css          - Responsive styles with CSS custom properties for theming
user-model.js       - User modeling module (behavior tracking, profile management)
adaptation-engine.js - AI adaptation engine (rule-based reasoning, task scoring)
app.js              - Application controller (DOM rendering, event handling)
```

## How to Run

1. Open `index.html` in any modern web browser.
2. No build tools, server, or dependencies are required.
3. User data persists in localStorage across sessions.

## GitHub Repository

https://github.com/dpadala541/adaptive-ui-project

## AI Tools Disclosure

Claude (by Anthropic) was used as an AI assistant to help with code generation, research, and report writing for this assignment.
