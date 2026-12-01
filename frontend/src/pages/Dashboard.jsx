import React from 'react'


function Dashboard() {
  const stats = [
    { title: "Total Leads", value: "1,250", change: "+12.5%", icon: "👥" },
    { title: "Hot Leads", value: "320", change: "+8.2%", icon: "🔥" },
    { title: "Countries", value: "25", change: "+5.4%", icon: "🌍" },
    { title: "Conversions", value: "185", change: "+15.3%", icon: "📈" },
  ];

  const activities = [
    { name: "ABC Restaurant", type: "Restaurant", status: "Hot Lead" },
    { name: "Tech Solutions", type: "Software House", status: "New Lead" },
    { name: "City Hospital", type: "Hospital", status: "Contacted" },
    { name: "Dream Properties", type: "Real Estate", status: "Hot Lead" },
  ];

  return (
    <div className="min-h-screen space-y-7 bg-slate-50 p-4 md:p-7">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 animate-[fadeIn_0.5s_ease-out]">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Welcome to Lead Finder 👋
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage and explore your business leads.
          </p>
        </div>

        <button className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-md transition duration-300 hover:-translate-y-1 hover:bg-blue-700 hover:shadow-lg active:scale-95">
          + Add New Lead
        </button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat, index) => (
          <div
            key={stat.title}
            style={{ animationDelay: `${index * 100}ms` }}
            className="animate-[fadeIn_0.6s_ease-out_both] rounded-xl border border-slate-100 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  {stat.title}
                </p>
                <h2 className="mt-2 text-3xl font-bold text-slate-800">
                  {stat.value}
                </h2>
                <p className="mt-2 text-xs font-semibold text-green-600">
                  {stat.change} from last month
                </p>
              </div>

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl transition duration-300 hover:rotate-6">
                {stat.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Leads and Quick Actions */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">

        {/* Recent Leads */}
        <div className="rounded-xl border border-slate-100 bg-white p-6 shadow-sm transition duration-300 hover:shadow-md xl:col-span-2">
          <h2 className="text-lg font-bold text-slate-800">
            Recent Leads
          </h2>
          <p className="mb-5 mt-1 text-sm text-slate-500">
            Your latest business leads
          </p>

          <div className="space-y-3">
            {activities.map((activity) => (
              <div
                key={activity.name}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-100 p-4 transition duration-300 hover:border-blue-200 hover:bg-blue-50 sm:flex-row sm:items-center"
              >
                <div>
                  <h3 className="font-semibold text-slate-800">
                    {activity.name}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {activity.type}
                  </p>
                </div>

                <span className="w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                  {activity.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="rounded-xl bg-white p-6 shadow-sm transition duration-300 hover:shadow-md">
          <h2 className="text-lg font-bold text-slate-800">
            Quick Actions ⚡
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage your leads quickly.
          </p>

          <div className="mt-6 space-y-3">
            <button className="w-full rounded-lg bg-blue-600 p-3 text-left text-sm font-semibold text-white transition duration-300 hover:translate-x-1 hover:bg-blue-700">
              🔍 Search New Leads
            </button>

            <button className="w-full rounded-lg bg-purple-600 p-3 text-left text-sm font-semibold text-white transition duration-300 hover:translate-x-1 hover:bg-purple-700">
              📋 Manage My Leads
            </button>

            <button className="w-full rounded-lg bg-emerald-600 p-3 text-left text-sm font-semibold text-white transition duration-300 hover:translate-x-1 hover:bg-emerald-700">
              📥 Export Leads
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="rounded-xl bg-white p-5 text-center shadow-sm">
        <h3 className="font-semibold text-slate-800">
          Lead Finder Dashboard
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Find smarter. Connect faster. Grow your business.
        </p>
      </div>

    </div>
  );
}

export default Dashboard;
