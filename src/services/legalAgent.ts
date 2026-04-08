import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface LegalAnalysis {
  summary: string;
  facts: string[];
  issues: string[];
  arguments: {
    petitioner: string[];
    respondent: string[];
  };
  judgment: string;
  precedents: string[];
  statutes: string[];
  recommendations: string[];
  citations: string[];
  keywords: string[];
}

export async function runLegalPipeline(documentContent: string): Promise<LegalAnalysis> {
  // 1. Document Parser & Issue Extraction (Pro)
  const extractionResponse = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `Act as an expert AI-powered legal research and writing assistant. 
    Analyze the following raw legal case text and perform intelligent case analysis.
    Extract the case summary, facts, legal issues, and judgment.
    Perform smart keyword extraction to identify important legal terms, acts, sections, and names.
    Implement issue spotting to detect core legal conflicts and hidden issues.
    
    Document: ${documentContent}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          facts: { type: Type.ARRAY, items: { type: Type.STRING } },
          issues: { type: Type.ARRAY, items: { type: Type.STRING } },
          summary: { type: Type.STRING },
          judgment: { type: Type.STRING },
          keywords: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["facts", "issues", "summary", "judgment", "keywords"]
      }
    }
  });

  const baseData = JSON.parse(extractionResponse.text || "{}");

  // 2. Precedent & Statute Retrieval (Flash with Search)
  const retrievalResponse = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Based on these legal issues: ${baseData.issues.join(", ")}, find relevant precedents and statutory laws.
    Focus on recent and landmark cases. Provide proper legal citations in standard Bluebook format.`,
    config: {
      tools: [{ googleSearch: {} }]
    }
  });

  const researchData = retrievalResponse.text || "";

  // 3. Argument Generation & Strategy (Pro)
  const finalResponse = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `Using the facts, issues, and research provided, generate a comprehensive legal analysis in a professional and formal legal writing style.
    Facts: ${baseData.facts.join("\n")}
    Issues: ${baseData.issues.join("\n")}
    Research: ${researchData}
    
    Provide well-structured, logical, and persuasive arguments for both plaintiff/petitioner and defendant/respondent perspectives.
    Include strategic legal recommendations including best legal strategy, strengths and weaknesses of the case, and possible outcomes.
    Ensure all citations are in standard Bluebook format.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          arguments: {
            type: Type.OBJECT,
            properties: {
              petitioner: { type: Type.ARRAY, items: { type: Type.STRING } },
              respondent: { type: Type.ARRAY, items: { type: Type.STRING } }
            }
          },
          precedents: { type: Type.ARRAY, items: { type: Type.STRING } },
          statutes: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          citations: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["arguments", "precedents", "statutes", "recommendations", "citations"]
      }
    }
  });

  const finalData = JSON.parse(finalResponse.text || "{}");

  return {
    ...baseData,
    ...finalData
  };
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export async function runLegalChat(
  message: string, 
  history: ChatMessage[], 
  contextCase?: { title: string; content: string; analysis?: LegalAnalysis }
): Promise<string> {
  const systemInstruction = contextCase 
    ? `You are an expert AI-powered legal research and writing assistant. 
       You are currently assisting with the case: "${contextCase.title}".
       
       Case Content: ${contextCase.content.substring(0, 5000)}
       
       Analysis Context:
       Summary: ${contextCase.analysis?.summary}
       Facts: ${contextCase.analysis?.facts.join("; ")}
       Issues: ${contextCase.analysis?.issues.join("; ")}
       Judgment: ${contextCase.analysis?.judgment}
       
       Answer user questions based on this case. Maintain a professional, formal legal writing style. 
       If the user asks for something not in the case, use your general legal knowledge but clarify it's general information.`
    : `You are an expert AI-powered legal research and writing assistant. 
       Provide general legal Q&A and explain legal concepts in simple and clear terms. 
       Maintain a professional and formal tone.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      ...history.map(m => ({ role: m.role, parts: [{ text: m.text }] })),
      { role: "user", parts: [{ text: message }] }
    ],
    config: {
      systemInstruction,
    }
  });

  return response.text || "I apologize, but I couldn't generate a response.";
}

export async function compareCases(case1: string, case2: string): Promise<string> {
  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `Perform a detailed legal case comparison between these two cases.
    Analyze similarities, differences, and outcomes.
    
    Case 1: ${case1}
    
    Case 2: ${case2}
    
    Provide a structured comparison in a professional legal style.`,
  });

  return response.text || "Comparison failed.";
}
