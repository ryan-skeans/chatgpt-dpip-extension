<script lang="ts">
    import { onMount, tick } from "svelte";

    interface Message {
        id: number;
        role: string | null;
        html: string;
        text: string;
    }

    let { messages = [] }: { messages: Message[] } = $props();

    let scrollContainer: HTMLDivElement;
    let autoScroll = true;

    // Detect if user has scrolled up to disable auto-scroll
    function handleScroll() {
        if (!scrollContainer) return;
        const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
        const atBottom = scrollHeight - scrollTop - clientHeight < 50;
        autoScroll = atBottom;
    }

    $effect(() => {
        // If messages change and we are in auto-scroll mode, scroll to bottom
        if (messages.length > 0 && autoScroll) {
            scrollToBottom();
        }
    });

    async function scrollToBottom() {
        await tick();
        if (scrollContainer) {
            scrollContainer.scrollTo({
                top: scrollContainer.scrollHeight,
                behavior: messages.length < 5 ? "auto" : "smooth",
            });
        }
    }

    onMount(() => {
        scrollToBottom();
    });
</script>

<div class="feed" bind:this={scrollContainer} onscroll={handleScroll}>
    {#if messages.length === 0}
        <div class="empty-state">
            <div class="logo-pulse"></div>
            <p>Waiting for ChatGPT messages...</p>
        </div>
    {:else}
        <div class="message-list">
            {#each messages as msg (msg.id)}
                <div
                    class="message-row"
                    class:user={msg.role === "user"}
                    class:assistant={msg.role === "assistant"}
                >
                    <div class="avatar" class:user-avatar={msg.role === "user"}>
                        {#if msg.role === "assistant"}
                            <svg
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                ><path d="M12 8V4H8"></path><rect
                                    width="16"
                                    height="12"
                                    x="4"
                                    y="8"
                                    rx="2"
                                ></rect><path d="M2 14h2"></path><path
                                    d="M20 14h2"
                                ></path><path d="M15 13v2"></path><path
                                    d="M9 13v2"
                                ></path></svg
                            >
                        {:else}
                            <svg
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                ><path
                                    d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"
                                ></path><circle cx="12" cy="7" r="4"
                                ></circle></svg
                            >
                        {/if}
                    </div>
                    <div class="message-bubble">
                        <div class="content">
                            {@html msg.html}
                        </div>
                    </div>
                </div>
            {/each}
        </div>
        <div class="anchor"></div>
    {/if}
</div>

<style>
    .feed {
        flex: 1;
        overflow-y: auto;
        padding: 12px 16px;
        display: flex;
        flex-direction: column;
        width: 100%;
        scrollbar-width: thin;
        scrollbar-color: rgba(255, 255, 255, 0.1) transparent;
    }

    .feed::-webkit-scrollbar {
        width: 6px;
    }

    .feed::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.1);
        border-radius: 10px;
    }

    .empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 16px;
        height: 100%;
        color: var(--text-secondary, #8e8ea0);
        font-size: 14px;
        text-align: center;
        opacity: 0.8;
    }

    .logo-pulse {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: #10a37f;
        box-shadow: 0 0 0 rgba(16, 163, 127, 0.4);
        animation: pulse 2s infinite;
    }

    @keyframes pulse {
        0% {
            transform: scale(0.95);
            box-shadow: 0 0 0 0 rgba(16, 163, 127, 0.7);
        }
        70% {
            transform: scale(1);
            box-shadow: 0 0 0 10px rgba(16, 163, 127, 0);
        }
        100% {
            transform: scale(0.95);
            box-shadow: 0 0 0 0 rgba(16, 163, 127, 0);
        }
    }

    .message-list {
        display: flex;
        flex-direction: column;
        gap: 20px;
        padding-bottom: 20px;
    }

    .message-row {
        display: flex;
        gap: 12px;
        animation: fadeIn 0.3s ease-out;
    }

    @keyframes fadeIn {
        from {
            opacity: 0;
            transform: translateY(10px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .message-row.user {
        flex-direction: row-reverse;
    }

    .avatar {
        width: 28px;
        height: 28px;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #10a37f;
        color: white;
        flex-shrink: 0;
        margin-top: 4px;
    }

    .user-avatar {
        background: #5436da;
    }

    .avatar svg {
        width: 16px;
        height: 16px;
    }

    .message-bubble {
        max-width: calc(100% - 40px);
        padding: 8px 12px;
        border-radius: 12px;
        background-color: var(--surface-primary, rgba(255, 255, 255, 0.05));
        color: var(--text-primary, #ececf1);
        word-break: break-word;
        font-size: 14px;
        line-height: 1.5;
        border: 1px solid rgba(255, 255, 255, 0.05);
    }

    .user .message-bubble {
        background-color: var(--main-surface-tertiary, #40414f);
        border-bottom-right-radius: 4px;
    }

    .assistant .message-bubble {
        background-color: transparent;
        border: none;
        padding-left: 0;
        padding-right: 0;
    }

    .content :global(p) {
        margin: 0 0 12px 0;
    }

    .content :global(p:last-child) {
        margin-bottom: 0;
    }

    .content :global(code) {
        background: rgba(0, 0, 0, 0.2);
        padding: 2px 4px;
        border-radius: 4px;
        font-family: "Fira Code", "Courier New", monospace;
        font-size: 12px;
    }

    .content :global(pre) {
        background: #0d0d0d;
        padding: 12px;
        border-radius: 8px;
        overflow-x: auto;
        margin: 12px 0;
        border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .content :global(ul),
    .content :global(ol) {
        margin: 8px 0;
        padding-left: 24px;
    }

    .content :global(li) {
        margin-bottom: 4px;
    }

    .content :global(table) {
        border-collapse: collapse;
        width: 100%;
        margin: 12px 0;
    }

    .content :global(th),
    .content :global(td) {
        border: 1px solid rgba(255, 255, 255, 0.1);
        padding: 8px;
        text-align: left;
    }

    .content :global(th) {
        background: rgba(255, 255, 255, 0.05);
    }

    .anchor {
        overflow-anchor: auto;
        height: 1px;
    }
</style>
