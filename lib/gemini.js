import { GoogleGenerativeAI } from "@google/generative-ai";
import { withRetryAndFallback } from "./interview/retry.js";

// Tried in order; each is retried on overload before moving to the next.
// Flash-Lite first (minimal thinking by default, so it's fast); 3.6 Flash as backup.
// Model names change over time; check https://ai.google.dev/gemini-api/docs/models when one stops working.
const MODELS = [process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", "gemini-3.6-flash"];
const REQUEST_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS || 30000);

function buildPrompt(resumeText, jobDescription) {
  return `
You are an experienced technical recruiter and ATS resume reviewer.

Compare the resume against the job description.

Evaluate:

1. ATS compatibility
2. Skills match
3. Experience match
4. Projects
5. Education
6. Missing keywords
7. Resume formatting

The score MUST be calculated from the resume.
Do NOT use a fixed score.
Different resumes should receive different scores.

Return ONLY valid JSON.

{
  "score": <integer between 0 and 100>,
  "strengths": [],
  "weaknesses": [],
  "improvementSuggestions": []
}

Job Description:
${jobDescription}

Resume:
${resumeText}
`;
}
export async function roastResume(resumeText, jobDescription) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY missing");
  }

  const genAI = new GoogleGenerativeAI(apiKey);

  const { result } = await withRetryAndFallback(MODELS, (modelName) =>
    genAI
      .getGenerativeModel({ model: modelName }, { timeout: REQUEST_TIMEOUT_MS })
      .generateContent(buildPrompt(resumeText, jobDescription))
  );

  let text = result.response.text();

  text = text
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

  const parsed = JSON.parse(text);

  return {
    score: parsed.score,
    strengths: parsed.strengths,
    weaknesses: parsed.weaknesses,
    improvementSuggestions: parsed.improvementSuggestions,
  };
}