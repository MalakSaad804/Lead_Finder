
import React from "react";

function ReusableTable({ columns, data }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">

        <thead className="bg-[#071B49]">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className="px-6 py-4 text-sm font-semibold text-white"
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {data.map((row, index) => (
            <tr
              key={index}
              className="border-t border-gray-200 hover:bg-blue-50 transition-colors duration-200"
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className="px-6 py-4 text-sm text-gray-700"
                >
                  {column.render
                    ? column.render(row)
                    : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>

      </table>
    </div>
  );
}

export default ReusableTable;
