import { aiRoute, preferenceOf } from "@/lib/ai/http";
import { adapt } from "@/lib/ai/tasks";
import { AdaptBody } from "../schemas";

export const maxDuration = 60;

export const POST = aiRoute(AdaptBody, (input, req) => adapt(input, preferenceOf(req)));
