import 'dotenv/config';
import { geminiClient } from './client.js';

export const generateGeminiResponse = async function (question) {

    // 1. Make API request
    const response = await geminiClient.interactions.create({
        model: process.env.GEMINI_MODEL,
        input: question,
    });

    // 2. Extract the generated output
    const generatedText_Gemini = response.output_text;

    // 3. Return standardized response
    return {
        provider: "gemini",
        model: response.model,
        question,
        response: generatedText_Gemini
    };
};
