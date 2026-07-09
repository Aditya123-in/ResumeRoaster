import { GoogleGenerativeAI } from "@google/generative-ai";

const MODEL = "gemini-2.5-flash";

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

  const model = genAI.getGenerativeModel({
    model: MODEL,
  });

  const result = await model.generateContent(
    buildPrompt(resumeText, jobDescription)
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