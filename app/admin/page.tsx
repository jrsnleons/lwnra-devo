import { prisma } from '@/lib/db';
import ManualFetchButton from "./ManualFetchButton"; // We'll make this client button next

export const revalidate = 0; // Force dynamic rendering so logs are real-time

export default async function AdminDashboard() {
  // 1. Test Database Health dynamically
  let dbStatus = "CONNECTED";
  let totalDevotionals = 0;
  try {
    totalDevotionals = await prisma.devotional.count();
  } catch (err) {
    dbStatus = "DISCONNECTED";
  }

  // 2. Fetch the last 10 automation logs
  const logs = await prisma.cronLog.findMany({
    orderBy: { triggeredAt: 'desc' },
    take: 10,
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex justify-between items-center border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">System Administration</h1>
            <p className="text-slate-400 text-sm mt-1">Real-time status metrics and automation overrides.</p>
          </div>
          {/* Manual Fetch Action Override */}
          <ManualFetchButton />
        </div>

        {/* Status Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* DB Health Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider">Database Connection</h2>
            <div className="mt-4 flex items-baseline gap-2">
              <span className={`text-2xl font-bold ${dbStatus === 'CONNECTED' ? 'text-emerald-400' : 'text-rose-500'}`}>
                {dbStatus}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">Neon PostgreSQL Engine • {totalDevotionals} records saved</p>
          </div>

          {/* Last Cron Status Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider">Automation Status</h2>
            <div className="mt-4 flex items-baseline gap-2">
              <span className={`text-2xl font-bold ${logs[0]?.status === 'SUCCESS' ? 'text-cyan-400' : 'text-rose-500'}`}>
                {logs[0] ? logs[0].status : "NO RUNS YET"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Last triggered: {logs[0] ? new Date(logs[0].triggeredAt).toLocaleString('en-PH') : 'N/A'}
            </p>
          </div>
        </div>

        {/* Operational Logs List Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800">
            <h3 className="font-semibold text-lg">System Execution History</h3>
          </div>
          <div className="divide-y divide-slate-800 max-h-96 overflow-y-auto font-mono text-sm">
            {logs.map((log) => (
              <div key={log.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-2 hover:bg-slate-900/50">
                <div className="flex items-center gap-4">
                  <span className={`px-2 py-0.5 rounded text-xs font-bold ${log.status === 'SUCCESS' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                    {log.status}
                  </span>
                  <span className="text-slate-400">{new Date(log.triggeredAt).toLocaleString('en-PH')}</span>
                </div>
                <div className="text-xs text-slate-500">
                  {log.status === 'SUCCESS' ? `Synced +${log.postsSynced} entries` : `Err: ${log.errorMessage}`}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
