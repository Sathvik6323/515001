/*
 * Ask 515001 - floating chat widget for 515001.com
 * Self-contained vanilla JS (no libraries). Its styles live in the
 * "CHAT WIDGET" section at the end of css/style.css.
 *
 * The markup is injected from here, so the only change a page needs is the
 * <script src="js/chat-widget.js" defer></script> tag before </body>.
 */
(function () {
    'use strict';

    /* ------------------------------------------------------------------
     * INTEGRATION POINT
     * Paste the deployed Worker URL below to go live. While it is empty the
     * widget runs in preview mode: every message gets STATIC_REPLY, so the UI
     * degrades gracefully on the static site.
     *
     * Contract (see worker/index.js):
     *   POST CHAT_ENDPOINT   { message: string,
     *                          history: [{ role: 'user' | 'assistant', content }] }
     *   -> 200               { reply: string }
     *   any other status, network failure or timeout is shown as an error bubble
     * ------------------------------------------------------------------ */
    const CHAT_ENDPOINT = 'https://chat-515001.wallet-aware.workers.dev'; // filled in after the Worker is deployed
    const HISTORY_LIMIT = 6;       // prior turns sent with each request
    const REQUEST_TIMEOUT = 20000; // ms to wait for a reply before giving up
    const PREVIEW_DELAY = 600;     // ms of "typing" shown in preview mode

    const WELCOME_MESSAGE = 'Hi! Ask me anything about Anantapur.';
    const STATIC_REPLY = "Thanks for asking! I'm not live yet, so I can't answer questions about Anantapur at the moment. Please check back soon.";
    const ERROR_REPLY = "Sorry, I couldn't reach the assistant right now. Please try again in a moment.";

    // Line icons (24x24 grid), coloured and sized from CSS.
    const ICONS = {
        chat: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
        close: '<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        send: '<svg viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
        spark: '<svg viewBox="0 0 24 24"><path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"/></svg>',
        alert: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
    };

    // Never mount the widget twice.
    if (document.getElementById('chatWidget')) return;

    /* ---------------- Markup ---------------- */
    const root = document.createElement('div');
    root.className = 'cw';
    root.id = 'chatWidget';
    root.innerHTML = `
        <div class="cw-backdrop"></div>
        <section class="cw-panel" id="chatPanel" role="dialog" aria-label="Ask 515001">
            <header class="cw-header">
                <span class="cw-avatar" aria-hidden="true">${ICONS.spark}</span>
                <div class="cw-heading">
                    <div class="cw-title">Ask 515001</div>
                    <div class="cw-subtitle">Anantapur assistant</div>
                </div>
                <button type="button" class="cw-close" aria-label="Close chat">${ICONS.close}</button>
            </header>
            <div class="cw-log" role="log" aria-live="polite" aria-label="Conversation"></div>
            <form class="cw-composer" autocomplete="off">
                <div class="cw-field">
                    <textarea class="cw-input" rows="1" maxlength="600" enterkeyhint="send"
                        aria-label="Type your message" placeholder="Ask about Anantapur..."></textarea>
                </div>
                <button type="submit" class="cw-send" aria-label="Send message" disabled>${ICONS.send}</button>
            </form>
        </section>
        <button type="button" class="cw-bubble" aria-label="Open chat" aria-haspopup="dialog"
            aria-expanded="false" aria-controls="chatPanel">
            <span class="cw-icon cw-icon--chat">${ICONS.chat}</span>
            <span class="cw-icon cw-icon--close">${ICONS.close}</span>
            <span class="cw-nudge" aria-hidden="true"></span>
        </button>`;
    document.body.appendChild(root);

    const q = (selector) => root.querySelector(selector);
    const bubble = q('.cw-bubble');
    const panel = q('.cw-panel');
    const backdrop = q('.cw-backdrop');
    const closeBtn = q('.cw-close');
    const log = q('.cw-log');
    const form = q('.cw-composer');
    const input = q('.cw-input');
    const sendBtn = q('.cw-send');
    const sheetQuery = window.matchMedia('(max-width: 480px)'); // phone = bottom sheet

    /* ---------------- State ---------------- */
    const history = [];      // completed turns: { role, content }
    let busy = false;        // a reply is being awaited
    let welcomed = false;    // welcome message already shown
    const isOpen = () => root.classList.contains('is-open');

    /* ---------------- Rendering ---------------- */
    function scrollToEnd() {
        log.scrollTop = log.scrollHeight;
    }

    // role: 'user' | 'bot'. Text is always set with textContent, never HTML.
    function addMessage(role, text, isError) {
        const row = document.createElement('div');
        row.className = 'cw-row cw-row--' + role + (isError ? ' cw-row--error' : '');
        if (role !== 'user') {
            row.innerHTML = `<span class="cw-mini" aria-hidden="true">${ICONS.spark}</span>`;
        }
        const message = document.createElement('div');
        message.className = 'cw-msg';
        const paragraph = document.createElement('p');
        if (isError) paragraph.innerHTML = ICONS.alert;
        paragraph.appendChild(document.createTextNode(text));
        message.appendChild(paragraph);
        row.appendChild(message);
        log.appendChild(row);
        scrollToEnd();
        return row;
    }

    function showTyping() {
        const row = document.createElement('div');
        row.className = 'cw-row cw-row--bot';
        row.innerHTML = `
            <span class="cw-mini" aria-hidden="true">${ICONS.spark}</span>
            <div class="cw-msg cw-msg--typing">
                <span class="cw-dots" aria-hidden="true"><span></span><span></span><span></span></span>
                <span class="cw-sr">Assistant is typing</span>
            </div>`;
        log.appendChild(row);
        scrollToEnd();
        return row;
    }

    /* ---------------- Network ---------------- */
    async function requestReply(message) {
        if (!CHAT_ENDPOINT) {
            // Preview mode: no backend yet. Pause briefly so the typing dots are seen.
            await new Promise((resolve) => setTimeout(resolve, PREVIEW_DELAY));
            return STATIC_REPLY;
        }
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
        try {
            const response = await fetch(CHAT_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message, history: history.slice(-HISTORY_LIMIT) }),
                signal: controller.signal
            });
            if (!response.ok) throw new Error('Chat endpoint returned HTTP ' + response.status);
            const data = await response.json();
            if (typeof data.reply !== 'string' || !data.reply.trim()) {
                throw new Error('Chat endpoint sent no reply');
            }
            return data.reply.trim();
        } finally {
            clearTimeout(timer);
        }
    }

    /* ---------------- Conversation ---------------- */
    async function sendMessage() {
        const text = input.value.trim();
        if (!text || busy) return;

        busy = true;
        addMessage('user', text);
        input.value = '';
        autosize();
        syncSendButton();
        log.setAttribute('aria-busy', 'true');

        const typing = showTyping();
        try {
            const reply = await requestReply(text);
            typing.remove();
            addMessage('bot', reply);
            // Only completed exchanges become context for the next request.
            history.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
        } catch (error) {
            typing.remove();
            addMessage('bot', ERROR_REPLY, true);
        } finally {
            busy = false;
            log.removeAttribute('aria-busy');
            syncSendButton();
            // Return to the input unless the visitor has moved on or closed the chat.
            if (isOpen() && root.contains(document.activeElement)) input.focus();
        }
    }

    /* ---------------- Open / close ---------------- */
    function setOpen(open) {
        if (open === isOpen()) return;
        root.classList.toggle('is-open', open);
        bubble.setAttribute('aria-expanded', String(open));
        bubble.setAttribute('aria-label', open ? 'Close chat' : 'Open chat');
        if (open) {
            root.classList.add('cw-has-opened'); // retires the "new" dot for good
            // On phones the sheet sits on a dimmed backdrop, so it behaves as modal.
            if (sheetQuery.matches) panel.setAttribute('aria-modal', 'true');
            else panel.removeAttribute('aria-modal');
            if (!welcomed) {
                welcomed = true;
                addMessage('bot', WELCOME_MESSAGE);
            }
            input.focus();
        } else {
            bubble.focus();
        }
    }

    /* ---------------- Input helpers ---------------- */
    function syncSendButton() {
        sendBtn.disabled = busy || input.value.trim().length === 0;
    }

    // Grow the textarea with its content, up to the CSS max-height.
    function autosize() {
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 96) + 'px';
    }

    /* ---------------- Events ---------------- */
    bubble.addEventListener('click', () => setOpen(!isOpen()));
    closeBtn.addEventListener('click', () => setOpen(false));
    backdrop.addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && isOpen()) setOpen(false);
    });
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        sendMessage();
    });
    input.addEventListener('input', () => {
        autosize();
        syncSendButton();
    });
    input.addEventListener('keydown', (event) => {
        // Enter sends, Shift+Enter adds a newline. The Enter that confirms an IME
        // composition (e.g. Telugu keyboards) must not send.
        const composing = event.isComposing || event.keyCode === 229;
        if (event.key === 'Enter' && !event.shiftKey && !composing) {
            event.preventDefault();
            sendMessage();
        }
    });
    sheetQuery.addEventListener('change', () => {
        if (!isOpen()) return;
        if (sheetQuery.matches) panel.setAttribute('aria-modal', 'true');
        else panel.removeAttribute('aria-modal');
    });
})();
