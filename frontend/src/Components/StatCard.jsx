
import React from "react";

function StatCard({ title, value }) {
  return (
    <div className="bg-white border border-gray-200 border-t-4 border-t-[#071B49] rounded-xl p-6 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300">

      <h3 className="text-sm font-semibold text-gray-600">
        {title}
      </h3>

      <h2 className="text-3xl font-bold text-[#071B49] mt-3">
        {value}
      </h2>

    </div>
  );
}

export default StatCard;
