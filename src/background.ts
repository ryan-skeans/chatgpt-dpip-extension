// src/background.ts
console.log('[Background] Service worker started.');

// Store active ports
let contentPort: chrome.runtime.Port | null = null;
let pipPort: chrome.runtime.Port | null = null;

// Constants for port names usually shared, but defined here for now
const PORT_CONTENT = 'content-script';
const PORT_PIP = 'pip-window';

chrome.runtime.onConnect.addListener((port) => {
    console.log(`[Background] Connected: ${port.name}`);

    if (port.name === PORT_CONTENT) {
        handleContentConnection(port);
    } else if (port.name === PORT_PIP) {
        handlePipConnection(port);
    } else {
        console.warn(`[Background] Unknown port connection: ${port.name}`);
        port.disconnect();
    }
});

function handleContentConnection(port: chrome.runtime.Port) {
    // If there's an existing content port, disconnect it (assuming only one ChatGPT tab active for now as per v1 scope)
    // Actually, user might have multiple tabs open. PRD says "Only one PiP window can be active".
    // But multiple ChatGPT tabs could exist. The PiP window should probably attach to the *most recent* or *active* one?
    // For now, let's just overwrite the reference. The old one might still be open but we lose the handle to it for PiP purposes.
    // Or better: validize if we should disconnect the old one.
    // PRD F5.1: "If main tab closes...".

    if (contentPort) {
        console.log('[Background] Replacing existing content port');
        try {
            // Optional: tell old content script it's being detached?
            contentPort.postMessage({ type: 'DETACHED' });
        } catch (e) {
            // Ignore
        }
        // We don't forcibly disconnect the port from our side, just drop reference, 
        // unless we want to enforce "one active controller".
        // Let's drop reference.
    }

    contentPort = port;

    // Notify PiP that content is connected
    if (pipPort) {
        pipPort.postMessage({ type: 'STATUS_UPDATE', status: 'CONNECTED' });
    }

    port.onMessage.addListener((msg) => {
        console.log('[Background] Msg from Content:', msg);
        // Forward to PiP
        if (pipPort) {
            pipPort.postMessage(msg);
        } else {
            console.log('[Background] PiP port not open, dropping message');
        }
    });

    port.onDisconnect.addListener(() => {
        console.log('[Background] Content port disconnected');
        contentPort = null;
        // Notify PiP
        if (pipPort) {
            pipPort.postMessage({ type: 'STATUS_UPDATE', status: 'DISCONNECTED' }); // Zombie state trigger
        }
    });
}

function handlePipConnection(port: chrome.runtime.Port) {
    if (pipPort) {
        console.log('[Background] Replacing existing PiP port (should not happen often explicitly)');
        pipPort.disconnect(); // Only one PiP window allowed
    }

    pipPort = port;

    // Notify Content that PiP is connected
    if (contentPort) {
        contentPort.postMessage({ type: 'PIP_STATUS', status: 'OPEN' });
        // Also tell PiP we are ready/connected if content is already there
        pipPort.postMessage({ type: 'STATUS_UPDATE', status: 'CONNECTED' });
    } else {
        // Tell PiP we are waiting for content
        pipPort.postMessage({ type: 'STATUS_UPDATE', status: 'WAITING_FOR_CONTENT' });
    }

    port.onMessage.addListener((msg) => {
        console.log('[Background] Msg from PiP:', msg);
        // Forward to Content
        if (contentPort) {
            contentPort.postMessage(msg);
        } else {
            console.log('[Background] Content port not open, dropping message');
            // Maybe notify PiP that send failed?
            port.postMessage({ type: 'ERROR', message: 'No active ChatGPT tab found' });
        }
    });

    port.onDisconnect.addListener(() => {
        console.log('[Background] PiP port disconnected');
        pipPort = null;
        // Notify Content
        if (contentPort) {
            contentPort.postMessage({ type: 'PIP_STATUS', status: 'CLOSED' });
        }
    });
}

// Global action click listener
chrome.action.onClicked.addListener((tab) => {
    if (!tab.id) return;
    console.log('[Background] Action clicked, attempting to open PiP');

    if (contentPort) {
        contentPort.postMessage({ type: 'OPEN_PIP' });
    } else {
        console.warn('[Background] No content script connected to receive OPEN_PIP');
    }
});
