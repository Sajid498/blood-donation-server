
import { Router } from "express";

import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/errors";

const router = Router();

type KnowledgeEntry = {
  keys: string[];
  answer: string;
};

type OpenAIResponse = {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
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
  "You are a cautious blood donation information assistant. " +
  "Answer only general educational questions about donor eligibility, preparation, " +
  "the donation process, and aftercare. Never diagnose, prescribe, or determine " +
  "personal eligibility. Encourage professional screening. Always end by saying " +
  "to consult a healthcare professional for personal medical advice.";

const DISCLAIMER =
  "Please consult a healthcare professional or qualified blood-bank staff " +
  "for personal medical advice and eligibility decisions.";

function getLocalAnswer(question: string): string | undefined {
  const normalizedQuestion = question.toLowerCase();

  return knowledge.find((entry) =>
    entry.keys.some((key) => normalizedQuestion.includes(key))
  )?.answer;
}

async function getAIAnswer(question: string): Promise<string | undefined> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return undefined;
  }

  try {
    const response = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          temperature: 0.3,
          messages: [
            {
              role: "system",
              content: SYSTEM_PROMPT,
            },
            {
              role: "user",
              content: question,
            },
          ],
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) {
      console.error("OpenAI request failed:", response.status);
      return undefined;
    }

    const data = (await response.json()) as OpenAIResponse;

    const answer = data.choices?.[0]?.message?.content?.trim();

    return answer || undefined;
  } catch (error) {
    console.error("Chat provider unavailable:", error);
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

    const localAnswer = getLocalAnswer(question);
    const aiAnswer = await getAIAnswer(question);

    const answer =
      aiAnswer ||
      localAnswer ||
      "I can help with general information about blood donation eligibility, preparation, the donation process, and aftercare. Could you ask your question in one of those areas?";

    res.json({
      answer: `${answer}\n\n${DISCLAIMER}`,
    });
  })
);

export default router;
