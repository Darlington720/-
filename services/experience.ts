/**
 * UI-first service contracts. Replace MockExperienceService with API-backed
 * implementations without changing feature screens.
 */
export type AssistanceRequest = {
  id: string;
  requesterName: string;
  language: string;
  type: "Identify" | "Read" | "Navigate" | "Other";
  summary: string;
  translationAvailable: boolean;
};

export type AiResult = {
  summary: string;
  detail: string;
  confidence: "high" | "medium" | "low";
  cautions: string[];
};

export interface ExperienceService {
  analyseImage(question: string): Promise<AiResult>;
  findVolunteer(language: string, type: string): Promise<AssistanceRequest>;
  submitFeedback(score: number, note?: string): Promise<void>;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class MockExperienceService implements ExperienceService {
  async analyseImage(_question: string): Promise<AiResult> {
    await wait(1200);
    return {
      summary: "A white medicine bottle is centred in view.",
      detail: "The label appears to say Paracetamol, 500 mg. The expiry date is not clearly visible in this image.",
      confidence: "medium",
      cautions: ["Do not use this description as medical advice.", "Ask a person to confirm the dosage and expiry date."],
    };
  }

  async findVolunteer(language: string, type: string): Promise<AssistanceRequest> {
    await wait(1400);
    return { id: "mock-request-104", requesterName: "Anonymous caller", language, type: type as AssistanceRequest["type"], summary: "Visual assistance requested", translationAvailable: true };
  }

  async submitFeedback(_score: number, _note?: string): Promise<void> {
    await wait(500);
  }
}

export const experienceService: ExperienceService = new MockExperienceService();

export const mockHistory = [
  { id: "h1", title: "Medicine label", helper: "Volunteer", type: "Volunteer call", date: "Today, 10:32", duration: "4 min", outcome: "Helpful" },
  { id: "h2", title: "Read electricity token", helper: "TrustedEyes AI", type: "AI assistance", date: "Yesterday, 18:15", duration: "2 min", outcome: "Completed" },
  { id: "h3", title: "Find taxi stage", helper: "Moses", type: "Volunteer call", date: "2 Aug, 08:44", duration: "7 min", outcome: "Helpful" },
];
