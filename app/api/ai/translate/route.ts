import { aiRoute, preferenceOf } from "@/lib/ai/http";
import { translate } from "@/lib/ai/tasks";
import { TranslateBody } from "../schemas";

export const maxDuration = 60;

export const POST = aiRoute(TranslateBody, (input, req) => translate(input, preferenceOf(req)));
