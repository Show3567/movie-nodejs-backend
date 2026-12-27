import { Request } from "express";
import { Strategy as JwtStrategy } from "passport-jwt";
import { Algorithm } from "jsonwebtoken";
import { ObjectId } from "mongodb";

import { User } from "../entities/user.entity";
import { AppDataSource } from "../../core/typeOrmConfig";
import { getKey } from "../cryptography/verifyIdentitiy";
import { ACCESS_COOKIE } from "../session.service";

const { key, algorithm } = getKey("pub");

const accessTokenFromCookie = (req: Request): string | null => {
	const token: unknown = req.cookies?.[ACCESS_COOKIE];
	return typeof token === "string" ? token : null;
};

export const useJwtStrategy = (passport: any) => {
	passport.use(
		"jwt",
		new JwtStrategy(
			{
				jwtFromRequest: accessTokenFromCookie,
				secretOrKey: key as string,
				algorithms: [algorithm as Algorithm],
			},
			async (payload, done) => {
				try {
					if (!ObjectId.isValid(payload.sub)) return done(null, false);

					// loaded on every request, so role changes work immediately;
					const user = await AppDataSource.getMongoRepository(
						User
					).findOneBy({ _id: new ObjectId(payload.sub as string) });
					return done(null, user ?? false);
				} catch (error) {
					return done(error, false);
				}
			}
		)
	);
};
