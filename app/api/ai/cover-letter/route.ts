import { aiRoute, preferenceOf } from "@/lib/ai/http";
import { coverLetter } from "@/lib/ai/tasks";
import { CoverLetterBody } from "../schemas";

export const maxDuration = 60;

export const POST = aiRoute(CoverLetterBody, (input, req) => coverLetter(input, preferenceOf(req)));
