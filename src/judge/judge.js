import 'dotenv/config';
import fs from 'fs';
import { claudeClient } from '../provider/claude/client.js';

// import judge prompt
const JUDGE_PROMPT = fs.readFileSync(
    new URL('../prompt/JUDGE_PROMPT.md', import.meta.url),
    'utf-8'
);

export const judgeResponse = async function (responses) {

    // 1. Validate provider responses
    if (!Array.isArray(responses) || responses.length === 0) {
        throw new Error ("No provider responses received");
    }

    // 2. Extract the original question
    const question = responses[0].question;

    // 3. prepare the judge input
    const judgeInput = {
        userPrompt: question,
        candidates: responses.map((item, index) => ({
            id: `Response ${index+1}`,
            response: item.response
        }))
    };

    // 4. send judgeInput to Claude LLM
    const judgeResponse = await claudeClient.messages.create ({
        model: process.env.CLAUDE_MODEL,
        max_tokens: 2073,
        system: JUDGE_PROMPT,
        messages: [
            {
                role: "user",
                content: JSON.stringify(judgeInput)
            }
        ]
    });

    // 3. Extract the generated text
    const generatedText = judgeResponse.content
        .filter(block => block.type === 'text')
        .map(block => block.text)
        .join('');

    return {
        provider: 'claude-judge',
        model: process.env.CLAUDE_MODEL,
        question,
        response: generatedText
    };
}
