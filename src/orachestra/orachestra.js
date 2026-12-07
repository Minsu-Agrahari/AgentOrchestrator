import { generateOpenAIResponse } from '../provider/openAI/generate.js'
import { generateGeminiResponse } from '../provider/gemini/generate.js'
import { generateClaudeResponse } from '../provider/claude/generate.js'
import { judgeResponse } from '../judge/judge.js';

export const finalOutput = async function (question) {
    
    // 1. Generate response in parallel
    const response = await Promise.all([
        generateOpenAIResponse(question),
        generateGeminiResponse(question),
        generateClaudeResponse(question)
    ]);    

    // 2. Evaluate provider response 
    const finalOutput = await judgeResponse (response);

    return finalOutput;
}
