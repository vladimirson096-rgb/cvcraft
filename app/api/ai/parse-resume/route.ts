import { aiRoute, preferenceOf } from "@/lib/ai/http";
import { parseResume } from "@/lib/ai/tasks";
import { ParseBody } from "../schemas";

export const maxDuration = 60;

export const POST = aiRoute(ParseBody, (input, req) => parseResume(input, preferenceOf(req)));
