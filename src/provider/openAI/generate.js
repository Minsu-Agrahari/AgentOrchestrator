import 'dotenv/config';
import { openAIClient } from './client.js';

export const generateOpenAIResponse = async function (question) {

    // 1. Make an API request
    const response = await openAIClient.responses.create({
        model: process.env.OPENAI_MODEL,
        input: question,
    });

    // 2. Extract the generated text
    const generatedText_OpenAI = response.output_text;

    // 3. Return the standardized response
    return {
        provider: "openAI",
        model: response.model,
        question,
        response: generatedText_OpenAI
    };
};
