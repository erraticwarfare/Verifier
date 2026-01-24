import { useBotStatus } from "@/hooks/use-bot-status";
import { StatusCard } from "@/components/StatusCard";
import { motion } from "framer-motion";
import { Bot, Youtube, ShieldCheck, Terminal } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function Dashboard() {
  const { data, isLoading, error } = useBotStatus();

  const isOnline = data?.botConnected ?? false;
  const statusText = isOnline ? "Online" : "Offline";
  const systemStatus = data?.status || "System initializing...";

  return (
    <div className="min-h-screen bg-background p-6 md:p-12 lg:p-16 transition-colors duration-300">
      <div className="max-w-5xl mx-auto space-y-12">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold uppercase tracking-wider"
            >
              <Bot className="w-3 h-3" />
              <span>FloGaming Bot</span>
            </motion.div>
            <motion.h1 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-4xl md:text-5xl font-bold tracking-tight text-foreground"
            >
              System Status
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-lg text-muted-foreground max-w-xl"
            >
              Real-time monitoring for YouTube subscription verification services.
            </motion.p>
          </div>

          <div className="flex items-center gap-4">
            <ThemeToggle />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className="flex items-center gap-3 bg-card border border-border px-5 py-3 rounded-2xl shadow-sm"
            >
              <div className={`w-3 h-3 rounded-full ${isOnline ? "bg-green-500 animate-pulse" : "bg-red-500"}`} />
              <span className="font-medium">{statusText}</span>
            </motion.div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <StatusCard 
            label="Bot Connection" 
            value={statusText} 
            status={isOnline ? "online" : "offline"}
            icon="server"
          />
          <StatusCard 
            label="System Health" 
            value="Stable" 
            status={isLoading ? undefined : "online"}
            icon="activity"
          />
          <StatusCard 
            label="Last Checked" 
            value="Just now" 
            icon="clock"
          />
        </div>

        {/* Features Preview */}
        <div className="space-y-6">
          <h2 className="text-2xl font-semibold tracking-tight">Active Modules</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* YouTube Module */}
            <motion.div 
              whileHover={{ y: -4 }}
              className="group p-6 rounded-2xl bg-gradient-to-br from-red-50 to-white dark:from-red-950/20 dark:to-background border border-border hover:border-red-200/50 transition-all"
            >
              <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-900/30 text-red-600 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <Youtube className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-semibold mb-2">YouTube Verification</h3>
              <p className="text-muted-foreground mb-4">
                Automatically checks new members for subscription to FloGaminggg channel.
              </p>
              <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground/70 bg-background/50 p-2 rounded border border-border/50">
                <span>Target:</span>
                <span className="text-foreground">@flogaminggg</span>
              </div>
            </motion.div>

            {/* Verification Module */}
            <motion.div 
              whileHover={{ y: -4 }}
              className="group p-6 rounded-2xl bg-gradient-to-br from-blue-50 to-white dark:from-blue-950/20 dark:to-background border border-border hover:border-blue-200/50 transition-all"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Role Management</h3>
              <p className="text-muted-foreground mb-4">
                Assigns verified roles to authenticated subscribers automatically.
              </p>
              <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground/70 bg-background/50 p-2 rounded border border-border/50">
                <span>Action:</span>
                <span className="text-foreground">Grant Role (1194...)</span>
              </div>
            </motion.div>

          </div>
        </div>

        {/* Console/Logs visual placeholder */}
        <div className="rounded-2xl border border-border bg-black/5 dark:bg-white/5 p-6 font-mono text-sm overflow-hidden">
           <div className="flex items-center gap-2 mb-4 text-muted-foreground border-b border-border/10 pb-2">
             <Terminal className="w-4 h-4" />
             <span>System Output</span>
           </div>
           <div className="space-y-2 text-muted-foreground/80">
             <div className="flex gap-3">
               <span className="text-blue-500">[INFO]</span>
               <span>Initializing monitoring service...</span>
             </div>
             <div className="flex gap-3">
               <span className="text-blue-500">[INFO]</span>
               <span>Connecting to Discord Gateway...</span>
             </div>
             {isOnline ? (
               <div className="flex gap-3">
                 <span className="text-green-500">[SUCCESS]</span>
                 <span>Bot connected successfully as FloGaming Bot</span>
               </div>
             ) : (
                <div className="flex gap-3">
                 <span className="text-yellow-500">[WAITING]</span>
                 <span>Waiting for bot connection...</span>
               </div>
             )}
             <div className="flex gap-3 animate-pulse">
               <span className="text-gray-500">_</span>
             </div>
           </div>
        </div>

      </div>
    </div>
  );
}
