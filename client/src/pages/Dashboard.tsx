import { useQuery, useMutation } from "@tanstack/react-query";
import { StatusCard } from "@/components/StatusCard";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, Youtube, ShieldCheck, Terminal, Users, MessageSquare, Heart, Settings as SettingsIcon, LayoutDashboard, History, Zap, Activity, LogIn, LogOut, CheckCircle2, XCircle, Bell, RefreshCw, Bug } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useState, useEffect } from "react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface BotStatus {
  online: boolean;
  guilds: number;
  users: number;
  channels: {
    id: string;
    name: string;
    type: string;
    status: string;
  }[] | undefined;
}

interface Stats {
  totalUsers: number;
  verifiedUsers: number;
  unverifiedUsers: number;
}

interface DiscordUser {
  id: string;
  username: string;
  avatar: string;
  guilds?: { id: string; permissions: string }[];
}

interface VerifiedUser {
  id: number;
  discordId: string;
  youtubeChannelId: string;
  isSubscribed: boolean;
  username?: string;
}

interface Settings {
  autoVerify: boolean;
  manualReview: boolean;
  ephemeralResponses: boolean;
  smartCleanup: boolean;
  welcomeMessages: boolean;
  staffLogging: boolean;
  streakTracking: boolean;
  dmNotifications: boolean;
  roleSync: boolean;
  debugMode: boolean;
  verifyChannelId?: string;
  welcomeChannelId?: string;
  staffChannelId?: string;
  verifiedRoleId?: string;
  unverifiedRoleId?: string;
  cmd_verify?: boolean;
  cmd_streaks?: boolean;
  cmd_easteregg?: boolean;
  cmd_history?: boolean;
  cmd_status?: boolean;
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [greeting, setGreeting] = useState("Good morning");
  const [showBypassDialog, setShowBypassDialog] = useState(false);
  const [bypassPassword, setBypassPassword] = useState("");
  const [isBypassed, setIsBypassed] = useState(false);
  const [selectedGuild, setSelectedGuild] = useState<string | null>(null);
  const [editingModule, setEditingModule] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    // Check if a guild was already selected in this session
    const savedGuild = localStorage.getItem("selected_guild_id");
    if (savedGuild) setSelectedGuild(savedGuild);
  }, []);

  const handleGuildSelect = (guildId: string) => {
    setSelectedGuild(guildId);
    localStorage.setItem("selected_guild_id", guildId);
  };

  const [bypassGuildId, setBypassGuildId] = useState("");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");
  }, []);

  const { data: user, isLoading: isUserLoading } = useQuery<DiscordUser>({
    queryKey: ["/api/user"],
    retry: false,
  });

  const { data: statusData } = useQuery<BotStatus>({
    queryKey: ["/api/bot/status"],
    refetchInterval: 5000,
  });

  const { data: logsData } = useQuery<{ logs: { type: string; message: string; timestamp?: string }[] }>({
    queryKey: ["/api/bot/logs"],
    refetchInterval: 2000,
  });

  const { data: statsData } = useQuery<Stats>({
    queryKey: ["/api/stats"],
    refetchInterval: 10000,
  });

  const { data: verifiedUsersData } = useQuery<VerifiedUser[]>({
    queryKey: ["/api/verified-users"],
    enabled: activeTab === "verified",
  });

  const { data: settings, isLoading: isSettingsLoading } = useQuery<Settings>({
    queryKey: ["/api/settings"],
  });

  const updateSettingsMutation = useMutation({
    mutationFn: (newSettings: Partial<Settings>) => apiRequest("PATCH", "/api/settings", newSettings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Settings updated", description: "Changes have been synchronized with the bot." });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/logout"),
    onSuccess: () => {
      queryClient.setQueryData(["/api/user"], null);
      toast({ title: "Logged out", description: "You have been signed out of the dashboard." });
      window.location.reload();
    },
  });

  const isOnline = statusData?.online || false;
  const statusText = isOnline ? "Connected" : "Reconnecting...";

  // Simple permission check: Any staff member (authenticated via Discord) or the Bypass user can access
  const isAuthenticated = !!user || isBypassed;
  const isDashboardAdmin = isBypassed || (user?.guilds?.some((g: any) => g.isAdmin && g.botInGuild));

  if (isUserLoading) return <div className="min-h-screen flex items-center justify-center"><Activity className="animate-spin" /></div>;

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center space-y-8 relative overflow-hidden">
        {/* Animated background blobs */}
        <div className="absolute top-0 -left-4 w-72 h-72 bg-primary/20 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob" />
        <div className="absolute top-0 -right-4 w-72 h-72 bg-blue-500/20 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000" />
        <div className="absolute -bottom-8 left-20 w-72 h-72 bg-purple-500/20 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000" />

        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-24 h-24 rounded-3xl bg-primary flex items-center justify-center shadow-2xl shadow-primary/40 relative z-10"
        >
          <Bot className="w-14 h-14 text-primary-foreground" />
        </motion.div>
        
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="space-y-4 relative z-10"
        >
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tighter">
            The Dashboard for <br />
            <span className="bg-gradient-to-r from-primary via-blue-400 to-indigo-500 bg-clip-text text-transparent animate-gradient-x">Verifier Bot</span>
          </h1>
          <p className="text-muted-foreground max-w-sm mx-auto text-lg font-medium">Secure administrator access for the Verifier bot ecosystem.</p>
        </motion.div>

        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="relative z-10"
        >
          <Button 
            size="lg" 
            className="h-16 px-10 rounded-2xl gap-3 font-bold text-xl hover:scale-105 active:scale-95 transition-all shadow-xl shadow-primary/20 group" 
            onClick={() => window.open("/api/auth/discord", "_blank")}
          >
            <LogIn className="w-6 h-6 group-hover:rotate-12 transition-transform" />
            Login with Discord
          </Button>
        </motion.div>

        {/* Secret Bypass Button */}
        <div className="absolute bottom-4 right-4">
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-[10px] opacity-10 hover:opacity-50 transition-opacity" 
            onClick={() => setShowBypassDialog(true)}
          >
            Bypass
          </Button>
        </div>

        {showBypassDialog && (
          <div className="fixed inset-0 bg-background/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <Card className="w-full max-w-sm p-8 space-y-6 shadow-2xl border-primary/20">
                <CardHeader className="p-0 text-center">
                  <CardTitle className="text-2xl font-bold">Bypass Access</CardTitle>
                  <CardDescription>Enter the developer passkey and target server ID.</CardDescription>
                </CardHeader>
                <div className="space-y-4">
                  <input 
                    type="text" 
                    placeholder="Discord Server ID..." 
                    className="w-full h-12 px-4 bg-muted rounded-xl border border-border focus:ring-2 focus:ring-primary outline-none transition-all"
                    value={bypassGuildId}
                    onChange={(e) => setBypassGuildId(e.target.value)}
                  />
                  <input 
                    type="password" 
                    placeholder="Enter password..." 
                    className="w-full h-12 px-4 bg-muted rounded-xl border border-border focus:ring-2 focus:ring-primary outline-none transition-all"
                    value={bypassPassword}
                    onChange={(e) => setBypassPassword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (bypassPassword === "FlogamingGG!12" || bypassPassword === "IForgotThePass")) {
                        setIsBypassed(true);
                        if (bypassGuildId) {
                          handleGuildSelect(bypassGuildId);
                          setActiveTab("overview");
                        }
                      }
                    }}
                  />
                        <div className="flex gap-3">
                          <Button variant="outline" className="flex-1 h-12 rounded-xl" onClick={() => setShowBypassDialog(false)}>Cancel</Button>
                          <Button className="flex-1 h-12 rounded-xl" onClick={() => {
                            if (bypassPassword === "FlogamingGG!12" || bypassPassword === "IForgotThePass") {
                              setIsBypassed(true);
                              if (bypassGuildId) {
                                handleGuildSelect(bypassGuildId);
                                setActiveTab("overview");
                              }
                            } else {
                              toast({ variant: "destructive", title: "Incorrect password" });
                            }
                          }}>Confirm</Button>
                        </div>
                </div>
              </Card>
            </motion.div>
          </div>
        )}
      </div>
    );
  }

  if (isAuthenticated && !selectedGuild) {
    const guilds = user?.guilds || [];
    return (
      <div className="min-h-screen bg-background p-6 md:p-12 flex flex-col items-center justify-center space-y-12">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-4">
          <h1 className="text-4xl font-black tracking-tight">Select a Server</h1>
          <p className="text-muted-foreground text-lg">Choose a server to manage its verification settings.</p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl w-full">
          {guilds.length > 0 ? guilds.map((guild: any, i: number) => {
            const isAccessible = guild.isAdmin && guild.botInGuild;
            return (
              <motion.div
                key={guild.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card 
                  className={`group relative overflow-hidden transition-all duration-300 border-2 ${isAccessible ? "hover:border-primary cursor-pointer hover:shadow-2xl hover:shadow-primary/10 hover:-translate-y-1" : "opacity-40 grayscale pointer-events-none border-transparent"}`}
                  onClick={() => isAccessible && handleGuildSelect(guild.id)}
                >
                  <CardHeader className="flex flex-row items-center gap-4 space-y-0">
                    <div className="w-16 h-16 rounded-2xl bg-muted border-2 border-border overflow-hidden flex-shrink-0 relative">
                      {guild.icon ? (
                        <img src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png`} alt={guild.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary font-black text-2xl">{guild.name[0]}</div>
                      )}
                      {!isAccessible && (
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                          <ShieldCheck className="w-6 h-6 text-white/40" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-lg font-bold truncate">{guild.name}</CardTitle>
                      <CardDescription className="text-xs font-semibold uppercase tracking-wider">
                        {guild.isAdmin ? (guild.botInGuild ? "Active" : "Bot Missing") : "Unauthorized"}
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <div className={`h-1 w-full bg-primary transform origin-left transition-transform duration-500 scale-x-0 ${isAccessible && "group-hover:scale-x-100"}`} />
                </Card>
              </motion.div>
            );
          }) : (
            <div className="col-span-full text-center p-12 bg-card/30 rounded-3xl border-2 border-dashed border-border">
              <p className="text-muted-foreground">No servers found. Make sure the bot is in your server.</p>
              {isBypassed && (
                    <div className="flex flex-col items-center gap-4 mt-6">
                  <div className="flex items-center gap-2 p-3 bg-primary/5 border border-primary/20 rounded-xl">
                    <ShieldCheck className="w-5 h-5 text-primary" />
                    <span className="text-sm font-bold font-mono text-primary">{bypassGuildId || "1194016111730098186"}</span>
                  </div>
                  <Button size="lg" className="h-12 px-8 rounded-xl font-bold shadow-xl shadow-primary/20 hover-elevate active-elevate-2" onClick={() => handleGuildSelect(bypassGuildId || "1194016111730098186")}>
                    Access Dashboard
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        <Button variant="ghost" className="gap-2 text-muted-foreground" onClick={() => logoutMutation.mutate()}>
          <LogOut className="w-4 h-4" /> Sign out
        </Button>
      </div>
    );
  }

  const mockUser = {
    id: "0",
    username: "Admin (Bypass)",
    avatar: "",
  };

  const activeUser = user || mockUser;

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
              <h2 className="font-bold tracking-tight">Verifier Bot</h2>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">V2.1</p>
            </div>
          </div>

          <nav className="space-y-1">
            {[
              { id: "overview", label: "Dashboard", icon: LayoutDashboard },
              { id: "verified", label: "Verified Users", icon: Users },
              { id: "channels", label: "Active Channels", icon: MessageSquare },
              { id: "logs", label: "Live Output", icon: Terminal },
              { id: "settings", label: "Configuration", icon: SettingsIcon },
            ].map((item, i) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: i * 0.05 }}
              >
                <Button
                  variant={activeTab === item.id ? "secondary" : "ghost"}
                  className={`w-full justify-start gap-3 h-11 rounded-xl transition-all ${activeTab === item.id ? "bg-primary/10 text-primary hover:bg-primary/15" : "text-muted-foreground hover:text-foreground"}`}
                  onClick={() => setActiveTab(item.id)}
                >
                  <item.icon className="w-4 h-4" />
                  <span className="font-medium">{item.label}</span>
                </Button>
              </motion.div>
            ))}
          </nav>

          <Separator className="opacity-50" />

          <div className="px-4 py-6 rounded-2xl bg-gradient-to-br from-primary/5 to-transparent border border-primary/10">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold">Pro Status</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Monitoring {statusData?.users || 0} active members across {statusData?.guilds || 0} guilds. System health is optimal.
            </p>
          </div>

          <div className="mt-auto pt-4 flex items-center justify-between px-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-muted border border-border overflow-hidden">
                {activeUser.avatar ? (
                  <img src={`https://cdn.discordapp.com/avatars/${activeUser.id}/${activeUser.avatar}.png`} alt={activeUser.username} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-primary/20 text-primary font-bold">A</div>
                )}
              </div>
              <span className="text-xs font-semibold">{activeUser.username}</span>
            </div>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => logoutMutation.mutate()}>
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 p-6 md:p-10 lg:p-12 space-y-10 overflow-y-auto">
          
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <motion.div 
              initial={{ opacity: 0, x: -20 }} 
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            >
              <h1 className="text-3xl font-bold tracking-tight">{greeting}, {activeUser.username}!</h1>
              <p className="text-muted-foreground">Admin panel synchronized. System time: {new Date().toLocaleTimeString()}</p>
            </motion.div>

            <motion.div 
              className="flex items-center gap-4"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, ease: "easeOut", delay: 0.2 }}
            >
              <ThemeToggle />
              <div className="flex items-center gap-3 bg-card/50 backdrop-blur-sm border border-border px-4 py-2 rounded-xl">
                <div className={`w-2 h-2 rounded-full ${isOnline ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" : "bg-red-500"}`} />
                <span className="text-sm font-medium">{statusText}</span>
              </div>
            </motion.div>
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
                  {[
                    { title: "Total Members", value: statsData?.totalUsers || 0, icon: Users, sub: "Authenticated via system", color: "" },
                    { title: "Verified", value: statsData?.verifiedUsers || 0, icon: ShieldCheck, sub: "Active subscribers", color: "text-green-500" },
                    { title: "Bot Connections", value: statusData?.guilds || 0, icon: Activity, sub: "Active guilds", color: "" },
                    { title: "Latency", value: "24ms", icon: Zap, sub: "Real-time sync", color: "" }
                  ].map((stat, i) => (
                    <motion.div
                      key={stat.title}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: i * 0.1 }}
                    >
                      <Card className="border-none shadow-sm bg-card/40 hover:bg-card/60 transition-colors">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                            <stat.icon className="w-4 h-4" />
                            {stat.title}
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
                          <p className="text-xs text-muted-foreground mt-1">{stat.sub}</p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>

                {/* Main Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-8">
                    <Card className="border-border/50 overflow-hidden bg-card/30 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle>Core Modules</CardTitle>
                        <CardDescription>Operational status of bot sub-systems.</CardDescription>
                      </CardHeader>
                      <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl border border-border/50 bg-background/50 space-y-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center">
                              <Youtube className="w-4 h-4" />
                            </div>
                            <span className="font-semibold">Verification Core</span>
                          </div>
                          <p className="text-xs text-muted-foreground">Automated checks against @flogaminggg.</p>
                          <Badge variant="secondary" className="bg-green-500/10 text-green-500 border-none text-[9px] font-bold">STABLE</Badge>
                        </div>
                        <div className="p-4 rounded-xl border border-border/50 bg-background/50 space-y-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                            <span className="font-semibold">Role Warden</span>
                          </div>
                          <p className="text-xs text-muted-foreground">Permissions management synchronization.</p>
                          <Badge variant="secondary" className="bg-green-500/10 text-green-500 border-none text-[9px] font-bold">STABLE</Badge>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="space-y-8">
                    <Card className="border-border/50 bg-card/30 backdrop-blur-sm">
                      <CardHeader>
                        <CardTitle className="text-lg">Gateway Status</CardTitle>
                        <CardDescription>Active Discord channel nodes.</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {statusData?.channels?.map((chan) => (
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
                        )) || (
                          <div className="text-center py-8 text-muted-foreground text-sm italic">
                            No active nodes detected.
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "verified" && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                <Card className="border-border/50 bg-card/30 backdrop-blur-sm">
                  <CardHeader>
                    <CardTitle>Verified Users</CardTitle>
                    <CardDescription>List of users who have successfully verified their subscription.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="rounded-xl border border-border/50 overflow-hidden">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-muted/50 border-b border-border/50">
                            <th className="px-4 py-3 text-left font-semibold">Username</th>
                            <th className="px-4 py-3 text-left font-semibold">Discord ID</th>
                            <th className="px-4 py-3 text-left font-semibold">YouTube Channel ID</th>
                            <th className="px-4 py-3 text-left font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                          {verifiedUsersData?.map((user) => (
                            <tr key={user.id} className="hover:bg-muted/30 transition-colors">
                              <td className="px-4 py-3 font-medium">{user.username || 'Loading...'}</td>
                              <td className="px-4 py-3 font-mono text-xs">{user.discordId}</td>
                              <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{user.youtubeChannelId}</td>
                              <td className="px-4 py-3">
                                <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-500 border-none">VERIFIED</Badge>
                              </td>
                            </tr>
                          ))}
                          {(!verifiedUsersData || verifiedUsersData.length === 0) && (
                            <tr>
                              <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground italic">No verified users found in database.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {activeTab === "channels" && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {statusData?.channels?.map((chan) => (
                  <Card key={chan.id} className="border-none bg-card/40 backdrop-blur-sm">
                    <CardHeader>
                      <MessageSquare className="w-8 h-8 text-primary mb-4" />
                      <CardTitle>#{chan.name}</CardTitle>
                      <CardDescription className="uppercase text-[10px] font-bold">{chan.type} node</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between pt-4">
                        <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-500 border-none">ACTIVE</Badge>
                        <span className="text-xs text-muted-foreground font-mono">{chan.id}</span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </motion.div>
            )}

            {activeTab === "logs" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-[calc(100vh-300px)]">
                <Card className="h-full border-border/50 bg-card/30 backdrop-blur-sm flex flex-col">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Live System Output</CardTitle>
                      <CardDescription>Direct terminal feed from bot process.</CardDescription>
                    </div>
                    <Terminal className="w-5 h-5 text-muted-foreground/50" />
                  </CardHeader>
                  <CardContent className="flex-1 min-h-0">
                    <ScrollArea className="h-full w-full rounded-xl border border-border/50 bg-black/60 p-6 font-mono text-sm leading-relaxed">
                      {logsData?.logs.map((log, i) => (
                        <div key={i} className="mb-2 flex gap-4 group border-l-2 border-transparent hover:border-primary/30 pl-3 transition-colors">
                          <span className="text-muted-foreground/40 select-none">{new Date().toLocaleTimeString()}</span>
                          <span className={`font-bold ${log.type === "SUCCESS" ? "text-emerald-400" : log.type === "ERROR" ? "text-rose-400" : "text-sky-400"}`}>
                            {log.type}
                          </span>
                          <span className="text-gray-300 group-hover:text-white transition-colors">{log.message}</span>
                        </div>
                      )) || <div className="text-muted-foreground animate-pulse italic">Waiting for system output...</div>}
                    </ScrollArea>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {activeTab === "commands" && (
              <motion.div 
                key="commands"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="space-y-8"
              >
                <div>
                  <h2 className="text-2xl font-bold">Bot Commands</h2>
                  <p className="text-muted-foreground">Enable or disable specific slash commands for this server.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {[
                    { key: "cmd_verify", label: "/verify", description: "Core verification commands for members and staff." },
                    { key: "cmd_streaks", label: "/streaks", description: "Allow members to check their daily chat streaks." },
                    { key: "cmd_easteregg", label: "/easteregg", description: "Secret verified-only entertainment command." },
                    { key: "cmd_history", label: "/history", description: "Staff command to check user verification logs." },
                    { key: "cmd_status", label: "/status", description: "Check current bot and verification status." }
                  ].map((cmd) => (
                    <Card key={cmd.key} className="overflow-hidden bg-card/30 border-border/50 hover:border-primary/50 transition-all group">
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-primary/10 text-primary group-hover:scale-110 transition-transform">
                            <Terminal className="w-5 h-5" />
                          </div>
                          <CardTitle className="text-lg">{cmd.label}</CardTitle>
                        </div>
                        <Switch 
                          checked={(settings as any)?.[cmd.key] !== false}
                          disabled={!isDashboardAdmin || updateSettingsMutation.isPending}
                          onCheckedChange={(checked) => {
                            updateSettingsMutation.mutate({ [cmd.key]: checked });
                          }}
                        />
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {cmd.description}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === "settings" && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="space-y-8"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-bold">System Modules</h2>
                    <p className="text-muted-foreground">Configure and manage bot functionality modules.</p>
                  </div>
                  {!isDashboardAdmin && (
                    <Badge variant="outline" className="text-yellow-500 border-yellow-500/20 bg-yellow-500/5 px-3 py-1">
                      <ShieldCheck className="w-3 h-3 mr-2" /> Read Only Access
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[
                    { key: "autoVerify", label: "Auto Verification", desc: "Instantly verify users via YouTube API", icon: ShieldCheck, config: [{ key: "verifyChannelId", label: "Verification Channel ID" }, { key: "verifiedRoleId", label: "Verified Role ID" }] },
                    { key: "welcomeMessages", label: "Welcome System", desc: "Post greeting in the welcome channel", icon: MessageSquare, config: [{ key: "welcomeChannelId", label: "Welcome Channel ID" }] },
                    { key: "staffLogging", label: "Staff Intelligence", desc: "Log system events to staff channel", icon: Terminal, config: [{ key: "staffChannelId", label: "Staff Channel ID" }] },
                    { key: "streakTracking", label: "Activity Streaks", desc: "Track daily user chat engagement", icon: Zap },
                    { key: "dmNotifications", label: "Direct Messages", desc: "Notify users of status updates", icon: Bell },
                    { key: "roleSync", label: "Role Persistence", desc: "Restore roles on server rejoin", icon: RefreshCw },
                    { key: "ephemeralResponses", label: "Private Replies", desc: "Only the user sees system feedback", icon: Activity },
                    { key: "smartCleanup", label: "Auto Cleanup", desc: "Delete trigger messages automatically", icon: Bug },
                    { key: "debugMode", label: "Developer Mode", desc: "Enable advanced system diagnostics", icon: Bug },
                  ].map((module) => (
                    <Card key={module.key} className="overflow-hidden bg-card/30 border-border/50 hover:border-primary/50 transition-all hover-elevate group relative">
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary group-hover:scale-110 transition-transform flex items-center justify-center">
                            <module.icon className="w-5 h-5" />
                          </div>
                          <div className="flex flex-col">
                            <CardTitle className="text-sm font-bold">{module.label}</CardTitle>
                            <CardDescription className="text-[11px] leading-tight mt-0.5">{module.desc}</CardDescription>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {module.config && (
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-muted-foreground hover:text-primary"
                              onClick={() => setEditingModule(editingModule === module.key ? null : module.key)}
                            >
                              <Settings className="w-4 h-4" />
                            </Button>
                          )}
                          <Switch 
                            checked={(settings as any)?.[module.key] || false}
                            disabled={!isDashboardAdmin || updateSettingsMutation.isPending}
                            onCheckedChange={(checked) => {
                              updateSettingsMutation.mutate({ [module.key]: checked });
                            }}
                          />
                        </div>
                      </CardHeader>
                      <AnimatePresence>
                        {editingModule === module.key && module.config && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="px-6 pb-4 pt-2 border-t border-border/20 bg-primary/5"
                          >
                            <div className="space-y-3">
                              {module.config.map((field) => (
                                <div key={field.key} className="space-y-1">
                                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{field.label}</label>
                                  <input 
                                    className="w-full h-8 px-3 bg-background/50 rounded-lg border border-border/50 focus:ring-1 focus:ring-primary outline-none text-xs transition-all"
                                    value={(settings as any)?.[field.key] || ""}
                                    onChange={(e) => updateSettingsMutation.mutate({ [field.key]: e.target.value })}
                                    disabled={!isDashboardAdmin}
                                  />
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </Card>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-border/20">
                  <div className="space-y-4">
                    <h3 className="text-lg font-bold flex items-center gap-2">
                      <Activity className="w-5 h-5 text-primary" />
                      Global Infrastructure
                    </h3>
                    <p className="text-xs text-muted-foreground">Manage your server's core Discord IDs and integration endpoints.</p>
                  </div>
                  <div className="grid grid-cols-1 gap-4">
                    <Card className="border-border/50 bg-card/30">
                       <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {[
                          { key: "unverifiedRoleId", label: "Unverified Role ID" },
                        ].map((field) => (
                          <div key={field.key} className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{field.label}</label>
                            <input 
                              className="w-full h-9 px-4 bg-muted/50 rounded-lg border border-border/50 focus:ring-2 focus:ring-primary outline-none text-sm transition-all"
                              value={(settings as any)?.[field.key] || ""}
                              onChange={(e) => updateSettingsMutation.mutate({ [field.key]: e.target.value })}
                              disabled={!isDashboardAdmin}
                            />
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </main>
      </div>
    </div>
  );
}
