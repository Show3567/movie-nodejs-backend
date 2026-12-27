import {
	Strategy as JwtStrategy,
	ExtractJwt,
	StrategyOptionsWithoutRequest,
} from "passport-jwt";
import { Repository } from "typeorm";
import { Algorithm } from "jsonwebtoken";
import "../../core/evnConfig";

import { User } from "../entities/user.entity";
import { AppDataSource } from "../../core/typeOrmConfig";
import { getKey } from "../cryptography/verifyIdentitiy";

const { key, algorithm } = getKey("pub");

const options_ignaoreExpire: StrategyOptionsWithoutRequest = {
	// * ~~~~~~~~~~~~~~~~~~ "Authentication": "Bearer <token>"
	jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
	secretOrKey: key as string,
	algorithms: [algorithm as Algorithm],
	ignoreExpiration: true,
	// issuer: 'enter issuer here',
	// audience: 'enter audience here',
	// passReqToCallback: false,
};
const options_expire: StrategyOptionsWithoutRequest = {
	jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
	secretOrKey: key as string,
	algorithms: [algorithm as Algorithm],
	ignoreExpiration: false,
};

// How long after expiring a token can still be exchanged for a new one.
// Without a limit, a stolen token would work forever.
const REFRESH_GRACE_SECONDS = 7 * 24 * 60 * 60;

const strategyCreator = (options: StrategyOptionsWithoutRequest) => {
	return new JwtStrategy(options, async (payload, done) => {
		try {
			if (
				typeof payload.exp !== "number" ||
				payload.exp + REFRESH_GRACE_SECONDS < Date.now() / 1000
			) {
				return done(null, false);
			}
			const userRepository: Repository<User> =
				AppDataSource.getRepository(User);
			const user = await userRepository.findOne({
				where: { email: payload.email },
			});
			if (user) {
				return done(null, user);
			} else {
				return done(null, false, {
					message: "Incorrect username or password.",
				});
			}
		} catch (error) {
			return done(error, false);
		}
	});
};

export const useJwtStrategy = (passport: any) => {
	passport.use(
		"jwt_ign_exptime",
		strategyCreator(options_ignaoreExpire)
	);
	passport.use("jwt", strategyCreator(options_expire));
};
