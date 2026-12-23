export interface AuthFooterProps {
  privacyHref?: string;
  termsHref?: string;
  supportHref?: string;
  copyright?: string;
}

export function AuthFooter({ privacyHref, termsHref, supportHref, copyright = "\u00A9 Bizkaar" }: AuthFooterProps) {
  const items = [
    ["Privacy Policy", privacyHref],
    ["Terms of Service", termsHref],
    ["Help", supportHref],
  ] as const;
  const base = "inline-flex min-h-11 items-center rounded-md px-2";
  return (
    <footer className="flex flex-col items-center text-center text-xs text-muted-foreground">
      <nav aria-label="Legal and support" className="flex flex-wrap justify-center gap-x-3">
        {items.map(([label, href]) =>
          href ? (
            <a key={label} href={href} className={`${base} hover:text-primary focus-visible:outline-2 focus-visible:outline-primary`}>{label}</a>
          ) : (
            <span key={label} className={base}>{label} (link not set)</span>
          ),
        )}
      </nav>
      <p>{copyright}</p>
    </footer>
  );
}
