import type { TemplateId } from "@/lib/schema/resume";
import { cn } from "@/lib/utils";

// Composition diagrams of the five resume templates (the real templates arrive in Step 4).
const bar = "rounded-[1px] bg-[#c9d0d8]";
const line = (w: string) => <div className={cn(bar, "h-[3px]")} style={{ width: w }} />;

function Lines({ n = 3, widths = ["100%", "90%", "70%"] }: { n?: number; widths?: string[] }) {
  return (
    <div className="flex flex-col gap-[4px]">
      {Array.from({ length: n }, (_, i) => (
        <div key={i}>{line(widths[i % widths.length])}</div>
      ))}
    </div>
  );
}

function Heading({ color = "#18202b", w = "40%" }: { color?: string; w?: string }) {
  return <div className="h-[5px] rounded-[1px]" style={{ background: color, width: w }} />;
}

export function TemplateWireframe({ id, className }: { id: TemplateId; className?: string }) {
  return (
    <div
      className={cn("sheet-scope aspect-[210/297] w-full overflow-hidden rounded-paper bg-white p-[9%] shadow-sheet", className)}
      aria-hidden
    >
      {id === "classic" && (
        <div className="flex h-full flex-col gap-[7%]">
          <div className="flex flex-col items-center gap-[5px] border-b border-[#18202b] pb-[6%]">
            <Heading w="55%" />
            {line("35%")}
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-[5px]">
              <Heading color="#1f3a8a" w="30%" />
              <Lines />
            </div>
          ))}
        </div>
      )}
      {id === "minimal" && (
        <div className="flex h-full flex-col gap-[9%] px-[4%]">
          <div className="flex flex-col gap-[5px]">
            <Heading w="45%" />
            {line("30%")}
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid grid-cols-[22%_1fr] gap-[6%]">
              {line("100%")}
              <Lines n={2} />
            </div>
          ))}
        </div>
      )}
      {id === "corporate" && (
        <div className="-m-[10%] flex h-[120%] flex-col">
          <div className="flex items-center gap-[6%] bg-[#1f3a8a] px-[10%] py-[9%]">
            <div className="size-[18%] shrink-0 rounded-[2px] bg-[#8ea0d6]" style={{ aspectRatio: "1" }} />
            <div className="flex flex-1 flex-col gap-[5px]">
              <div className="h-[5px] w-3/4 rounded-[1px] bg-white" />
              <div className="h-[3px] w-1/2 rounded-[1px] bg-[#8ea0d6]" />
            </div>
          </div>
          <div className="grid flex-1 grid-cols-[62%_1fr] gap-[6%] px-[10%] pt-[8%]">
            <div className="flex flex-col gap-[10%]">
              {[0, 1].map((i) => (
                <div key={i} className="flex flex-col gap-[5px]">
                  <Heading color="#1f3a8a" w="45%" />
                  <Lines />
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-[6px] border-l border-[#d3d8de] pl-[12%]">
              <Heading w="70%" />
              <Lines n={4} widths={["90%", "70%", "80%", "60%"]} />
            </div>
          </div>
        </div>
      )}
      {id === "creative" && (
        <div className="-m-[10%] grid h-[120%] grid-cols-[34%_1fr]">
          <div className="flex flex-col items-center gap-[8px] bg-[#2343c8] px-[12%] pt-[30%]">
            <div className="w-[60%] rounded-full bg-[#8ea0d6]" style={{ aspectRatio: "1" }} />
            <div className="h-[3px] w-full rounded-[1px] bg-[#c3cdf3]" />
            <div className="h-[3px] w-3/4 rounded-[1px] bg-[#c3cdf3]" />
            <div className="h-[3px] w-full rounded-[1px] bg-[#c3cdf3]" />
          </div>
          <div className="flex flex-col gap-[8%] px-[12%] pt-[22%]">
            <div className="h-[9px] w-[85%] rounded-[1px] bg-[#18202b]" />
            {[0, 1].map((i) => (
              <div key={i} className="flex flex-col gap-[5px]">
                <Heading color="#2343c8" w="40%" />
                <Lines />
              </div>
            ))}
          </div>
        </div>
      )}
      {id === "tech" && (
        <div className="flex h-full flex-col gap-[7%]">
          <div className="flex items-end justify-between border-b border-dashed border-[#9aa3af] pb-[5%]">
            <div className="flex w-1/2 flex-col gap-[5px]">
              <Heading w="100%" />
              <div className="h-[3px] w-2/3 rounded-[1px] bg-[#2343c8]" />
            </div>
            <div className="flex w-1/4 flex-col gap-[3px]">
              {[0, 1, 2].map((i) => (
                <div key={i}>{line("100%")}</div>
              ))}
            </div>
          </div>
          <div className="grid flex-1 grid-cols-[1fr_32%] gap-[7%]">
            <div className="flex flex-col gap-[9%] border-l-2 border-[#2343c8] pl-[7%]">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col gap-[5px]">
                  <Heading w="55%" />
                  <Lines n={2} />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap content-start gap-[4px]">
              {[60, 40, 75, 50, 45, 65, 35].map((w, i) => (
                <div key={i} className="h-[7px] rounded-[2px] border border-[#2343c8]" style={{ width: `${w}%` }} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const TEMPLATE_INFO: { id: TemplateId; name: string; note: string }[] = [
  { id: "classic", name: "Классический", note: "Одна колонка, заголовки с засечками, контакты строкой под именем" },
  { id: "minimal", name: "Минималистичный", note: "Широкие поля, даты в отдельной колонке слева" },
  { id: "corporate", name: "Корпоративный", note: "Шапка-полоса с фото, контакты и навыки справа" },
  { id: "creative", name: "Креативный", note: "Цветная боковая колонка и крупное имя" },
  { id: "tech", name: "Технологичный", note: "Таймлайн опыта и навыки тегами" },
];
