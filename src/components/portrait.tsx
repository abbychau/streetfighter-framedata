import { cn } from "cn";
import Image from "next/image";

/** 角色頭像（public/characters，來自官網）。名稱必定寫在旁邊，因此沒有替代文字 */
export function Portrait({ slug, className, eager = false }: { slug: string; className?: string; eager?: boolean }) {
  return (
    <Image
      src={`/characters/${slug}.webp`}
      alt=""
      width={224}
      height={224}
      unoptimized // 靜態網站沒有圖片伺服器
      loading={eager ? "eager" : "lazy"}
      className={cn("shrink-0 bg-muted object-cover", className)}
    />
  );
}
