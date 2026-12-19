"use client";

import * as React from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { useEditor } from "@/lib/store/editor-store";
import { putAsset } from "@/lib/db/local";
import { useAssetUrl } from "@/components/resume/resume-document";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/controls";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/overlays";
import { toast } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";

const OUT = 600; // px, saved square photo
const VIEW = 240; // px, crop preview

/** TASKS 6.5: upload, crop (circle/square), compress on the device, store in IndexedDB. */
export function PhotoField() {
  const resume = useEditor((s) => s.resume)!;
  const update = useEditor((s) => s.update);
  const photo = resume.personal.photo;
  const url = useAssetUrl(photo?.assetId);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [img, setImg] = React.useState<HTMLImageElement | null>(null);

  const pick = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/"))
      return toast({ title: "Нужна картинка", description: "Подойдут JPG, PNG или WebP.", tone: "danger" });
    if (file.size > 15 * 1024 * 1024) return toast({ title: "Фото больше 15 МБ", description: "Выберите файл поменьше.", tone: "danger" });
    const src = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => setImg(im);
    im.onerror = () => toast({ title: "Не удалось открыть изображение", tone: "danger" });
    im.src = src;
  };

  return (
    <div className="flex items-center gap-4">
      <div
        className={cn(
          "grid size-20 shrink-0 place-items-center overflow-hidden bg-desk-deep text-ink-faint",
          photo?.crop === "circle" ? "rounded-full" : "rounded-control",
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- blob URL */}
        {url ? <img src={url} alt="Фото в резюме" className="size-full object-cover" /> : <ImagePlus className="size-6" />}
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink-soft">Фото</span>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => inputRef.current?.click()} data-testid="photo-upload">
            {url ? "Заменить" : "Загрузить фото"}
          </Button>
          {photo && (
            <Button size="sm" variant="ghost" onClick={() => update((d) => void delete d.personal.photo)}>
              <Trash2 /> Убрать
            </Button>
          )}
        </div>
        <span className="text-xs text-ink-muted">Фото хранится только в этом браузере</span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        data-testid="photo-input"
        aria-label="Фото для резюме"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {img && (
        <CropDialog
          img={img}
          initialShape={photo?.crop ?? "circle"}
          onClose={() => setImg(null)}
          onSave={async (blob, shape) => {
            const assetId = await putAsset(resume.projectId, blob, OUT, OUT);
            update((d) => void (d.personal.photo = { assetId, crop: shape }));
            setImg(null);
          }}
        />
      )}
    </div>
  );
}

function CropDialog({
  img,
  initialShape,
  onClose,
  onSave,
}: {
  img: HTMLImageElement;
  initialShape: "circle" | "square";
  onClose: () => void;
  onSave: (blob: Blob, shape: "circle" | "square") => void;
}) {
  const [zoom, setZoom] = React.useState(1);
  const [x, setX] = React.useState(50);
  const [y, setY] = React.useState(40);
  const [shape, setShape] = React.useState(initialShape);
  const canvas = React.useRef<HTMLCanvasElement>(null);

  // square crop window in source pixels
  const crop = React.useMemo(() => {
    const side = Math.min(img.naturalWidth, img.naturalHeight) / zoom;
    const sx = ((img.naturalWidth - side) * x) / 100;
    const sy = ((img.naturalHeight - side) * y) / 100;
    return { sx, sy, side };
  }, [img, zoom, x, y]);

  React.useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, VIEW, VIEW);
    ctx.drawImage(img, crop.sx, crop.sy, crop.side, crop.side, 0, 0, VIEW, VIEW);
  }, [img, crop]);

  const save = () => {
    const c = document.createElement("canvas");
    c.width = OUT;
    c.height = OUT;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, crop.sx, crop.sy, crop.side, crop.side, 0, 0, OUT, OUT);
    c.toBlob((b) => b && onSave(b, shape), "image/jpeg", 0.86);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Фото для резюме" description="Подвиньте и приблизьте так, чтобы лицо было в центре.">
        <div className="flex flex-col items-center gap-4">
          <canvas
            ref={canvas}
            width={VIEW}
            height={VIEW}
            className={cn("bg-desk-deep", shape === "circle" ? "rounded-full" : "rounded-control")}
            style={{ width: VIEW, height: VIEW }}
            data-testid="crop-preview"
          />
          <div className="flex gap-1 rounded-control bg-desk-deep p-1" role="radiogroup" aria-label="Форма фото">
            {(
              [
                ["circle", "Круг"],
                ["square", "Квадрат"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                role="radio"
                aria-checked={shape === v}
                onClick={() => setShape(v)}
                className={cn("rounded-[6px] px-3 py-1 text-sm", shape === v ? "bg-paper font-medium shadow-sm" : "text-ink-muted")}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <Slider
          label="Приближение"
          min={1}
          max={3}
          step={0.05}
          value={[zoom]}
          onValueChange={([v]) => setZoom(v)}
          format={(v) => `${Math.round(v * 100)}%`}
        />
        <Slider label="По горизонтали" min={0} max={100} step={1} value={[x]} onValueChange={([v]) => setX(v)} unit="%" />
        <Slider label="По вертикали" min={0} max={100} step={1} value={[y]} onValueChange={([v]) => setY(v)} unit="%" />
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={save} data-testid="photo-save">
            Сохранить фото
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
