# Chat Island — Product Requirements Document

## 1. Overview

**Chat Island** is a Chrome Extension that uses the **Document Picture-in-Picture (DPiP) API** to create a floating, always-on-top mini-window for ChatGPT. Users can continue chatting with ChatGPT while working in other tabs or applications, without losing context or needing to tab-switch.

### Architecture: "Remote Control" Pattern

| Layer | Role | Tech |
|---|---|---|
| **Main Tab** (Server/Model) | Maintains the live ChatGPT session, React state, and all business logic | Content Script (vanilla JS) |
| **PiP Window** (Client/View) | Lightweight shell that mirrors the chat feed and captures user input | Svelte 5 |
| **Background** (Hub) | Relays messages between content script and PiP window via long-lived ports | Service Worker |

> [!IMPORTANT]
> DOM reparenting is **forbidden**. It breaks React's virtual DOM reconciliation. All data flows through `chrome.runtime` ports as serialized messages.

---

## 2. Features

### F1 — PiP Window Launch

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| F1.1 | Extension icon click opens a Document PiP window | PiP window appears as always-on-top overlay |
| F1.2 | Only one PiP window can be active at a time | Clicking icon again focuses existing window |
| F1.3 | PiP window is resizable with sensible defaults | Default: 400×600px, min: 300×400px |

### F2 — Chat Feed Mirroring

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| F2.1 | All new assistant messages stream into PiP in real-time | Token-by-token rendering matches main tab within ~50ms |
| F2.2 | User messages also appear in PiP feed | Sent messages display immediately on submit |
| F2.3 | Conversation history loads on PiP open | Last N messages visible on launch |
| F2.4 | MutationObserver batches tokens with debouncing | No CPU spikes during fast streaming (< 5% CPU) |

### F3 — Input & Submit

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| F3.1 | Text input in PiP submits to ChatGPT in main tab | Message appears in ChatGPT and response streams back |
| F3.2 | `Enter` = Submit, `Shift+Enter` = Newline | Matches ChatGPT's native keyboard behavior |
| F3.3 | React bypass injection via `HTMLTextAreaElement.prototype.value.set` | Text appears in React's controlled input without breaking state |

### F4 — Theme Sync

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| F4.1 | Scrape CSS variables from ChatGPT body | Variables like `--main-surface-primary` are extracted |
| F4.2 | Inject variables as inline styles on PiP root | PiP visually matches ChatGPT's current theme |
| F4.3 | Detect theme changes and re-sync | Switching dark↔light in ChatGPT updates PiP within 1s |

### F5 — Lifecycle / Zombie State

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| F5.1 | If main tab closes, PiP enters "Zombie" state | Grey overlay with "Connection Lost" message |
| F5.2 | Zombie state shows "Reconnect" button | Clicking opens a new ChatGPT tab and re-establishes connection |
| F5.3 | If PiP is closed, content script cleans up gracefully | No orphaned observers or ports |

### F6 — Extension Infrastructure

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| F6.1 | Manifest V3 compliant | Passes `chrome://extensions` lint with no errors |
| F6.2 | All logic bundled locally (CSP compliant) | No remote code, no `eval`, no inline scripts |
| F6.3 | Background service worker handles port relay | Ports survive across content script ↔ PiP boundary |
| F6.4 | Memory footprint of PiP window < 35MB | Measured via Chrome Task Manager |

---

## 3. Task Breakdown

### Sprint 1 — Foundation

| Task | Deps | Est |
|---|---|---|
| T1: Scaffold Vite + Svelte 5 project | — | 1h |
| T2: Configure multi-entry `vite.config.ts` | T1 | 1h |
| T3: Write `manifest.json` (MV3) | T1 | 30m |
| T4: Background service worker (port hub) | T3 | 2h |

### Sprint 2 — Content Script (Server)

| Task | Deps | Est |
|---|---|---|
| T5: MutationObserver engine + debounce | T4 | 3h |
| T6: React bridge (textarea value injection) | T4 | 2h |
| T7: CSS variable scraper | T4 | 1h |
| T8: DPiP window launcher | T4 | 2h |

### Sprint 3 — PiP Window (Client)

| Task | Deps | Est |
|---|---|---|
| T9: Svelte 5 app shell | T2 | 2h |
| T10: Chat feed component (streaming) | T5, T9 | 3h |
| T11: Input component + keyboard logic | T6, T9 | 2h |
| T12: Theme injection + sync | T7, T9 | 1h |
| T13: Zombie state UI | T9 | 1h |

### Sprint 4 — Integration

| Task | Deps | Est |
|---|---|---|
| T14: End-to-end message flow | T10, T11 | 3h |
| T15: Lifecycle edge cases | T13, T14 | 2h |
| T16: Memory profiling & optimization | T14 | 2h |

---

## 4. Out of Scope (v1)

- Multi-conversation support (switching between chats)
- File/image upload through PiP
- Voice input
- ChatGPT Plus/Teams-specific features
- Firefox/Safari support
- Extension options page
