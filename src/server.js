import 'dotenv/config';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { generateOpenAIResponse } from './provider/openAI/generate.js';
import { generateGeminiResponse } from './provider/gemini/generate.js';
import { generateClaudeResponse } from './provider/claude/generate.js';
import { judgeResponse } from './judge/judge.js';

const MAX_BODY_BYTES = 16 * 1024;
const publicFiles = new Map([
    ['/', 'index.html'],
    ['/index.html', 'index.html'],
    ['/styles.css', 'styles.css'],
    ['/app.js', 'app.js'],
    ['/img/chai-backdrop.svg', 'img/chai-backdrop.svg']
]);
const contentTypes = {
    'index.html': 'text/html; charset=utf-8',
    'styles.css': 'text/css; charset=utf-8',
    'app.js': 'text/javascript; charset=utf-8',
    'img/chai-backdrop.svg': 'image/svg+xml; charset=utf-8'
};

async function generateCandidateResponses(question, onCandidate) {
    const generators = [
        generateOpenAIResponse,
        generateGeminiResponse,
        generateClaudeResponse
    ];

    return Promise.all(generators.map(async generate => {
        const candidate = await generate(question);
        if (onCandidate) {
            onCandidate(candidate);
        }
        return candidate;
    }));
}

class HttpError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

function sendJson(response, statusCode, payload) {
    response.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
    });
    response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
    const chunks = [];
    let size = 0;

    for await (const chunk of request) {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
            throw new HttpError(413, 'Your message is too long.');
        }
        chunks.push(chunk);
    }

    try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
        throw new HttpError(400, 'Request body must be valid JSON.');
    }
}

const server = createServer(async (request, response) => {
    const pathname = (request.url || '/').split('?')[0];

    try {
        if (request.method === 'GET' && publicFiles.has(pathname)) {
            const filename = publicFiles.get(pathname);
            const body = await readFile(new URL(`../public/${filename}`, import.meta.url));
            response.writeHead(200, {
                'Content-Type': contentTypes[filename],
                'Cache-Control': 'no-cache',
                'X-Content-Type-Options': 'nosniff'
            });
            response.end(body);
            return;
        }

        if (request.method === 'POST' && (pathname === '/api/chat' || pathname === '/api/chat/stream')) {
            if (!request.headers['content-type']?.includes('application/json')) {
                throw new HttpError(415, 'Content-Type must be application/json.');
            }

            const body = await readJsonBody(request);
            if (!body || typeof body !== 'object' || Array.isArray(body)
                || typeof body.question !== 'string' || !body.question.trim()) {
                throw new HttpError(400, 'Enter a question to get started.');
            }

            if (pathname === '/api/chat/stream') {
                response.writeHead(200, {
                    'Content-Type': 'text/event-stream; charset=utf-8',
                    'Cache-Control': 'no-cache, no-transform',
                    'Connection': 'keep-alive',
                    'X-Content-Type-Options': 'nosniff'
                });
                response.flushHeaders();

                const sendEvent = event => {
                    if (!response.destroyed && !response.writableEnded) {
                        response.write(`data: ${JSON.stringify(event)}\n\n`);
                    }
                };

                try {
                    const candidates = await generateCandidateResponses(body.question.trim(), candidate => {
                        sendEvent({ type: 'candidate', candidate });
                    });
                    const judgeResult = await judgeResponse(candidates);
                    sendEvent({
                        type: 'judge',
                        response: judgeResult.response,
                        model: judgeResult.model
                    });
                    sendEvent({ type: 'done' });
                } catch (error) {
                    console.error('Streaming chat request failed:', error);
                    sendEvent({
                        type: 'error',
                        error: 'Could not generate a response. Check your API keys, model names, and provider availability.'
                    });
                } finally {
                    response.end();
                }
                return;
            }

            try {
                const candidates = await generateCandidateResponses(body.question.trim());
                const result = await judgeResponse(candidates);
                sendJson(response, 200, {
                    response: result.response,
                    judgeModel: result.model,
                    candidates: candidates.map(candidate => ({
                        provider: candidate.provider,
                        model: candidate.model,
                        response: candidate.response
                    }))
                });
            } catch (error) {
                console.error('Chat request failed:', error);
                sendJson(response, 502, {
                    error: 'Could not generate a response. Check your API keys, model names, and provider availability.'
                });
            }
            return;
        }

        sendJson(response, 404, { error: 'Not found.' });
    } catch (error) {
        if (error instanceof HttpError) {
            sendJson(response, error.statusCode, { error: error.message });
            return;
        }

        console.error('Request failed:', error);
        sendJson(response, 500, { error: 'An unexpected server error occurred.' });
    }
});

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid port number between 1 and 65535.');
}

server.listen(port, '127.0.0.1', () => {
    console.log(`AgentOrchestrator is ready at http://localhost:${port}`);
});
