import Image, { type StaticImageData } from "next/image";

export interface AuthHeaderProps {
  logoSrc: string | StaticImageData;
  title: string;
  description: string;
  badge?: string;
  logoWidth?: number;
  logoHeight?: number;
}

export function AuthHeader({ logoSrc, title, description, badge, logoWidth = 140, logoHeight = 36 }: AuthHeaderProps) {
  return (
    <header className="flex flex-col items-start text-left">
      <Image src={logoSrc} alt="Bizkaar" width={logoWidth} height={logoHeight} priority className="h-9 w-auto" />
      {badge && <p className="mt-8 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{badge}</p>}
      <h1 className="mt-3 text-balance font-[family-name:var(--font-bricolage)] text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mt-2 max-w-sm text-pretty text-sm leading-6 text-muted-foreground">{description}</p>
    </header>
  );
}
