import { FOOTER } from "./comic/ui";

/** The frame of every party screen: a title, the screen, and an orange footer. */
export function PartyShell({
  title,
  compact = false,
  aside,
  footer,
  children,
}: {
  title: string;
  /** Sets the title smaller on a phone, to leave room for a longer `aside`. */
  compact?: boolean;
  /** Top right. */
  aside?: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-none items-center justify-between gap-3 px-4 pt-[9px] lg:mx-auto lg:w-full lg:max-w-[1344px] lg:px-8 lg:pt-3.5 lg:pb-2.5 keyboard-up:hidden">
        <h1
          className={`flex-none font-extrabold leading-[1.15] whitespace-nowrap lg:text-[46px] lg:leading-[1.1] ${
            compact ? "text-[25px]" : "text-[34px]"
          }`}
        >
          {title}
        </h1>
        {aside && (
          <div className="flex min-w-0 items-center gap-2 text-right text-[16px] font-bold leading-[1.2] lg:gap-5 lg:text-[18px]">
            {aside}
          </div>
        )}
      </header>
      {children}
      <footer className={`${FOOTER} pb-3.5 lg:py-5`}>
        <div className="mx-auto flex w-full flex-col gap-2.5 lg:max-w-2xl">{footer}</div>
      </footer>
    </div>
  );
}

/** A problem worth stopping for, such as a wrong room code. */
export function PartyError({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-md border-4 border-ink bg-paper px-3 py-2 text-center text-[16px] font-bold text-wrong"
    >
      {children}
    </p>
  );
}
