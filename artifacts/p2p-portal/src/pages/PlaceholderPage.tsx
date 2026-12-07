import { Construction } from "lucide-react";

export default function PlaceholderPage({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
      <div className="w-14 h-14 rounded-2xl bg-[#ff6b1a]/10 flex items-center justify-center mb-4">
        <Construction className="w-7 h-7 text-[#ff6b1a]" />
      </div>
      <h1 className="text-xl font-bold text-foreground mb-2">{title}</h1>
      <p className="text-sm text-muted-foreground max-w-sm">{desc}</p>
      <div className="mt-4 text-[11px] text-muted-foreground/50 font-mono bg-card border border-border rounded-lg px-3 py-1.5">
        Module in active development
      </div>
    </div>
  );
}
