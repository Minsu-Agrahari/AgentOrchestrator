import 'dotenv/config';
import { claudeClient } from './client.js';

export const generateClaudeResponse = async function (question) {

    // 1. Make an API request
    const response = await claudeClient.messages.create({
        model: process.env.CLAUDE_MODEL,
        max_tokens: 1024,
        messages: [
            { role: "user", content: question }
        ]
    });

    // 2. Extract the generated text
    const generatedText = response.content
        .filter(block => block.type === 'text')
        .map(block => block.text)
        .join('');

    // 3. Return the standardized response
    return {
        provider: "claude",
        model: response.model,
        question,
        response: generatedText
    };
};
