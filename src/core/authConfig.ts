import { Express } from "express";
import passport from "passport";
import "./evnConfig";

// import "../auth/cryptography/main"; // test;
// import "../auth/cryptography/createKeypair"; // create pem;

import "../auth/passport-strategies/local.strategy";
import { useJwtStrategy } from "../auth/passport-strategies/jwt.strategy";

export const authConfig = (app: Express) => {
	// load jwt strategy;
	useJwtStrategy(passport);
	// init passport;
	app.use(passport.initialize());
};
