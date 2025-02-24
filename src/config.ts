// You can toggle this during development
export const isDevelopment = false;

// Debug mode for logging
export const isDebug = false;

export const config = {
  baseUrl:
    process.env.NODE_ENV === "development"
      ? "http://localhost:3000"
      : "https://loadfast.store",
  allowedOrigins: isDevelopment
    ? ["http://localhost:3000", "https://loadfast.store"]
    : ["https://loadfast.store"],
  debug: isDebug,
  auth: {
    extensionEndpoint: "/api/auth/extension",
    refreshInterval: 30 * 60 * 1000, // 30 minutes in milliseconds
  },
};
