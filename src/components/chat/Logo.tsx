import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8 shrink-0", className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path
        d="M18 20h28a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H31l-9 7v-7h-4a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6z"
        className="fill-primary-foreground"
      />
      <circle cx="24" cy="33" r="3" className="fill-primary" />
      <circle cx="32" cy="33" r="3" className="fill-primary" />
      <circle cx="40" cy="33" r="3" className="fill-primary" />
    </svg>
  );
}
