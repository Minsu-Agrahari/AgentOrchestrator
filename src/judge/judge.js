import 'dotenv/config';
import fs from 'fs';
import { claudeClient } from '../provider/claude/client.js';

// import judge prompt
const JUDGE_PROMPT = fs.readFileSync(
    new URL('../prompt/JUDGE_PROMPT.md', import.meta.url),
    'utf-8'
);

export const judgeResponse = async function (question, response) {

    // 1. prepare the judge input
    const judgeInput = JSON.stringify ({
        userPrompt: question,
        candidates: response.map ((items, index) => ({
            id: `Response ${index + 1}`,
            response: items.response
        }))
    });

    // 2. send judgeInput to Claude LLM
    const judgeResponse = await claudeClient.messages.create ({
        model: process.env.CLAUDE_MODEL,
        max_tokens: 2073,
        system: JUDGE_PROMPT,
        messages: [
            {
                role: "user",
                content: judgeInput
            }
        ]
    });

    return {
        provider: 'claude-judge',
        model: process.env.CLAUDE_MODEL,
        reponse: judgeResponse
    };
}