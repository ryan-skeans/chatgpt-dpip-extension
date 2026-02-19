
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

        console.log('[Chat Island] Connected to background.');
        triggerUpdate(); // Send initial state on connect

        port.onMessage.addListener((msg: any) => {
            console.log('[Chat Island] Received:', msg);
            // Handle requests from PiP
            if (msg.type === 'PIP_STATUS' && msg.status === 'OPEN') {
                triggerUpdate(); // Force send current state
            }
            else if (msg.type === 'INJECT_TEXT' && msg.text) {
                injectMessage(msg.text);
            }
            else if (msg.type === 'OPEN_PIP') {
                launchPiP();
            }
        });

    } catch (err) {
        console.error('[Chat Island] Connection failed:', err);
    }
}

// --- PiP Launcher ---
let pipWindow: Window | null = null;

async function launchPiP() {
    if (pipWindow) {
        // Already open, focus it? 
        // DPiP doesn't have a direct focus() API that works reliably if minimized, but let's try.
        // Or if it's closed but variable not cleared?
        if (pipWindow.closed) {
            pipWindow = null;
        } else {
            console.log('[Chat Island] PiP already open, focusing.');
            pipWindow.focus();
            return;
        }
    }

    // @ts-ignore - documentPictureInPicture is new
    if (!window.documentPictureInPicture) {
        alert('Document Picture-in-Picture API is not supported in this browser.');
        return;
    }

    try {
        // @ts-ignore
        pipWindow = await window.documentPictureInPicture.requestWindow({
            width: 400,
            height: 600,
            disallowReturnToOpener: true
        });

        if (!pipWindow) return;

        // Setup PiP Window
        // 1. Title
        pipWindow.document.title = "Chat Island";

        // 2. Initial Styles / Theme
        const theme = scrapeTheme();
        Object.entries(theme).forEach(([key, val]) => {
            pipWindow!.document.documentElement.style.setProperty(key, val);
        });

        // 3. App Container (for Svelte)
        const appDiv = pipWindow.document.createElement('div');
        appDiv.id = 'app';
        appDiv.textContent = 'Chat Island Active...';
        appDiv.style.padding = '1rem';
        appDiv.style.fontFamily = 'sans-serif';
        appDiv.style.color = 'var(--text-primary, #CSSText)';
        appDiv.style.background = 'var(--main-surface-primary, #CSSBg)';

        pipWindow.document.body.append(appDiv);

        // 4. Stylesheets (Copy from parent)
        // This is crucial for matching ChatGPT look.
        // We'll copy <style> and <link rel="stylesheet">
        // But be careful about relative paths.
        Array.from(document.styleSheets).forEach((styleSheet) => {
            try {
                if (styleSheet.href) {
                    const link = pipWindow!.document.createElement('link');
                    link.rel = 'stylesheet';
                    link.href = styleSheet.href;
                    pipWindow!.document.head.appendChild(link);
                } else if (styleSheet.cssRules) {
                    const style = pipWindow!.document.createElement('style');
                    Array.from(styleSheet.cssRules).forEach(rule => {
                        style.textContent += rule.cssText;
                    });
                    pipWindow!.document.head.appendChild(style);
                }
            } catch (e) {
                // Accessing cross-origin stylesheets might fail
                console.warn('[Chat Island] Failed to copy stylesheet:', e);
            }
        });

        // 5. Cleanup on close
        pipWindow.addEventListener('pagehide', () => {
            console.log('[Chat Island] PiP window closed.');
            pipWindow = null;
            // Notify background? The port might handle this via disconnect, 
            // but if we had a dedicated port from PiP window itself (which we don't really, 
            // we reuse the content script connection essentially, or rather the PiP *is* part of content script context).
            // Wait, Background.ts has `handlePipConnection`.
            // If the PiP window runs its own script that connects to background, that's one thing.
            // But if `content.ts` manages it, we don't strictly need a separate port *unless* the PiP window runs a separate script.
            // PRD says: "PiP Window (Client/View) ... Svelte 5".
            // Svelte app usually runs in the context of where it's mounted. 
            // If mounted by content script into PiP window, it runs in content script context.
            // So `port` usage in `handlePipConnection` might be for if we loaded a separate HTML file.
            // BUT, since we are doing `requestWindow`, we are in the SAME context.
            // So `handlePipConnection` in background.ts might be redundant/unused if we just use `contentPort` for everything?
            // Or maybe we treat the Svelte app as a "logical" separate entity.
            // For now, simply clearing the variable is enough.
        });

        console.log('[Chat Island] PiP window launched successfully.');

    } catch (err) {
        console.error('[Chat Island] Failed to launch PiP:', err);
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
