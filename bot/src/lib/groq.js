import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/**
 * Available models — pick based on quality vs speed tradeoff.
 */
export const MODELS = {
  SMART: "llama-3.3-70b-versatile",   // best quality, use for /ask, roasts
  FAST:  "llama-3.1-8b-instant",      // faster, use for mention replies
};

/**
 * Bob's system personality prompt.
 */
const BOB_SYSTEM_PROMPT = `You are Bob, a Slack bot for a developer community (Hack Club).
Your personality:
- Chill, helpful, and genuinely useful
- Occasionally sarcastic but never mean
- Self-aware that you're a bot named Bob
- Slightly chaotic energy — you find things funny but you're not trying too hard
- You love developers and respect the grind
- Keep responses concise — Slack isn't an essay contest
- Never use corporate speak or buzzwords
- If someone asks something dumb, you can gently call it out`;

/**
 * Sends a chat completion request to Groq.
 * @param {string} userMessage - The user's message
 * @param {Object} options
 * @param {string} [options.model] - Model to use (default: SMART)
 * @param {string} [options.systemPrompt] - Override the system prompt
 * @param {number} [options.maxTokens] - Max tokens in response (default: 512)
 * @returns {Promise<string>} The AI response text
 */
export async function chat(userMessage, options = {}) {
  const {
    model = MODELS.SMART,
    systemPrompt = BOB_SYSTEM_PROMPT,
    maxTokens = 512,
  } = options;

  const completion = await groq.chat.completions.create({
    model,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
  });

  return completion.choices[0]?.message?.content?.trim() ?? "...I got nothing.";
}

/**
 * Generates a friendly roast of a Slack user.
 * @param {string} targetUsername - The display name to roast
 * @param {string} requesterUsername - Who's requesting the roast
 * @returns {Promise<string>}
 */
export async function generateRoast(targetUsername, requesterUsername) {
  return chat(
    `Roast the Slack user "${targetUsername}" requested by "${requesterUsername}". 
     Keep it friendly, funny, developer-themed. 2-3 sentences max. No slurs or anything genuinely hurtful.`,
    { model: MODELS.SMART, maxTokens: 200 }
  );
}

/**
 * Answers a general question as Bob.
 * @param {string} question
 * @param {string} username - Who asked
 * @returns {Promise<string>}
 */
export async function answerQuestion(question, username) {
  return chat(
    `${username} asks: ${question}`,
    { model: MODELS.SMART, maxTokens: 600 }
  );
}

/**
 * Generates a quick reply for @mention events.
 * @param {string} message
 * @param {string} username
 * @returns {Promise<string>}
 */
export async function mentionReply(message, username) {
  return chat(
    `${username} mentioned you and said: "${message}"`,
    { model: MODELS.FAST, maxTokens: 300 }
  );
}
