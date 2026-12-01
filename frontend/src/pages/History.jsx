
function History() {
  const history = [
    { id: 1, name: "Pakistan Restaurant Leads", date: "30 Nov 2026", count: 25 },
    { id: 2, name: "Lahore Software Houses", date: "29 Nov 2026", count: 18 },
    { id: 3, name: "Hospital Leads", date: "28 Nov 2026", count: 12 },
  ];

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-800">Export History</h1>
      <p className="mb-8 mt-2 text-gray-500">
        View your previous lead exports.
      </p>

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="w-full min-w-[550px] text-left">
          <thead className="bg-gray-100 text-sm text-gray-600">
            <tr>
              <th className="p-4">Export Name</th>
              <th className="p-4">Date</th>
              <th className="p-4">Total Leads</th>
              <th className="p-4">Status</th>
            </tr>
          </thead>

          <tbody>
            {history.map((item) => (
              <tr key={item.id} className="border-t hover:bg-gray-50">
                <td className="p-4 font-semibold text-gray-800">{item.name}</td>
                <td className="p-4 text-gray-500">{item.date}</td>
                <td className="p-4 text-gray-700">{item.count}</td>
                <td className="p-4">
                  <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                    Completed
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default History;
