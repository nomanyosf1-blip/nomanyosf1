import React, { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, 
  Clock, 
  CheckCircle2, 
  Terminal, 
  Mic,
  LayoutDashboard,
  Settings,
  Shield,
  ShieldCheck,
  Settings2,
  Trash2,
  Bell,
  BellRing,
  Volume2,
  Loader2
} from 'lucide-react';
import { SupportTicket, ServerToClientEvents, ClientToServerEvents } from './types.ts';

const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io();

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export default function App() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [botStatus, setBotStatus] = useState({ running: false, username: '' });
  const [botToken, setBotToken] = useState('');
  const [config, setConfig] = useState({
    clientId: '',
    guildId: '',
    voiceChannelId: '',
    logChannelId: '',
    staffRoleId: '',
    statusLogChannelId: '',
    supportCategoryId: '',
    resolvedVoiceChannelId: '',
    privateAlertChannelId: '',
    statusOpenImage: '',
    statusClosedImage: '',
    cooldown: 30
  });

  useEffect(() => {
    fetch('/api/status').then(res => res.json()).then(data => {
      setBotStatus(data);
    });
    fetch('/api/config').then(res => res.json()).then(data => {
      setConfig(prev => ({ ...prev, ...data }));
      setBotToken(data.token || '');
    });

    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));

    // @ts-ignore - custom event for initial load
    socket.on('initialTickets', (initialTickets: SupportTicket[]) => {
      setTickets(initialTickets);
    });

    socket.on('ticketCreated', (ticket) => {
      setTickets(prev => [ticket, ...prev]);
    });

    socket.on('ticketUpdated', (updatedTicket) => {
      // If it's a voice ticket that was resolved (meaning left the channel), remove it
      if (updatedTicket.type === 'voice' && updatedTicket.status === 'resolved') {
        setTickets(prev => prev.filter(t => t.id !== updatedTicket.id));
      } else {
        setTickets(prev => prev.map(t => t.id === updatedTicket.id ? updatedTicket : t));
      }
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      // @ts-ignore
      socket.off('initialTickets');
      socket.off('ticketCreated');
      socket.off('ticketUpdated');
    };
  }, []);

  const stats = {
    waiting: tickets.filter(t => t.status === 'waiting').length,
    inProgress: tickets.filter(t => t.status === 'in-progress').length,
    resolved: tickets.filter(t => t.status === 'resolved').length,
  };

  const handleClaim = (id: string) => { socket.emit('claimTicket', id); };
  const handleResolve = (id: string) => { socket.emit('resolveTicket', id); };

  const [isBotActionLoading, setIsBotActionLoading] = useState(false);

  const toggleBot = async () => {
    if (!botToken.trim()) return alert('بالرجاء إدخال توكن البوت');
    
    setIsBotActionLoading(true);
    try {
      const action = botStatus.running ? 'stop' : 'start';
      const res = await fetch(`/api/${action}-bot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: botToken })
      });
      const data = await res.json();
      if (data.success) {
        setBotStatus(data.status);
      } else {
        alert(`${data.error}\n\nTechnical Detail: ${data.detail || 'None'}`);
      }
    } catch (e) {
      alert('حدث خطأ غير متوقع أثناء محاولة تشغيل البوت');
    } finally {
      setIsBotActionLoading(false);
    }
  };

  const saveConfig = async () => {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...config, token: botToken })
    });
    const data = await res.json();
    if (data.success) alert('تم حفظ الإعدادات بنجاح!');
  };

  const triggerSetup = async () => {
    if (!config.statusLogChannelId) return alert('يرجى تحديد معرف روم حالة الدعم أولاً');
    const res = await fetch('/api/trigger-setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channelId: config.statusLogChannelId })
    });
    const data = await res.json();
    if (data.success) alert('تم إرسال رسالة التحكم إلى القناة المحددة!');
    else alert('خطأ: ' + data.error);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-4 md:p-8 font-sans transition-colors duration-500" dir="rtl">
      {/* Header */}
      <header className="max-w-7xl mx-auto mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-indigo-500 p-2.5 rounded-xl text-white shadow-lg shadow-indigo-500/20 ring-1 ring-white/10">
              <Shield size={24} />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white drop-shadow-sm">نظام RS TAME للدعم</h1>
          </div>
          <p className="text-zinc-400 font-medium text-sm pr-1">إدارة التذاكر والرومات الصوتية الذكية</p>
        </div>
        
        <div className="flex items-center gap-4 bg-zinc-900 px-5 py-3 rounded-2xl shadow-xl border border-zinc-800/50">
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">SERVER STATUS</span>
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)] animate-pulse' : 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)]'}`} />
            </div>
            <span className="text-sm font-bold text-zinc-200">
              {isConnected ? 'متصل بالخادم' : 'غير متصل'}
            </span>
          </div>
          <div className="w-px h-8 bg-zinc-800 mx-1" />
          <div className="text-left">
            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Version</p>
            <p className="text-xs font-mono font-bold text-indigo-400">v2.1.0-PRO</p>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar / Settings */}
        <aside className="lg:col-span-4 space-y-6 order-2 lg:order-1">
          {/* Stats Bar */}
          <div className="grid grid-cols-3 gap-3">
            <StatBox label="انتظار" value={stats.waiting} color="amber" />
            <StatBox label="نشط" value={stats.inProgress} color="blue" />
            <StatBox label="مكتمل" value={stats.resolved} color="green" />
          </div>

          {/* Quick Settings */}
          <div className="bg-zinc-900 rounded-3xl p-6 shadow-xl border border-zinc-800/50">
            <div className="flex items-center gap-2 mb-6">
              <Terminal size={20} className="text-indigo-400" />
              <h3 className="font-bold text-zinc-100">تشغيل البوت</h3>
            </div>
            
            <div className="space-y-4">
              <div className="group">
                <label className="block text-[10px] font-black text-zinc-500 uppercase mb-2 mr-1 tracking-widest">Discord Bot Token</label>
                <input 
                  type="password" 
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder="MTIzNDU2Nzg5..." 
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/50 transition-all font-mono text-zinc-300"
                />
              </div>

              <div className={`p-4 rounded-2xl border transition-colors ${botStatus.running ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-rose-500/5 border-rose-500/20'}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-bold text-zinc-300">حالة البوت:</span>
                  <span className={`text-[10px] font-black px-2 py-1 rounded-lg tracking-widest ${botStatus.running ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}>
                    {botStatus.running ? 'ONLINE' : 'OFFLINE'}
                  </span>
                </div>
                {botStatus.running && (
                  <div className="text-[10px] text-emerald-400 font-bold mb-3 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse" />
                    متصل كـ: {botStatus.username}
                  </div>
                )}
                <button 
                  onClick={toggleBot}
                  disabled={isBotActionLoading}
                  className={`w-full font-bold py-3.5 rounded-2xl transition-all shadow-lg active:scale-[0.98] text-sm flex items-center justify-center gap-2 border border-transparent ${
                    isBotActionLoading ? 'opacity-70 cursor-not-allowed' : ''
                  } ${
                    botStatus.running 
                    ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border-zinc-700' 
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/20'
                  }`}
                >
                  {isBotActionLoading && <Loader2 size={16} className="animate-spin" />}
                  {botStatus.running ? 'إيقاف البوت' : 'تشغيل البوت'}
                </button>
              </div>
            </div>
          </div>

          {/* Configuration */}
          <div className="bg-zinc-900 rounded-3xl p-6 shadow-xl border border-zinc-800/50">
            <div className="flex items-center gap-2 mb-6">
              <Settings2 size={20} className="text-indigo-400" />
              <h3 className="font-bold text-zinc-100">إعدادات النظام</h3>
            </div>
            
            <div className="space-y-6">
              {/* IDs Section */}
              <div className="space-y-4">
                <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest px-1 opacity-80">معلومات البوت الأساسية</h4>
                
                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">Client ID</label>
                  <input 
                    type="text" 
                    value={config.clientId || ''}
                    onChange={(e) => setConfig({...config, clientId: e.target.value})}
                    placeholder="123456789..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>

                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">Guild ID (Server ID)</label>
                  <input 
                    type="text" 
                    value={config.guildId || ''}
                    onChange={(e) => setConfig({...config, guildId: e.target.value})}
                    placeholder="123456789..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>
              </div>

              {/* Channels Section */}
              <div className="space-y-4 pt-4 border-t border-zinc-800">
                <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest px-1 opacity-80">إعدادات الرومات والقنوات</h4>
                
                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">روم الانتظار (Voice Room ID)</label>
                  <input 
                    type="text" 
                    value={config.voiceChannelId || ''}
                    onChange={(e) => setConfig({...config, voiceChannelId: e.target.value})}
                    placeholder="123456789..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>

                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">روم طلبات الموظفين (Log Channel ID)</label>
                  <input 
                    type="text" 
                    value={config.logChannelId || ''}
                    onChange={(e) => setConfig({...config, logChannelId: e.target.value})}
                    placeholder="123456789..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>

                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">روم حالة الدعم (Status Log ID)</label>
                  <input 
                    type="text" 
                    value={config.statusLogChannelId || ''}
                    onChange={(e) => setConfig({...config, statusLogChannelId: e.target.value})}
                    placeholder="123456789..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>

                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">روم الانتقال بعد الحل (Resolved Room ID)</label>
                  <input 
                    type="text" 
                    value={config.resolvedVoiceChannelId || ''}
                    onChange={(e) => setConfig({...config, resolvedVoiceChannelId: e.target.value})}
                    placeholder="123456789..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>

                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">قناة التنبيهات الخاصة (Private Alert Channel)</label>
                  <input 
                    type="text" 
                    value={config.privateAlertChannelId || ''}
                    onChange={(e) => setConfig({...config, privateAlertChannelId: e.target.value})}
                    placeholder="123456789..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>

                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">كاتيجوري الدعم (Category ID)</label>
                  <input 
                    type="text" 
                    value={config.supportCategoryId || ''}
                    onChange={(e) => setConfig({...config, supportCategoryId: e.target.value})}
                    placeholder="123456789..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>
              </div>

              {/* Visuals Section */}
              <div className="space-y-4 pt-4 border-t border-zinc-800">
                <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest px-1 opacity-80">إعدادات الصور والهوية</h4>
                
                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">رابط صورة "فتح الدعم"</label>
                  <input 
                    type="text" 
                    value={config.statusOpenImage || ''}
                    onChange={(e) => setConfig({...config, statusOpenImage: e.target.value})}
                    placeholder="https://..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>

                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">رابط صورة "إغلاق الدعم"</label>
                  <input 
                    type="text" 
                    value={config.statusClosedImage || ''}
                    onChange={(e) => setConfig({...config, statusClosedImage: e.target.value})}
                    placeholder="https://..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>
              </div>

              {/* Roles & Cooldown */}
              <div className="space-y-4 pt-4 border-t border-zinc-800">
                <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest px-1 opacity-80">إعدادات الرتب والوقت</h4>
                
                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">رتبة الموظفين (Role ID)</label>
                  <input 
                    type="text" 
                    value={config.staffRoleId || ''}
                    onChange={(e) => setConfig({...config, staffRoleId: e.target.value})}
                    placeholder="123456789..." 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>

                <div className="group">
                  <label className="block text-[10px] font-bold text-zinc-500 mb-2 mr-1 tracking-wider uppercase">وقت الانتظار (Cooldown - ثانية)</label>
                  <input 
                    type="number" 
                    value={config.cooldown || 0}
                    onChange={(e) => setConfig({...config, cooldown: parseInt(e.target.value) || 0})}
                    placeholder="30" 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all text-left text-zinc-300"
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="pt-4 space-y-3">
                <button 
                  onClick={saveConfig}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-indigo-500/20 active:scale-[0.98] text-sm"
                >
                  حفظ وتطبيق الإعدادات
                </button>
                <button 
                  onClick={triggerSetup}
                  disabled={!botStatus.running}
                  className="w-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold py-3 rounded-2xl transition-all border border-zinc-700 active:scale-[0.98] text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  إرسال رسالة التحكم (Setup Message)
                </button>
              </div>
            </div>
          </div>

          <div className="bg-zinc-900 rounded-3xl p-6 text-white relative overflow-hidden border border-zinc-800/50">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-3">
                <Volume2 size={18} className="text-indigo-400" />
                <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">REALTIME STAFF</span>
              </div>
              <h4 className="text-xl font-bold mb-1">الموظفون المتاحون</h4>
              <p className="text-zinc-400 text-xs mb-4">يوجد حالياً <span className="text-white font-bold">5 موظفين</span> في قنوات الدعم.</p>
              <div className="flex items-center -space-x-3 space-x-reverse mb-2">
                {[1,2,3,4].map(i => (
                  <div key={i} className="w-8 h-8 rounded-full border-2 border-zinc-900 bg-zinc-800 flex items-center justify-center overflow-hidden ring-1 ring-white/5">
                    <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${i + 10}`} alt="staff" />
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute -bottom-6 -left-6 w-32 h-32 bg-indigo-500 rounded-full opacity-5 blur-3xl"></div>
          </div>
        </aside>

        {/* Main Content / Tickets */}
        <main className="lg:col-span-8 space-y-6 order-1 lg:order-2">
          <div className="bg-zinc-900 rounded-3xl shadow-2xl border border-zinc-800/50 overflow-hidden min-h-[600px] flex flex-col">
            <div className="p-6 border-b border-zinc-800/50 flex items-center justify-between bg-zinc-900/80 backdrop-blur-md sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <div className="bg-zinc-950 p-2 rounded-xl border border-zinc-800 ring-1 ring-white/5">
                  <LayoutDashboard size={20} className="text-zinc-400" />
                </div>
                <div>
                  <h3 className="font-bold text-white">سجل الطلبات النشطة</h3>
                  <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest">Active Queue Stream</p>
                </div>
              </div>
              <div className="flex gap-2">
                <span className="px-3 py-1.5 bg-indigo-500/10 text-indigo-400 text-[10px] font-black rounded-full border border-indigo-500/20 uppercase tracking-tighter">
                  {tickets.length} TICKETS OPEN
                </span>
                <button className="p-1.5 text-zinc-500 hover:text-rose-500 transition-colors">
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            
            <div className="flex-1">
              <AnimatePresence mode="popLayout" initial={false}>
                {tickets.length === 0 ? (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-20 text-center flex flex-col items-center justify-center"
                  >
                    <div className="w-20 h-20 bg-zinc-950 rounded-3xl flex items-center justify-center mb-6 border border-zinc-800 ring-1 ring-white/5">
                      <MessageSquare className="w-10 h-10 text-zinc-700" />
                    </div>
                    <h4 className="text-xl font-bold text-white mb-2">لا توجد طلبات واردة</h4>
                    <p className="text-sm font-medium text-zinc-500">بانتظار استقبال طلبات المساعدة من السيرفر...</p>
                  </motion.div>
                ) : (
                  <div className="divide-y divide-zinc-800/50">
                    {tickets.map((ticket, idx) => (
                      <TicketItem key={ticket.id} ticket={ticket} idx={idx} onClaim={handleClaim} onResolve={handleResolve} />
                    ))}
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </main>
      </div>

      <footer className="max-w-7xl mx-auto mt-12 pt-8 border-t border-zinc-900 items-center justify-center text-center opacity-40">
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500">© 2026 RS TAME • ADVANCED VOICE SUPPORT INFRASTRUCTURE</p>
      </footer>
    </div>
  );
}

function StatBox({ label, value, color }: { label: string, value: number, color: 'amber' | 'blue' | 'green' }) {
  const configs = {
    amber: 'text-amber-400 border-amber-500/20 bg-amber-500/5',
    blue: 'text-indigo-400 border-indigo-500/20 bg-indigo-500/5 shadow-indigo-500/5',
    green: 'text-emerald-400 border-emerald-500/20 bg-emerald-500/5'
  };

  return (
    <div className={`p-4 rounded-3xl border ${configs[color]} text-center transition-all hover:translate-y-[-2px] shadow-lg`}>
      <div className="text-2xl font-black font-mono leading-none mb-1 tracking-tighter">{value.toString().padStart(2, '0')}</div>
      <div className="text-[10px] font-black uppercase opacity-60 tracking-widest">{label}</div>
    </div>
  );
}

interface TicketItemProps {
  ticket: SupportTicket;
  idx: number;
  onClaim: (id: string) => void;
  onResolve: (id: string) => void;
}

function TicketItem({ ticket, idx, onClaim, onResolve }: TicketItemProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ delay: idx * 0.05 }}
      className="p-6 hover:bg-white/[0.02] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
    >
      <div className="flex items-center gap-5">
        <div className="w-10 h-10 rounded-2xl bg-zinc-950 border border-zinc-800 shadow-sm flex items-center justify-center text-xs font-mono font-bold text-zinc-600 group-hover:border-indigo-500/50 group-hover:text-indigo-400 transition-all ring-1 ring-white/5">
          {(idx + 1).toString().padStart(2, '0')}
        </div>
        <div>
          <div className="font-bold text-zinc-100 flex items-center gap-2 mb-1">
             {ticket.type === 'voice' ? <Mic size={16} className="text-indigo-400 animate-pulse" /> : <MessageSquare size={16} className="text-zinc-500" />}
             <span className="truncate max-w-[200px]">{ticket.username}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest font-mono">ID: {ticket.id}</span>
            <div className="w-1 h-1 rounded-full bg-zinc-800" />
            <span className="text-[10px] font-black text-indigo-400/80 uppercase tracking-widest">
              {new Date(ticket.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-row-reverse sm:flex-row items-center gap-3">
        <StatusBadge status={ticket.status} />
        
        <div className="flex gap-2 mr-4">
          {ticket.status === 'waiting' && (
            <button 
              onClick={() => onClaim(ticket.id)}
              className="px-5 py-2.5 text-[10px] font-black bg-zinc-950 border border-zinc-800 text-zinc-300 rounded-xl hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all shadow-sm active:scale-95 uppercase tracking-widest"
            >
              استلام
            </button>
          )}
          {ticket.status !== 'resolved' && (
            <button 
              onClick={() => onResolve(ticket.id)}
              className="px-5 py-2.5 text-[10px] font-black bg-zinc-950 border border-zinc-800 text-zinc-300 rounded-xl hover:bg-rose-600 hover:text-white hover:border-rose-600 transition-all shadow-sm active:scale-95 uppercase tracking-widest"
            >
              إنهاء
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function StatusBadge({ status }: { status: SupportTicket['status'] }) {
  const configs = {
    'waiting': { label: 'في الانتظار', classes: 'text-amber-400 bg-amber-400/10 border-amber-400/20' },
    'in-progress': { label: 'قيد التنفيذ', classes: 'text-indigo-400 bg-indigo-400/10 border-indigo-400/20' },
    'resolved': { label: 'تم الحل', classes: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' },
  };

  return (
    <span className={`px-3 py-1.5 text-[10px] font-black uppercase rounded-lg border tracking-tighter ${configs[status].classes}`}>
      {configs[status].label}
    </span>
  );
}
