// You can toggle this during development
export const isDevelopment = process.env.NODE_ENV === "development";

// Debug mode for logging - true in development, false in production
export const isDebug = process.env.NODE_ENV !== "production";

export const config = {
  baseUrl: "https://loadfast.store", // Always use production URL
  allowedOrigins: ["https://loadfast.store"], // Always use production origins
  debug: isDebug,
  auth: {
    extensionEndpoint: "/api/auth/extension",
    refreshInterval: 30 * 60 * 1000, // 30 minutes in milliseconds
  },
};
