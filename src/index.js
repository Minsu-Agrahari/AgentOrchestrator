import { createInterface } from 'readline/promises';
import { finalOutput } from './orachestra/orachestra.js';

const terminal_rl = createInterface ({
    input: process.stdin,
    output: process.stdout
});

console.log("\n\n------ Ask your Question ------ ")
const question = await terminal_rl.question ("\n 🦥 You: ")


// validate the question
if (!question) {
    throw new Error ("Enter a valid question please .... ");
}

const JudgeResponse = await finalOutput (question);

process.stdout.write(`\n 🤖 Judge-AI: ${JudgeResponse.response}\n`);

terminal_rl.close();
