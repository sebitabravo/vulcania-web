import { Mountain } from "lucide-react";

export default function Brand() {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-white bg-black text-white">
        <Mountain aria-hidden="true" strokeWidth={2.4} className="size-6" />
      </span>
      <p className="text-lg font-extrabold uppercase tracking-tight sm:text-xl">Vulcania</p>
    </div>
  );
}
