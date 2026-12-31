import * as winston from "winston";
import { LogErr, Loginfo } from "./interfaces/error.interface";

// Last line of defence: secrets must not reach the logs, even inside errors
// (axios errors, for example, contain the full TMDB url with its api_key).
const SECRET_KEYS =
	/^(password|accessToken|jwtToken|refreshToken|token|authorization|cookie|api_key|apikey|x-goog-api-key)$/i;
const redact = (key: string, value: unknown) => {
	if (SECRET_KEYS.test(key)) return "[REDACTED]";
	if (typeof value === "string") {
		return value
			.replace(/Bearer\s+[\w.-]+/gi, "Bearer [REDACTED]")
			.replace(/(api_?key=)[^&\s"]+/gi, "$1[REDACTED]");
	}
	return value;
};

const logger = winston.createLogger({
	level: "info",
	format: winston.format.combine(
		winston.format.timestamp(),
		winston.format.json({ replacer: redact })
	),
	transports: [
		new winston.transports.Console(),
		new winston.transports.File({ filename: "app.log" }),
	],
});

export const loggerInfo: Loginfo = (method, status, res = {}) => {
	return { method, status, res };
};
export const loggerErr: LogErr = (
	method,
	status,
	errMsg = "",
	err = {}
) => {
	return { method, status: status, errMsg, err };
};

export default logger;
