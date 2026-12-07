# AgentOrchestrator

![AgentOrchestrator banner](./img/banner.svg)

AgentOrchestrator is a Node.js chat application that sends the same user question to multiple AI providers, then uses Claude as a judge to compare and synthesize the candidate answers into one final response. It includes a browser-based chat UI and an interactive command-line interface.

## How It Works

1. The CLI asks the user for a question.
2. OpenAI, Gemini, and Claude generate responses in parallel.
3. Claude receives the original question and all three candidate responses.
4. The judge evaluates correctness, relevance, clarity, and completeness, then returns a synthesized answer.
5. The web UI streams individual provider responses into their panels, animates their flow toward the judge, then reveals the synthesized answer at least 100 ms after all providers finish.

## Providers

| Role | Provider | SDK |
| --- | --- | --- |
| Candidate | OpenAI | `openai` |
| Candidate | Google Gemini | `@google/genai` |
| Candidate | Anthropic Claude | `@anthropic-ai/sdk` |
| Judge | Anthropic Claude | `@anthropic-ai/sdk` |

## Requirements

- Node.js 18 or newer
- npm
- API keys for OpenAI, Google Gemini, and Anthropic

## Installation

Clone the repository and install dependencies:

```bash
git clone <repository-url>
cd AgentOrchestrator
npm install
```

## Environment Variables

Create a `.env` file in the project root:

```env
OPENAI_API_KEY=your_openai_api_key
GEMINI_API_KEY=your_gemini_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key

OPENAI_MODEL=gpt-5.4-nano
GEMINI_MODEL=gemini-3.5-flash-lite
CLAUDE_MODEL=claude-haiku-5-5
```

Update the model names if a provider does not support the configured model in your account or region.

Keep `.env` private and never commit real API keys to source control.

## Usage

Start the web chat:

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser. The server listens on the local machine only. Set `PORT` to use a different port.

Use the header control to switch between Dark and Day mode; your choice is saved in this browser.

To use the interactive CLI instead:

```bash
npm run chat
```

## Project Structure

```text
src/
├── index.js                         # Interactive CLI entry point
├── server.js                        # Local web server and chat API
├── orachestra/
│   └── orachestra.js                # Runs candidates in parallel and invokes the judge
├── judge/
│   └── judge.js                     # Claude-based response evaluation and synthesis
├── provider/
│   ├── openAI/                      # OpenAI client and response generator
│   ├── gemini/                      # Gemini client and response generator
│   └── claude/                      # Claude client and response generator
└── prompt/
    ├── JUDGE_PROMPT.md              # Instructions for the judging stage
    ├── SYSTEM_PROMPT.md             # Example conversational system prompt
    └── persona.md                   # Example persona instructions
public/
├── index.html                       # Chat UI
├── styles.css                       # Responsive chat styling
└── app.js                           # Browser-side chat behavior
```

## Programmatic Usage

The orchestrator can also be imported by another Node.js module:

```js
import { finalOutput } from "./src/orachestra/orachestra.js";

const result = await finalOutput("What is an API?");
console.log(result.response);
```

The return value includes the provider, model, original question, and synthesized response.

## Error Handling

- The CLI rejects an empty question.
- The orchestrator rejects an empty or invalid provider response list.
- API errors from any provider or the judge are currently allowed to propagate to the caller.

## Testing

No automated test suite is currently configured. Running `npm test` will report that no test has been defined.

## License

No license is currently specified in `package.json`.
