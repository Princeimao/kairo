import { cn } from "@/lib/utils";

export function AuthCard({
  className,
  innerRef,
  children,
}: {
  className?: string;
  innerRef?: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden auth-scene px-4 py-12">
      <div
        ref={innerRef}
        className={cn(
          "relative w-full max-w-md rounded-2xl border border-white/10 auth-sheet p-8 text-center shadow-2xl backdrop-blur-xl",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn("size-4 animate-spin", className)}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z"
      />
    </svg>
  );
}
