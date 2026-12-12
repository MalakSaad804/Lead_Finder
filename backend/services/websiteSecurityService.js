const dns = require("node:dns").promises;
const ipaddr = require("ipaddr.js");

// Check Public IP Address
const isPublicIP = (address) => {
  try {
    const parsed = ipaddr.process(address);

    return parsed.range() === "unicast";

  } catch {
    return false;
  }
};

// Validate Public Website URL
const validatePublicUrl = async (value) => {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > 2048
  ) {
    throw new Error("Invalid website URL.");
  }

  let website = value.trim();

  if (!/^https?:\/\//i.test(website)) {
    website = `https://${website}`;
  }

  const url = new URL(website);

  // Allow HTTP and HTTPS Only
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Unsupported website protocol.");
  }

  // Block Embedded Credentials
  if (url.username || url.password) {
    throw new Error("URL credentials are not allowed.");
  }

  // Restrict Network Ports
  if (
    url.port &&
    !(
      (url.protocol === "http:" && url.port === "80") ||
      (url.protocol === "https:" && url.port === "443")
    )
  ) {
    throw new Error("Website port is not allowed.");
  }

  const hostname = url.hostname
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "")
    .toLowerCase();

  // Block Internal Hostnames
  const blockedSuffixes = [
    ".localhost",
    ".local",
    ".internal",
    ".lan",
    ".home",
    ".test",
    ".invalid",
    ".onion",
  ];

  if (
    hostname === "localhost" ||
    blockedSuffixes.some(
      (suffix) => hostname.endsWith(suffix)
    )
  ) {
    throw new Error("Internal websites are not allowed.");
  }

  // Validate Direct IP Addresses
  if (ipaddr.isValid(hostname)) {
    if (!isPublicIP(hostname)) {
      throw new Error("Non-public IP address blocked.");
    }

    return {
      url: url.href,
      addresses: [hostname],
    };
  }

  if (!hostname.includes(".")) {
    throw new Error("Invalid public hostname.");
  }

  // Resolve All DNS Addresses
  const addresses = await dns.lookup(
    hostname,
    {
      all: true,
      verbatim: true,
    }
  );

  if (!addresses.length) {
    throw new Error("Website DNS resolution failed.");
  }

  // Reject Any Non-Public Address
  for (const record of addresses) {
    if (!isPublicIP(record.address)) {
      throw new Error(
        "Website resolves to a non-public IP address."
      );
    }
  }

  return {
    url: url.href,
    addresses: addresses.map(
      (record) => record.address
    ),
  };
};

module.exports = {
  isPublicIP,
  validatePublicUrl,
};
