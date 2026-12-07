import { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export interface MetricCardProps {
  id: string;
  title: string;
  value: string | number;
  icon: ReactNode;
  trend?: {
    value: string;
    positive: boolean;
  };
  subtitle?: string;
  onClick: (id: string) => void;
  accent?: boolean;
  loading?: boolean;
  empty?: boolean;
}

export function MetricCard({
  id,
  title,
  value,
  icon,
  trend,
  subtitle,
  onClick,
  accent = false,
  loading = false,
  empty = false,
}: MetricCardProps) {
  if (loading) {
    return (
      <div className="rounded-2xl p-5 border border-border bg-card animate-pulse h-[140px]" data-testid={`card-${id}-loading`}>
        <div className="flex items-center justify-between mb-4">
          <Skeleton className="w-10 h-10 rounded-lg" />
        </div>
        <Skeleton className="h-8 w-24 mb-2" />
        <Skeleton className="h-4 w-32" />
      </div>
    );
  }

  const isInteractive = true;

  return (
    <button
      onClick={() => isInteractive && onClick(id)}
      data-testid={`card-${id}`}
      className={`
        relative group w-full text-left rounded-2xl p-5 border flex flex-col gap-3 transition-all duration-200
         ${empty ? "bg-muted/30 border-border opacity-80" : "hover:border-[#ff6b1a]/40"}
         cursor-pointer hover:shadow-sm active:scale-[0.98]
        ${accent && !empty ? "bg-[#ff6b1a]/10 border-[#ff6b1a]/30" : "bg-card border-border"}
      `}
    >
      <div className="flex items-center justify-between w-full">
        <span className={`p-2 rounded-lg ${accent && !empty ? "bg-[#ff6b1a]/20 text-[#ff6b1a]" : "bg-muted text-muted-foreground"}`}>
          {icon}
        </span>
        {isInteractive && (
          <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
        )}
      </div>
      <div>
        {empty ? (
          <>
            <div className="text-2xl font-bold text-muted-foreground">--</div>
            <div className="text-sm text-muted-foreground">{title}</div>
            <div className="text-xs text-muted-foreground mt-0.5">No data available</div>
          </>
        ) : (
          <>
            <div className="text-2xl font-bold flex items-baseline gap-2">
              {value}
              {trend && (
                <span className={`text-xs font-medium ${trend.positive ? "text-green-500" : "text-red-500"}`}>
                  {trend.positive ? "+" : ""}{trend.value}
                </span>
              )}
            </div>
            <div className="text-sm text-muted-foreground">{title}</div>
            {subtitle && <div className="text-xs text-muted-foreground mt-0.5">{subtitle}</div>}
          </>
        )}
      </div>
    </button>
  );
}