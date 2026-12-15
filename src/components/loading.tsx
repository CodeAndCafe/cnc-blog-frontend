export default function Loading() {
  return (
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[var(--surface-page)] before:absolute before:left-0 before:top-0 before:z-[-1] before:h-full before:w-[100px] before:animate-cnc-loading-move before:bg-[var(--surface-page)] before:content-['']">
      <span className="relative text-[80px] uppercase leading-none tracking-[5px] mix-blend-difference">
        Loading
      </span>
    </div>
  );
}
