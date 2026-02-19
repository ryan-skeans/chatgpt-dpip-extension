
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
            // Handle requests from PiP
            if (msg.type === 'PIP_STATUS' && msg.status === 'OPEN') {
                triggerUpdate(); // Force send current state
            }
            else if (msg.type === 'INJECT_TEXT' && msg.text) {
                injectMessage(msg.text);
            }
        });

        console.log('[Chat Island] Connected to background.');
        triggerUpdate(); // Send initial state on connect
    } catch (err) {
        console.error('[Chat Island] Connection failed:', err);
    }
}

// --- React Bridge (Input Injection) ---
function injectMessage(text: string) {
    const textarea = document.querySelector('#prompt-textarea') as HTMLTextAreaElement;
    if (!textarea) {
        console.warn('[Chat Island] Textarea #prompt-textarea not found. Cannot inject message.');
        return;
    }

    // React Setter Bypass
    // React overrides the native value setter, so we must call the original one from the prototype
    // to ensure React detects the change and updates the component state.
    const nativeTextAreaValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;

    if (nativeTextAreaValueSetter) {
        nativeTextAreaValueSetter.call(textarea, text);
    } else {
        // Fallback for non-React pages or if descriptor is missing
        textarea.value = text;
    }

    // Trigger React's change listener
    const inputEvent = new Event('input', { bubbles: true });
    textarea.dispatchEvent(inputEvent);

    // Simulate Enter key to submit
    // We defer slightly to ensure the React state has propagated
    setTimeout(() => {
        const enterEvent = new KeyboardEvent('keydown', {
            bubbles: true,
            cancelable: true,
            key: 'Enter',
            code: 'Enter',
            keyCode: 13,
            shiftKey: false,
            ctrlKey: false,
            metaKey: false
        });
        textarea.dispatchEvent(enterEvent);
    }, 50); // 50ms delay usually sufficient for React state propagation
}

// --- Scraper Engine ---
function scrapeChat() {
    // Strategy: Look for data-message-author-role attributes
    // This is the most stable attribute in ChatGPT's current DOM
    const messageNodes = document.querySelectorAll('[data-message-author-role]');

    if (messageNodes.length === 0) {
        return [];
    }

    const messages = Array.from(messageNodes).map((node, index) => {
        // Structure is usually: 
        // div[data-message-author-role]
        //   > .relative > ... > .markdown (for assistant) or valid text container

        // For simplicity in v1, we grab the innerHTML of the node.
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

function scrapeTheme() {
    const theme: Record<string, string> = {};
    try {
        // Modern Chrome API to get all computed styles including custom properties
        // @ts-ignore - computedStyleMap might not be in generic TS types yet
        if (document.documentElement.computedStyleMap) {
            // @ts-ignore
            const styles = document.documentElement.computedStyleMap();
            for (const [prop, val] of styles) {
                if (prop.startsWith('--')) {
                    // val is a CSSStyleValue, we need the string
                    theme[prop] = val.toString().trim();
                }
            }
        } else {
            // Fallback for older environments (unlikely in MV3 Chrome)
            // We would have to traverse styleSheets or use a predefined list.
            // For now, let's just grab a few common ones manually if API fails.
            const style = getComputedStyle(document.documentElement);
            const commonVars = ['--text-primary', '--surface-primary', '--main-surface-primary', '--bg-primary'];
            commonVars.forEach(v => {
                theme[v] = style.getPropertyValue(v).trim();
            });
        }
    } catch (e) {
        console.warn('[Chat Island] Theme scraping failed:', e);
    }
    return theme;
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
    const theme = scrapeTheme();

    // Payload
    const payload = {
        type: 'CHAT_DATA',
        timestamp: Date.now(),
        messages: messages,
        theme: theme
    };

    try {
        port.postMessage(payload);
    } catch (e) {
        console.warn('[Chat Island] Handle disconnect during send');
    }

}, DEBOUNCE_MS);


// --- Observation ---
function startObservation() {
    // 1. Chat Content Observer
    const chatTarget = document.querySelector('main') || document.body;
    console.log('[Chat Island] Starting chat observer on:', chatTarget.tagName);

    observer = new MutationObserver((mutations) => {
        triggerUpdate();
    });

    observer.observe(chatTarget, MUTATION_CONFIG);

    // 2. Theme Observer
    // ChatGPT usually toggles class="dark" on <html> or <body>
    const themeObserver = new MutationObserver((mutations) => {
        console.log('[Chat Island] Theme change helper detected.');
        triggerUpdate();
    });

    themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'style', 'data-theme']
    });
}

// --- Initialization ---
function init() {
    connectToBackground();
    startObservation();

    // Periodic check in case mutation observer misses something or extensive DOM replacement
    setInterval(() => {
        // Keep-alive check could go here
    }, 5000);
}

// Run
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
