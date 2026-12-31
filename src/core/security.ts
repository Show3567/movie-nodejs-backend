import { CorsOptions } from "cors";
import { Express, RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import "./evnConfig";

// Browsers on other origins may only call the API if listed here.
// Example: CORS_ORIGINS=https://www.example.com,https://example.com
const allowedOrigins = (
	process.env.CORS_ORIGINS || "http://localhost:4200,http://localhost:4000"
)
	.split(",")
	.map((origin) => origin.trim());

export const corsOptions: CorsOptions = {
	origin: allowedOrigins,
	credentials: true, // allow the login cookies;
};

// CSRF protection, on top of the SameSite cookies: browsers add Sec-Fetch-Site
// to every request and a page can't fake it.
export const blockCrossSiteWrites: RequestHandler = (req, res, next) => {
	const isRead = ["GET", "HEAD", "OPTIONS"].includes(req.method);
	const isCrossSite = req.get("sec-fetch-site") === "cross-site";
	if (
		!isRead &&
		isCrossSite &&
		!allowedOrigins.includes(req.get("origin") ?? "")
	) {
		res.status(403).json({ message: "Cross-site request blocked" });
		return;
	}
	next();
};

// Behind a reverse proxy, set TRUST_PROXY to the number of proxies.
// Otherwise all visitors share the proxy's IP address and one rate limit.
export const trustProxyConfig = (app: Express) => {
	const hops = Number(process.env.TRUST_PROXY);
	if (hops > 0) app.set("trust proxy", hops);
};

const limiter = (minutes: number, limit: number, onlyFailures = false) =>
	rateLimit({
		windowMs: minutes * 60 * 1000,
		limit,
		skipSuccessfulRequests: onlyFailures,
		standardHeaders: true,
		legacyHeaders: false,
		message: { message: "Too many requests, please try again later." },
	});

export const signInLimiter = limiter(15, 10, true); // password guessing;
export const signUpLimiter = limiter(60, 20); // mass account creation;
export const checkEmailLimiter = limiter(15, 60); // harvesting emails;
export const universitiesLimiter = limiter(15, 60);
export const videoSearchLimiter = limiter(60, 40); // YouTube allows 100 a day in total;
