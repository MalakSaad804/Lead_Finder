
import React from "react";

function ReusableButton({
  children,
  onClick,
  type = "button",
  disabled = false,
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="bg-[#071B49] text-white px-5 py-2 rounded-lg hover:bg-blue-900 transition disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export default ReusableButton;
