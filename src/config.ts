// You can toggle this during development
export const isDevelopment = true;

// Debug mode for logging
export const isDebug = true;

export const config = {
  baseUrl: isDevelopment ? "http://localhost:3000" : "https://loadfast.store",
  allowedOrigins: isDevelopment
    ? ["http://localhost:3000", "https://loadfast.store"]
    : ["https://loadfast.store"],
  debug: isDebug,
  auth: {
    extensionEndpoint: "/api/auth/extension",
    refreshInterval: 30 * 60 * 1000, // 30 minutes in milliseconds
  },
};
