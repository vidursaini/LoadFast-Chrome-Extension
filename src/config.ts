// You can toggle this during development
export const isDevelopment = true;

export const config = {
  baseUrl: isDevelopment ? "http://localhost:3000" : "https://your-domain.com",
  allowedOrigins: isDevelopment
    ? ["http://localhost:3000", "https://your-domain.com"]
    : ["https://your-domain.com"],
};
