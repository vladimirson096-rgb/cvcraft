import { aiRoute, preferenceOf } from "@/lib/ai/http";
import { analyzeVacancy } from "@/lib/ai/tasks";
import { AnalyzeBody } from "../schemas";

export const maxDuration = 60;

export const POST = aiRoute(AnalyzeBody, (input, req) => analyzeVacancy(input, preferenceOf(req)));
