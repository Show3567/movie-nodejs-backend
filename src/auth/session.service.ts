import crypto from "node:crypto";
import { CookieOptions, Request, Response } from "express";
import jwt, { Algorithm } from "jsonwebtoken";

import { AppDataSource } from "../core/typeOrmConfig";
import { getKey } from "./cryptography/verifyIdentitiy";
import { RefreshToken } from "./entities/refresh-token.entity";

/*
  A login is two HttpOnly cookies, so JavaScript can never read them:

  access_token    signed JWT, 15 minutes. Sent with every API request and
                  checked without looking up the login in the database.
  refresh_token   random string, 7 days. Only sent to /api/v1/auth. Used once
                  to get a new pair of cookies, then replaced ("rotation").
*/
export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;

// Two tabs may refresh with the same cookie at the same moment. Within this
// time a second use is treated as that, and not as a stolen token.
const REUSE_GRACE_MS = 10 * 1000;

const { key, algorithm } = getKey("priv");
const tokenRepo = AppDataSource.getMongoRepository(RefreshToken);

const baseCookie: CookieOptions = {
	httpOnly: true, // not readable by JavaScript;
	secure: process.env.NODE_ENV === "production", // https only;
	sameSite: "lax", // not sent with POST/PATCH/DELETE from other sites;
};
const accessCookie: CookieOptions = { ...baseCookie, path: "/" };
const refreshCookie: CookieOptions = { ...baseCookie, path: "/api/v1/auth" };

const hash = (token: string) =>
	crypto.createHash("sha256").update(token).digest("hex");

// the cookie is user input, so make sure it is a string;
const readRefreshCookie = (req: Request): string | null => {
	const token: unknown = req.cookies?.[REFRESH_COOKIE];
	return typeof token === "string" && token ? token : null;
};

const issueCookies = async (
	res: Response,
	userId: string,
	familyId: string
) => {
	const refreshToken = crypto.randomBytes(32).toString("base64url");
	await tokenRepo.insertOne({
		tokenHash: hash(refreshToken),
		familyId,
		userId,
		expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000),
	});
	const accessToken = jwt.sign({}, key, {
		subject: userId,
		expiresIn: ACCESS_TTL_SECONDS,
		algorithm: algorithm as Algorithm,
	});

	res.cookie(ACCESS_COOKIE, accessToken, {
		...accessCookie,
		maxAge: ACCESS_TTL_SECONDS * 1000,
	});
	res.cookie(REFRESH_COOKIE, refreshToken, {
		...refreshCookie,
		maxAge: REFRESH_TTL_SECONDS * 1000,
	});
};

const clearCookies = (res: Response) => {
	res.clearCookie(ACCESS_COOKIE, accessCookie);
	res.clearCookie(REFRESH_COOKIE, refreshCookie);
};

/* sign in, sign up */
export const startSession = (res: Response, userId: string) =>
	issueCookies(res, userId, crypto.randomUUID());

/* Replaces both cookies. Returns the user's id, or null if the login is over. */
export const rotateSession = async (
	req: Request,
	res: Response
): Promise<string | null> => {
	const token = readRefreshCookie(req);
	const stored =
		token && (await tokenRepo.findOneBy({ tokenHash: hash(token) }));

	if (!stored || stored.expiresAt.getTime() <= Date.now()) {
		clearCookies(res);
		return null;
	}

	if (
		stored.usedAt &&
		Date.now() - stored.usedAt.getTime() > REUSE_GRACE_MS
	) {
		// Already exchanged a while ago: somebody has a copy of this token. We
		// can't tell who is the real user, so end this login for everybody.
		await tokenRepo.deleteMany({ familyId: stored.familyId });
		clearCookies(res);
		return null;
	}

	if (!stored.usedAt) {
		await tokenRepo.updateOne(
			{ _id: stored._id, usedAt: null },
			{ $set: { usedAt: new Date() } }
		);
	}
	await issueCookies(res, stored.userId, stored.familyId);
	return stored.userId;
};

/* sign out on this device */
export const endSession = async (req: Request, res: Response) => {
	const token = readRefreshCookie(req);
	const stored =
		token && (await tokenRepo.findOneBy({ tokenHash: hash(token) }));
	if (stored) {
		await tokenRepo.deleteMany({ familyId: stored.familyId });
	}
	clearCookies(res);
};

/* sign out everywhere, for example when the account is deleted */
export const endAllSessions = (userId: string) =>
	tokenRepo.deleteMany({ userId });
