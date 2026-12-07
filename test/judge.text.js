import { generateOpenAIResponse } from '../src/provider/openAI/generate.js'
import { generateGeminiResponse } from '../src/provider/gemini/generate.js'
import { generateClaudeResponse } from '../src/provider/claude/generate.js'
import { judgeResponse } from '../src/judge/judge.js'

const question = "What is special today?";
const response = [];

response.push (await generateOpenAIResponse(question));
response.push (await generateGeminiResponse(question));
response.push (await generateClaudeResponse(question));

const judgeClaudeOutput = await judgeResponse (response);

console.log("provider output --> ",response)
console.log('\n\n\nJudge output --> ', judgeClaudeOutput.response);
