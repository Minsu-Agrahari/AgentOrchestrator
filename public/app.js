const form = document.querySelector('#chat-form');
const input = document.querySelector('#question');
const sendButton = document.querySelector('#send-button');
const welcome = document.querySelector('#welcome');
const conversation = document.querySelector('#conversation');
const currentQuestion = document.querySelector('#current-question');
const chatScroll = document.querySelector('#chat-scroll');
const resultGrid = document.querySelector('#result-grid');
const flowLines = document.querySelector('#flow-lines');
const newChatButton = document.querySelector('#new-chat');
const themeToggle = document.querySelector('#theme-toggle');
const themeLabel = document.querySelector('#theme-label');
const themeColor = document.querySelector('meta[name="theme-color"]');
const outputPanels = {
    judge: {
        content: document.querySelector('#judge-output'),
        model: document.querySelector('#judge-model'),
        element: document.querySelector('#judge-panel')
    },
    openAI: {
        content: document.querySelector('#openai-output'),
        model: document.querySelector('#openai-model'),
        element: document.querySelector('#openai-panel')
    },
    gemini: {
        content: document.querySelector('#gemini-output'),
        model: document.querySelector('#gemini-model'),
        element: document.querySelector('#gemini-panel')
    },
    claude: {
        content: document.querySelector('#claude-output'),
        model: document.querySelector('#claude-model'),
        element: document.querySelector('#claude-panel')
    }
};
const flowPaths = {
    openAI: document.querySelector('#flow-openai'),
    gemini: document.querySelector('#flow-gemini'),
    claude: document.querySelector('#flow-claude')
};
const providerKeys = new Set(['openAI', 'gemini', 'claude']);

let isSending = false;

function setTheme(theme) {
    const isLight = theme === 'light';
    document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
    themeLabel.textContent = isLight ? 'Dark mode' : 'Day mode';
    themeToggle.setAttribute('aria-label', `Switch to ${isLight ? 'dark' : 'day'} mode`);
    themeToggle.setAttribute('title', `Switch to ${isLight ? 'dark' : 'day'} mode`);
    themeToggle.setAttribute('aria-pressed', String(isLight));
    themeColor.setAttribute('content', isLight ? '#f5f6f8' : '#0f1218');
}

let savedTheme = 'dark';
try {
    savedTheme = localStorage.getItem('agent-orchestrator-theme') || 'dark';
} catch (error) {
    console.error('Unable to read the saved theme preference:', error);
}
setTheme(savedTheme);

themeToggle.addEventListener('click', () => {
    const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    try {
        localStorage.setItem('agent-orchestrator-theme', nextTheme);
    } catch (error) {
        console.error('Unable to save the theme preference:', error);
    }
});

function scrollToLatest() {
    chatScroll.scrollTo({ top: chatScroll.scrollHeight, behavior: 'smooth' });
}

function setPanelContent(panel, text, state = '') {
    panel.content.textContent = text;
    panel.content.classList.toggle('is-loading', state === 'loading');
    panel.content.classList.toggle('is-error', state === 'error');
}

function drawFlowLines(animate) {
    const gridRect = resultGrid.getBoundingClientRect();
    const judgeRect = outputPanels.judge.element.getBoundingClientRect();
    if (!gridRect.width || !gridRect.height) return;

    flowLines.setAttribute('viewBox', `0 0 ${gridRect.width} ${gridRect.height}`);
    flowLines.setAttribute('preserveAspectRatio', 'none');

    for (const provider of ['openAI', 'gemini', 'claude']) {
        const sourceRect = outputPanels[provider].element.getBoundingClientRect();
        const startX = sourceRect.left - gridRect.left;
        const startY = sourceRect.top + sourceRect.height / 2 - gridRect.top;
        const endX = judgeRect.right - gridRect.left;
        const endY = judgeRect.top + judgeRect.height / 2 - gridRect.top;
        const curve = Math.max(12, (startX - endX) * 0.45);
        const path = flowPaths[provider];

        path.setAttribute('d', `M ${startX} ${startY} C ${startX - curve} ${startY}, ${endX + curve} ${endY}, ${endX} ${endY}`);
        const pathLength = path.getTotalLength();
        path.style.strokeDasharray = `${pathLength}`;
        path.style.strokeDashoffset = animate ? `${pathLength}` : '0';
    }

    resultGrid.classList.remove('flow-active');
    if (animate) {
        void resultGrid.offsetWidth;
        resultGrid.classList.add('flow-active');
    }
}

async function consumeEventStream(response, onEvent) {
    if (!response.body) {
        throw new Error('The server did not start a response stream. Restart npm start and try again.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    async function dispatchFrame(frame) {
        const data = frame.split(/\r?\n/)
            .filter(line => line.startsWith('data:'))
            .map(line => line.slice(5).trimStart())
            .join('\n');
        if (!data) return;

        let event;
        try {
            event = JSON.parse(data);
        } catch {
            throw new Error('The server sent an invalid streaming response.');
        }
        await onEvent(event);
    }

    try {
        while (true) {
            const { value, done } = await reader.read();
            buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
            let frameEnd = buffer.indexOf('\n\n');
            while (frameEnd !== -1) {
                const frame = buffer.slice(0, frameEnd);
                buffer = buffer.slice(frameEnd + 2);
                await dispatchFrame(frame);
                frameEnd = buffer.indexOf('\n\n');
            }
            if (done) break;
        }
        if (buffer.trim()) {
            await dispatchFrame(buffer);
        }
    } finally {
        reader.releaseLock();
    }
}

function setSending(sending) {
    isSending = sending;
    sendButton.disabled = sending;
    input.disabled = sending;
    form.setAttribute('aria-busy', String(sending));
}

async function sendMessage(question) {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || isSending) return;

    welcome.hidden = true;
    conversation.hidden = false;
    currentQuestion.textContent = trimmedQuestion;
    input.value = '';
    input.style.height = 'auto';
    setSending(true);

    setPanelContent(outputPanels.judge, 'Waiting for provider responses and final synthesis…', 'loading');
    setPanelContent(outputPanels.openAI, 'Generating response…', 'loading');
    setPanelContent(outputPanels.gemini, 'Generating response…', 'loading');
    setPanelContent(outputPanels.claude, 'Generating response…', 'loading');
    scrollToLatest();

    try {
        const response = await fetch('/api/chat/stream', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'text/event-stream'
            },
            body: JSON.stringify({ question: trimmedQuestion })
        });
        if (response.status === 405) {
            throw new Error('This page is running on a static server (usually port 5500). Run npm start and open the URL printed in the terminal (default: http://localhost:3000).');
        }
        if (!response.ok) {
            const responseText = await response.text();
            let errorMessage;
            try {
                errorMessage = JSON.parse(responseText).error;
            } catch {
                errorMessage = '';
            }
            throw new Error(errorMessage || `Request failed (${response.status}). Check the terminal running npm start for details.`);
        }
        if (!response.headers.get('content-type')?.includes('text/event-stream')) {
            throw new Error('The server did not return a streaming response. Restart npm start and try again.');
        }

        const receivedProviders = new Set();
        let providersReadyAt = null;
        let judgeReceived = false;

        await consumeEventStream(response, async event => {
            if (event.type === 'candidate') {
                const candidate = event.candidate;
                const panel = candidate && outputPanels[candidate.provider];
                if (!providerKeys.has(candidate?.provider)
                    || typeof candidate.response !== 'string' || !candidate.response.trim()) {
                    throw new Error('The server sent an invalid provider response.');
                }

                setPanelContent(panel, candidate.response);
                panel.model.textContent = candidate.model || 'Provider response';
                receivedProviders.add(candidate.provider);

                if (receivedProviders.size === 3 && providersReadyAt === null) {
                    providersReadyAt = Date.now();
                    drawFlowLines(true);
                }
                scrollToLatest();
                return;
            }

            if (event.type === 'judge') {
                if (providersReadyAt === null) {
                    throw new Error('The judge response arrived before all provider responses.');
                }
                if (typeof event.response !== 'string' || !event.response.trim()) {
                    throw new Error('The judge returned an empty response.');
                }

                const remainingDelay = 100 - (Date.now() - providersReadyAt);
                if (remainingDelay > 0) {
                    await new Promise(resolve => setTimeout(resolve, remainingDelay));
                }
                setPanelContent(outputPanels.judge, event.response);
                outputPanels.judge.model.textContent = event.model
                    ? `Claude · ${event.model}`
                    : 'Final synthesized answer';
                judgeReceived = true;
                scrollToLatest();
                return;
            }

            if (event.type === 'error') {
                throw new Error(event.error || 'The server could not complete the request.');
            }
            if (event.type !== 'done') {
                throw new Error('The server sent an unknown response event.');
            }
        });

        if (!judgeReceived) {
            throw new Error('The response stream ended before the judge answer arrived.');
        }
    } catch (error) {
        const message = error.message || 'Something went wrong. Please try again.';
        Object.values(outputPanels).forEach(panel => setPanelContent(panel, message, 'error'));
    } finally {
        setSending(false);
        input.focus();
    }
}

form.addEventListener('submit', (event) => {
    event.preventDefault();
    sendMessage(input.value);
});

input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
});

input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        form.requestSubmit();
    }
});

document.querySelectorAll('[data-prompt]').forEach((button) => {
    button.addEventListener('click', () => sendMessage(button.dataset.prompt));
});

newChatButton.addEventListener('click', () => {
    if (isSending) return;
    welcome.hidden = false;
    conversation.hidden = true;
    currentQuestion.textContent = '';
    resultGrid.classList.remove('flow-active');
    Object.values(flowPaths).forEach(path => {
        path.removeAttribute('d');
        path.style.strokeDasharray = '';
        path.style.strokeDashoffset = '';
    });
    Object.values(outputPanels).forEach(panel => {
        panel.content.textContent = '';
        panel.content.classList.remove('is-loading', 'is-error');
    });
    input.value = '';
    input.style.height = 'auto';
    input.focus();
    chatScroll.scrollTo({ top: 0, behavior: 'smooth' });
});

document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        newChatButton.click();
    }
});

window.addEventListener('resize', () => {
    if (resultGrid.classList.contains('flow-active')) {
        drawFlowLines(false);
    }
});
