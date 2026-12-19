import { aiRoute, preferenceOf } from "@/lib/ai/http";
import { improve } from "@/lib/ai/tasks";
import { ImproveBody } from "../schemas";

export const maxDuration = 60;

export const POST = aiRoute(ImproveBody, (input, req) => improve(input, preferenceOf(req)));
