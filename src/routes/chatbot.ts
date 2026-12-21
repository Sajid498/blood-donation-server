
import { GoogleGenAI } from "@google/genai";
import { Router } from "express";

import { env } from "../config/env";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/errors";

const router = Router();

type KnowledgeEntry = {
  keys: string[];
  answer: string;
};

const knowledge: KnowledgeEntry[] = [
  {
    keys: ["eligible", "eligibility", "who can", "age", "weight"],
    answer:
      "In general, blood donors should be in good health, meet the minimum age and weight rules in their country, and pass a health screening. Eligibility can vary by location, medical history, medicines, travel, and recent procedures. A trained blood-bank professional makes the final decision.",
  },
  {
    keys: ["prepare", "before", "eat", "drink"],
    answer:
      "Before donating, get a good night's sleep, eat a healthy meal, drink water, and bring valid identification. Avoid arriving dehydrated. Tell the screening staff about medicines, recent illness, travel, and previous donations.",
  },
  {
    keys: ["process", "what happens", "how donate", "donation"],
    answer:
      "A typical whole-blood donation includes registration, a confidential health screening, a brief donation, and refreshments afterward. The collection itself often takes around 8–10 minutes, while the full visit takes longer. Follow the staff's instructions.",
  },
  {
    keys: ["after", "aftercare", "recovery", "rest"],
    answer:
      "After donating, rest briefly, drink extra fluids, and have a snack. Keep the bandage on as instructed, avoid strenuous activity for the rest of the day, and tell staff if you feel dizzy. Seek medical help for severe or persistent symptoms.",
  },
  {
    keys: ["blood group", "compatible", "compatibility"],
    answer:
      "Blood compatibility is more complex than matching ABO and Rh groups alone. Hospitals perform compatibility testing before transfusion. Never rely on an online chatbot to decide whether a blood unit is suitable.",
  },
];

const SYSTEM_PROMPT =
  "You are Lifeline, a cautious blood donation information assistant. " +
  "Answer only general educational questions about blood donation, donor eligibility, " +
  "preparation, donation procedures, blood groups, and aftercare. " +
  "Do not diagnose diseases, prescribe medication, determine personal eligibility, " +
  "or make individual transfusion compatibility decisions. " +
  "If a question is outside these topics, politely explain your scope. " +
  "Use clear, friendly language. Never invent medical facts. " +
  "Encourage users to consult qualified blood-bank staff for screening and " +
  "a healthcare professional for personal medical advice.";

const DISCLAIMER =
  "Please consult a healthcare professional or qualified blood-bank staff " +
  "for personal medical advice and eligibility decisions.";

const gemini = env.geminiApiKey
  ? new GoogleGenAI({ apiKey: env.geminiApiKey })
  : null;

function getLocalAnswer(question: string): string | undefined {
  const normalizedQuestion = question.toLowerCase();

  return knowledge.find((entry) =>
    entry.keys.some((key) => normalizedQuestion.includes(key))
  )?.answer;
}

async function getAIAnswer(
  question: string
): Promise<string | undefined> {
  if (!gemini) {
    return undefined;
  }

  try {
    const response = await gemini.models.generateContent({
      model: env.geminiModel,
      contents: question,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.3,
        maxOutputTokens: 500,
      },
    });

    const answer = response.text?.trim();

    return answer || undefined;
  } catch (error) {
    console.error(
      "Gemini request failed:",
      error instanceof Error ? error.message : "Unknown provider error"
    );

    return undefined;
  }
}

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const question = String(req.body?.question || "").trim();

    if (question.length < 3 || question.length > 1000) {
      throw new AppError(
        400,
        "Please enter a question between 3 and 1,000 characters."
      );
    }

    const aiAnswer = await getAIAnswer(question);
    const localAnswer = getLocalAnswer(question);

    const answer =
      aiAnswer ||
      localAnswer ||
      "I can help with general information about blood donation eligibility, preparation, the donation process, blood groups, and aftercare. Could you ask your question in one of those areas?";

    res.json({
      answer: `${answer}\n\n${DISCLAIMER}`,
    });
  })
);

export default router;
