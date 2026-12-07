import { generateOpenAIResponse } from '../src/provider/openAI/generate.js'
import { generateGeminiResponse } from '../src/provider/gemini/generate.js'
import { generateClaudeResponse } from '../src/provider/claude/generate.js'

const prompt = "Are you online ?";

const OpenAIresponse = await generateOpenAIResponse(prompt);
console.log(OpenAIresponse);
const geminiResponse = await generateGeminiResponse(prompt);
console.log(geminiResponse);
const claudeResponse = await generateClaudeResponse(prompt);
console.log(claudeResponse);
