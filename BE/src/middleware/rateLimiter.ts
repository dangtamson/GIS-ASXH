import { logger } from "@/helpers/logger.ts";
import { apiResponse } from "@/helpers/response.ts";
import type { RateLimitRequestHandler } from "express-rate-limit";
import { rateLimit } from "express-rate-limit";
import { HttpErrors } from "../helpers/Http.ts";

export const createRateLimiter = (options: {
  windowMs: number;
  max: number;
  message: string;
  skipSuccessfulRequests?: boolean;
}): RateLimitRequestHandler => {
  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    message: options.message,
    skipSuccessfulRequests: options.skipSuccessfulRequests || false,
    handler: (req, res) => {
      logger.warn(
        {
          ip: req.ip,
          userAgent: req.get("User-Agent"),
          path: req.path,
          method: req.method
        },
        "Rate limit exceeded"
      );

      logger.debug({ options }, "Rate limit request details");
      const response = apiResponse.error(HttpErrors.TooManyRequests(options.message));

      res.status(response.code).json(response);
    }
  });
};

// Standard rate limit for regular API operations
export const standardRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // 1000 requests per 15 minutes
  message: "Too many requests from this IP, please try again later."
});

// Stricter rate limit for admin operations
export const adminRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // 20 requests per 15 minutes for admin operations
  message: "Too many admin requests from this IP, please try again later.",
  skipSuccessfulRequests: true
});

// Very strict rate limit for authentication operations
export const authRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // 5 requests per 15 minutes for auth operations
  message: "Too many authentication attempts, please try again later."
});

export const socialAssistanceIntakeRateLimit = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: Number(process.env.SOCIAL_ASSISTANCE_INTAKE_RATE_LIMIT_MAX) || 60,
  message: "Bạn đang gửi quá nhiều yêu cầu, vui lòng thử lại sau ít phút."
});

export const socialAssistanceLocationRateLimit = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: Number(process.env.SOCIAL_ASSISTANCE_PUBLIC_READ_RATE_LIMIT_MAX) || 2000,
  message: "Bạn đang gửi quá nhiều yêu cầu tra cứu, vui lòng thử lại sau ít phút."
});
