
import React from "react";

function History() {
  const history = [
    {
      id: 1,
      name: "Pakistan Restaurant Leads",
      date: "30 Nov 2026",
      count: 25,
    },
    {
      id: 2,
      name: "Lahore Software Houses",
      date: "29 Nov 2026",
      count: 18,
    },
    {
      id: 3,
      name: "Hospital Leads",
      date: "28 Nov 2026",
      count: 12,
    },
  ];

  return (
    <div className="space-y-8">

      {/* Page Heading */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Export History
        </h1>

        <p className="mt-2 text-gray-600">
          View your previous lead exports.
        </p>
      </div>

      {/* Export History Table */}
      <div className="overflow-x-auto rounded-xl border border-gray-200 border-t-4 border-t-[#071B49] bg-white shadow-sm">

        <table className="w-full min-w-[550px] text-left">

          {/* Table Header */}
          <thead className="bg-[#071B49] text-sm text-white">
            <tr>
              <th className="p-4 font-semibold">
                Export Name
              </th>

              <th className="p-4 font-semibold">
                Date
              </th>

              <th className="p-4 font-semibold">
                Total Leads
              </th>

              <th className="p-4 font-semibold">
                Status
              </th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody>
            {history.map((item) => (
              <tr
                key={item.id}
                className="border-t border-gray-200 hover:bg-blue-50 transition-colors duration-200"
              >

                <td className="p-4 font-semibold text-[#071B49]">
                  {item.name}
                </td>

                <td className="p-4 text-sm text-gray-600">
                  {item.date}
                </td>

                <td className="p-4 font-semibold text-gray-800">
                  {item.count}
                </td>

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
