
// src/content.ts

console.log('[Chat Island] Content script initialized.');

// --- Configuration ---
const PORT_NAME = 'content-script';
const DEBOUNCE_MS = 50;
const MUTATION_CONFIG = {
    childList: true,
    subtree: true,
    characterData: true
};

// --- State ---
let port: chrome.runtime.Port | null = null;
let observer: MutationObserver | null = null;
let lastMessageCount = 0;

// --- Port Connection ---
function connectToBackground() {
    try {
        port = chrome.runtime.connect({ name: PORT_NAME });

        port.onDisconnect.addListener(() => {
            console.log('[Chat Island] Disconnected from background. Reconnecting in 1s...');
            port = null;
            setTimeout(connectToBackground, 1000);
        });

        port.onMessage.addListener((msg: any) => {
            console.log('[Chat Island] Received:', msg);
            // Handle requests from PiP (e.g. requesting initial state)
            if (msg.type === 'PIP_STATUS' && msg.status === 'OPEN') {
                triggerUpdate(); // Force send current state
            }
        });

        console.log('[Chat Island] Connected to background.');
        triggerUpdate(); // Send initial state on connect
    } catch (err) {
        console.error('[Chat Island] Connection failed:', err);
    }
}

// --- Scraper Engine ---
function scrapeChat() {
    // Strategy: Look for data-message-author-role attributes
    // This is the most stable attribute in ChatGPT's current DOM
    const messageNodes = document.querySelectorAll('[data-message-author-role]');

    if (messageNodes.length === 0) {
        // Fallback or loading state
        return [];
    }

    const messages = Array.from(messageNodes).map((node, index) => {
        // We capture the HTML to preserve formatting (code blocks, bold, etc.)
        // In the PiP, we will need to sanitize this before rendering.
        // We only take the inner content responsible for the message text.

        // Structure is usually: 
        // div[data-message-author-role]
        //   > .relative > ... > .markdown (for assistant) or valid text container

        // For simplicity in v1, we grab the innerHTML of the node.
        // T16 (Optimization) can refine this selector to reduce noise.
        const role = node.getAttribute('data-message-author-role');
        const htmlContent = node.innerHTML;
        const textContent = node.textContent || '';

        return {
            id: index, // Simple index-based ID for now
            role: role,
            html: htmlContent,
            text: textContent
        };
    });

    return messages;
}

// --- Debouncer ---
function debounce(func: Function, wait: number) {
    let timeout: any;
    return function (this: any, ...args: any[]) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

// --- Update Logic ---
const triggerUpdate = debounce(() => {
    if (!port) return;

    const messages = scrapeChat();
    // Optimization: check if meaningful change occurred? 
    // For now, simple length check or always send for streaming updates.
    // Since streaming changes the content of the last message, we must send even if length is same.

    // Payload
    const payload = {
        type: 'CHAT_DATA',
        timestamp: Date.now(),
        messages: messages
    };

    try {
        port.postMessage(payload);
    } catch (e) {
        console.warn('[Chat Island] Handle disconnect during send');
    }

}, DEBOUNCE_MS);

// --- Observation ---
function startObservation() {
    // We prefer to observe the main chat container to reduce noise
    // But 'main' might not exist immediately on document_end if loading.
    const target = document.querySelector('main') || document.body;

    console.log('[Chat Island] Starting observer on:', target.tagName);

    observer = new MutationObserver((mutations) => {
        // We could filter mutations here, but debounce handles the rate limit.
        triggerUpdate();
    });

    observer.observe(target, MUTATION_CONFIG);

    // Watch for 'main' appearing if we attached to body initially?
    // For simplicity, body observation covers everything but is noisier.
    // If performance is an issue, we can refine the target later.
}

// --- Initialization ---
function init() {
    connectToBackground();
    startObservation();

    // Also periodic check in case mutation observer misses something or extensive DOM replacement
    setInterval(() => {
        // Keep-alive or sync check?
        // Maybe overkill for T5, but ensures "connection" feels alive.
    }, 5000);
}

// Run
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
