import { z } from "zod";

// Portfolio site (SPEC §7). Resume data is referenced by resumeId, not copied, until publishing.
export const SiteSectionType = z.enum(["hero", "about", "experience", "education", "skills", "projects", "contacts"]);
export const Site = z.object({
  id: z.string(),
  projectId: z.string(),
  resumeId: z.string(),
  templateId: z.enum(["aurora", "grid", "editorial"]).default("aurora"),
  theme: z.object({ primary: z.string(), background: z.string(), fontHeading: z.string(), fontBody: z.string() }),
  sections: z.array(z.object({ id: z.string(), type: SiteSectionType, hidden: z.boolean().default(false) })),
  animations: z.enum(["none", "fade", "slide"]).default("fade"),
  publish: z.object({ slug: z.string(), ownerToken: z.string(), publishedAt: z.number() }).optional(),
  updatedAt: z.number(),
});
export type Site = z.infer<typeof Site>;
