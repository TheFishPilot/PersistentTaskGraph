# Persistent Task-Graph (PWA)
**A productivity tool that visualizes tasks as a node-link dependency graph.**

## Project Philosophy
Standard to-do lists fail to show **relationships** between tasks. I built Task-Graph to explore **non-linear task management**. By visualizing tasks as nodes and dependencies as links, users can interactively organize their mental models. This project also serves as a proving ground for **PWA offline capabilities** and **complex DOM interaction**.

## Key Features
- **Node-Link Visualization**: Interactive graph where tasks are nodes and dependencies are lines.
- **Offline First (PWA)**: Works completely without internet using Service Workers.
- **Drag-and-Drop**: Intuitive physics-based or manual positioning of task nodes.
- **Local Persistence**: Autosaves state to `localStorage` so data is never lost.

## Tech Stack
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?logo=pwa&logoColor=white)
![D3.js](https://img.shields.io/badge/D3.js-F9A03C?logo=d3.js&logoColor=white)

- **Vanilla JS**: Core application logic.
- **D3.js / Canvas**: Used for rendering the interactive graph structure.
- **Service Worker**: Cache strategy for offline loading.

## How I Built This / Challenges

### Graph Serialization
Saving the graph state was tricky because circular dependencies could break `JSON.stringify`. I had to implement a normalization layer that converts the D3 object graph into a flat ID-based structure for storage, and rehydrates it on load.

### Touch vs Mouse Events
Implementing the drag-and-drop logic to work seamlessly on both desktop mice and mobile touch screens required unified event point handling and careful prevention of the default "scroll" behavior during drag operations.

### Service Worker Caching
Ensuring the app updates correctly when I push code changes while keeping it offline-capable involved a precise "Cache First, Network Fallback" strategy with versioned cache names.

## Quick Start

### Prerequisites
- Modern Browser

### Installation & Run
```bash
# Clone the repository
git clone https://github.com/yourusername/antigravity-opencode.git
cd 03-task-graph

# Start the application
# (Must be served via HTTP, not file:// protocol for PWA features)
npx http-server
```

### Usage
1. Open `http://localhost:8080`.
2. Double click blank space to add a Task Node.
3. Drag from one node to another to create a dependency link.
4. Refresh the page to verify persistence.

## Project Structure
```
03-task-graph/
├── index.html
├── style.css
├── app.js
└── sw.js
```

## Contributing
Feel free to fork and add features like "Groups" or "Color Coded Tags".

---