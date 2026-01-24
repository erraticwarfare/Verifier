import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Activity, Server, Clock, CheckCircle2, XCircle } from "lucide-react";

interface StatusCardProps {
  label: string;
  value: string;
  status?: "online" | "offline" | "idle";
  icon?: "server" | "activity" | "clock";
  className?: string;
}

export function StatusCard({ label, value, status, icon = "activity", className }: StatusCardProps) {
  const Icon = icon === "server" ? Server : icon === "clock" ? Clock : Activity;
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "bg-card rounded-2xl p-6 border border-border/50 shadow-sm hover:shadow-md transition-shadow",
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <h3 className="text-2xl font-semibold tracking-tight">{value}</h3>
        </div>
        <div className={cn(
          "p-2.5 rounded-xl bg-secondary/50",
          status === "online" && "bg-green-50 text-green-600 dark:bg-green-900/20 dark:text-green-400",
          status === "offline" && "bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400"
        )}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
      
      {status && (
        <div className="mt-4 flex items-center gap-2 text-sm font-medium">
          {status === "online" ? (
            <>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
              </span>
              <span className="text-green-600 dark:text-green-400">Operational</span>
            </>
          ) : (
            <>
              <XCircle className="w-4 h-4 text-red-500" />
              <span className="text-red-600 dark:text-red-400">Disconnected</span>
            </>
          )}
        </div>
      )}
    </motion.div>
  );
}
