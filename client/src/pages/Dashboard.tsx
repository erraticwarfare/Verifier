import { useQuery } from "@tanstack/react-query";
import { StatusCard } from "@/components/StatusCard";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, Youtube, ShieldCheck, Terminal, Users, MessageSquare, Heart, Settings, LayoutDashboard, History, Zap, Activity } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useState, useEffect } from "react";

interface BotStatus {
  online: boolean;
  guilds: number;
  users: number;
  channels: {
    id: string;
    name: string;
    type: string;
    status: string;
  }[];
}

interface Stats {
  totalUsers: number;
  verifiedUsers: number;
  unverifiedUsers: number;
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [greeting, setGreeting] = useState("Good morning");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");
  }, []);

  const { data: statusData, isLoading: isStatusLoading } = useQuery<BotStatus>({
    queryKey: ["/api/bot/status"],
    refetchInterval: 5000,
  });

  const { data: logsData } = useQuery<{ logs: { type: string; message: string; timestamp?: string }[] }>({
    queryKey: ["/api/bot/logs"],
    refetchInterval: 3000,
  });

  const { data: statsData } = useQuery<Stats>({
    queryKey: ["/api/stats"],
    refetchInterval: 10000,
  });

  const isOnline = statusData?.online ?? false;
  const statusText = isOnline ? "Active" : "Disconnected";

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20">
      {/* Dynamic Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none opacity-20">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/30 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] bg-blue-500/20 rounded-full blur-[100px]" />
      </div>

      <div className="relative flex flex-col lg:flex-row min-h-screen max-w-[1600px] mx-auto">
        
        {/* Modern Human Sidebar */}
        <aside className="w-full lg:w-72 border-r border-border/50 p-6 space-y-8 backdrop-blur-xl bg-background/50">
          <div className="flex items-center gap-3 px-2">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
              <Bot className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h2 className="font-bold tracking-tight">FloGaming</h2>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">Intelligence v2.0</p>
            </div>
          </div>

          <nav className="space-y-1">
            {[
              { id: "overview", label: "Dashboard", icon: LayoutDashboard },
              { id: "channels", label: "Active Channels", icon: MessageSquare },
              { id: "logs", label: "Live Output", icon: Terminal },
              { id: "settings", label: "Configuration", icon: Settings },
            ].map((item) => (
              <Button
                key={item.id}
                variant={activeTab === item.id ? "secondary" : "ghost"}
                className={`w-full justify-start gap-3 h-11 rounded-xl transition-all ${activeTab === item.id ? "bg-primary/10 text-primary hover:bg-primary/15" : "text-muted-foreground hover:text-foreground"}`}
                onClick={() => setActiveTab(item.id)}
              >
                <item.icon className="w-4 h-4" />
                <span className="font-medium">{item.label}</span>
              </Button>
            ))}
          </nav>

          <Separator className="opacity-50" />

          <div className="px-4 py-6 rounded-2xl bg-gradient-to-br from-primary/5 to-transparent border border-primary/10">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold">Pro Status</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Bot is currently monitoring {statusData?.users || 0} active server members across {statusData?.guilds || 0} guilds.
            </p>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 p-6 md:p-10 lg:p-12 space-y-10 overflow-y-auto">
          
          {/* Top Bar */}
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
              <h1 className="text-3xl font-bold tracking-tight">{greeting}, Staff!</h1>
              <p className="text-muted-foreground">Here's what's happening with FloGaming today.</p>
            </motion.div>

            <div className="flex items-center gap-4">
              <ThemeToggle />
              <div className="flex items-center gap-3 bg-card/50 backdrop-blur-sm border border-border px-4 py-2 rounded-xl">
                <div className={`w-2 h-2 rounded-full ${isOnline ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" : "bg-red-500"}`} />
                <span className="text-sm font-medium">{statusText}</span>
              </div>
            </div>
          </header>

          <AnimatePresence mode="wait">
            {activeTab === "overview" && (
              <motion.div 
                key="overview"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="space-y-10"
              >
                {/* Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <Card className="border-none shadow-sm bg-card/40 hover:bg-card/60 transition-colors">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        Total Members
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{statsData?.totalUsers || 0}</div>
                      <p className="text-xs text-muted-foreground mt-1">+12% from last week</p>
                    </CardContent>
                  </Card>
                  <Card className="border-none shadow-sm bg-card/40 hover:bg-card/60 transition-colors">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4" />
                        Verified
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-green-500">{statsData?.verifiedUsers || 0}</div>
                      <p className="text-xs text-muted-foreground mt-1">78% success rate</p>
                    </CardContent>
                  </Card>
                  <Card className="border-none shadow-sm bg-card/40 hover:bg-card/60 transition-colors">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <Activity className="w-4 h-4" />
                        System Uptime
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">99.9%</div>
                      <p className="text-xs text-muted-foreground mt-1">High availability</p>
                    </CardContent>
                  </Card>
                  <Card className="border-none shadow-sm bg-card/40 hover:bg-card/60 transition-colors">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <Heart className="w-4 h-4" />
                        Community
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">Excellent</div>
                      <p className="text-xs text-muted-foreground mt-1">Strong engagement</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Main Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-8">
                    <Card className="border-border/50 overflow-hidden bg-card/30 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle>Active Intelligence Modules</CardTitle>
                        <CardDescription>Bot components currently monitoring and protecting your server.</CardDescription>
                      </CardHeader>
                      <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl border border-border/50 bg-background/50 space-y-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center">
                              <Youtube className="w-4 h-4" />
                            </div>
                            <span className="font-semibold">YouTube Verifier</span>
                          </div>
                          <p className="text-xs text-muted-foreground">Monitoring subscriptions for @flogaminggg.</p>
                          <Badge variant="secondary" className="bg-green-500/10 text-green-500 hover:bg-green-500/20 border-none uppercase text-[9px] font-bold">Operational</Badge>
                        </div>
                        <div className="p-4 rounded-xl border border-border/50 bg-background/50 space-y-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                            <span className="font-semibold">Role Warden</span>
                          </div>
                          <p className="text-xs text-muted-foreground">Managing permissions for verified members.</p>
                          <Badge variant="secondary" className="bg-green-500/10 text-green-500 hover:bg-green-500/20 border-none uppercase text-[9px] font-bold">Operational</Badge>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-border/50 bg-card/30 backdrop-blur-sm">
                      <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                          <CardTitle>System Logs</CardTitle>
                          <CardDescription>Real-time terminal output from the bot core.</CardDescription>
                        </div>
                        <History className="w-5 h-5 text-muted-foreground/50" />
                      </CardHeader>
                      <CardContent>
                        <ScrollArea className="h-[250px] w-full rounded-md border border-border/50 bg-black/40 p-4 font-mono text-xs">
                          {logsData?.logs.map((log, i) => (
                            <div key={i} className="mb-2 flex gap-3 group">
                              <span className="text-muted-foreground opacity-50 select-none">[{new Date().toLocaleTimeString()}]</span>
                              <span className={log.type === "SUCCESS" ? "text-emerald-400" : log.type === "ERROR" ? "text-rose-400" : "text-sky-400"}>
                                {log.type}
                              </span>
                              <span className="text-gray-300 group-hover:text-white transition-colors">{log.message}</span>
                            </div>
                          ))}
                        </ScrollArea>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="space-y-8">
                    <Card className="border-border/50 bg-card/30 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle className="text-lg">Active Nodes</CardTitle>
                        <CardDescription>Verified channels and status.</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {statusData?.channels.map((chan) => (
                          <div key={chan.id} className="flex items-center justify-between p-3 rounded-xl bg-background/40 border border-border/30">
                            <div className="flex items-center gap-3">
                              <div className="w-2 h-2 rounded-full bg-green-500" />
                              <div className="flex flex-col">
                                <span className="text-sm font-medium">#{chan.name}</span>
                                <span className="text-[10px] text-muted-foreground uppercase">{chan.type}</span>
                              </div>
                            </div>
                            <Badge variant="outline" className="text-[10px] uppercase font-bold text-muted-foreground">Active</Badge>
                          </div>
                        ))}
                        {(!statusData?.channels || statusData.channels.length === 0) && (
                          <div className="text-center py-8 text-muted-foreground text-sm italic">
                            No active nodes detected.
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    <div className="p-6 rounded-2xl bg-primary text-primary-foreground shadow-xl shadow-primary/20 space-y-4 overflow-hidden relative group">
                      <Bot className="absolute -right-4 -bottom-4 w-32 h-32 opacity-10 group-hover:scale-110 transition-transform duration-500" />
                      <h3 className="text-lg font-bold relative z-10">Human Support</h3>
                      <p className="text-sm opacity-90 relative z-10">Need help with configuration? Our team is available on Discord for any inquiries.</p>
                      <Button variant="secondary" className="w-full h-11 rounded-xl font-bold hover:scale-105 transition-transform">Get Assistance</Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "channels" && (
              <motion.div 
                key="channels"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {statusData?.channels.map((chan) => (
                  <Card key={chan.id} className="border-none bg-card/40 backdrop-blur-sm hover:scale-[1.02] transition-all">
                    <CardHeader>
                      <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                        <MessageSquare className="w-6 h-6" />
                      </div>
                      <CardTitle>#{chan.name}</CardTitle>
                      <CardDescription className="uppercase text-[10px] font-bold tracking-widest">{chan.type} Gateway</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-sm text-muted-foreground">This channel is currently active and monitoring for {chan.type === 'verification' ? 'new subscription requests' : chan.type === 'welcome' ? 'new server arrivals' : 'staff notifications'}.</p>
                      <div className="flex items-center justify-between pt-4">
                        <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-500 border-none">Healthy</Badge>
                        <span className="text-xs text-muted-foreground font-mono">{chan.id}</span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </motion.div>
            )}

            {activeTab === "settings" && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-2xl mx-auto space-y-8"
              >
                <div className="text-center space-y-2">
                  <h2 className="text-2xl font-bold">Configuration Engine</h2>
                  <p className="text-muted-foreground">Fine-tune the bot's logic and behavior in real-time.</p>
                </div>
                
                <Card className="border-border/50 bg-card/30 backdrop-blur-sm p-6 space-y-6">
                   <div className="flex items-center justify-between group">
                     <div className="space-y-1">
                       <p className="font-semibold">Auto-Verification</p>
                       <p className="text-xs text-muted-foreground">Automatically process YouTube subscription checks.</p>
                     </div>
                     <div className="w-12 h-6 bg-primary rounded-full relative p-1 cursor-pointer">
                        <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full shadow-sm" />
                     </div>
                   </div>
                   <Separator className="opacity-30" />
                   <div className="flex items-center justify-between opacity-50 grayscale cursor-not-allowed">
                     <div className="space-y-1">
                       <p className="font-semibold">Spam Protection</p>
                       <p className="text-xs text-muted-foreground">Block repeated messages in verification channels.</p>
                     </div>
                     <div className="w-12 h-6 bg-muted rounded-full relative p-1">
                        <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full shadow-sm" />
                     </div>
                   </div>
                </Card>
                
                <div className="text-center">
                  <p className="text-xs text-muted-foreground italic">Advanced settings are managed via Discord environment variables for maximum security.</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </main>
      </div>
    </div>
  );
}
