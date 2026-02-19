<script lang="ts">
    import { onMount, tick } from "svelte";

    // Basic state for the shell
    let isConnected = $state(true);
    let statusMessage = $state("Chat Island Initialized");

    // Placeholder for future connection logic
    $effect(() => {
        // In future tasks, we will listen to chrome.runtime.onMessage here
        console.log("Chat Island mounted with status:", statusMessage);
    });
</script>

<div class="layout">
    <header class="header">
        <div class="status-indicator" class:connected={isConnected}></div>
        <div class="title-area">
            <h1>Chat Island</h1>
            <span class="status-text">{statusMessage}</span>
        </div>
    </header>

    <main class="chat-feed-container">
        <div class="message-placeholder">
            <p>Waiting for messages...</p>
            <small>(Chat feed will be implemented in T10)</small>
        </div>
    </main>

    <footer class="input-area-container">
        <div class="input-placeholder">Type a message to ChatGPT...</div>
    </footer>
</div>

<style>
    :global(body) {
        margin: 0;
        padding: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
            Oxygen, Ubuntu, Cantarell, "Open Sans", "Helvetica Neue", sans-serif;
        background-color: var(--main-surface-primary, #343541);
        color: var(--text-primary, #ececf1);
        height: 100vh;
        width: 100vw;
        overflow: hidden;
    }

    .layout {
        display: flex;
        flex-direction: column;
        height: 100%;
        width: 100%;
    }

    .header {
        display: flex;
        align-items: center;
        padding: 12px 16px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(52, 53, 65, 0.95);
        backdrop-filter: blur(10px);
        -webkit-app-region: drag; /* Allow dragging the window by header if supported */
        user-select: none;
        height: 50px;
        box-sizing: border-box;
    }

    .status-indicator {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background-color: #ef4444; /* red */
        margin-right: 12px;
        transition: background-color 0.3s ease;
    }

    .status-indicator.connected {
        background-color: #10a37f; /* ChatGPT green */
        box-shadow: 0 0 8px rgba(16, 163, 127, 0.4);
    }

    .title-area {
        display: flex;
        flex-direction: column;
        justify-content: center;
    }

    h1 {
        font-size: 14px;
        margin: 0;
        font-weight: 600;
        line-height: 1.2;
        color: #fff;
    }

    .status-text {
        font-size: 10px; /* Tiny subtext */
        color: rgba(255, 255, 255, 0.5);
        line-height: 1.2;
    }

    /* Chat Feed Area */
    .chat-feed-container {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        background-color: var(--main-surface-primary, #343541); /* Fallback */
    }

    .message-placeholder {
        text-align: center;
        color: rgba(255, 255, 255, 0.4);
    }

    .message-placeholder p {
        margin: 0 0 8px 0;
        font-size: 14px;
    }

    .message-placeholder small {
        font-size: 11px;
        color: rgba(255, 255, 255, 0.25);
    }

    /* Input Area */
    .input-area-container {
        padding: 16px;
        border-top: 1px solid rgba(255, 255, 255, 0.1);
        background-color: var(--main-surface-primary, #343541);
    }

    .input-placeholder {
        width: 100%;
        height: 44px;
        background-color: #40414f;
        border-radius: 6px;
        padding: 0 12px;
        display: flex;
        align-items: center;
        color: #8e8ea0;
        font-size: 14px;
        cursor: text;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.1);
    }
</style>
