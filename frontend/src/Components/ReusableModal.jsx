
import React from "react";
import { X } from "lucide-react";

function ReusableModal({
  isOpen,
  onClose,
  title,
  children,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

      <div className="bg-white w-full max-w-lg rounded-xl shadow-xl">

        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200">

          <h2 className="text-xl font-bold text-[#071B49]">
            {title}
          </h2>

          <button
            onClick={onClose}
            className="text-gray-500 hover:text-red-600 transition"
          >
            <X size={22} />
          </button>

        </div>

        {/* Modal Content */}
        <div className="p-5">
          {children}
        </div>

      </div>

    </div>
  );
}

export default ReusableModal;