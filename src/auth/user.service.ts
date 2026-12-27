import { RequestHandler } from "express";
import { ObjectId } from "mongodb";
import {
	genPassword,
	validPassword,
} from "./passport-strategies/passport-util/passport-util";

import { AppDataSource } from "../core/typeOrmConfig";
import { User } from "./entities/user.entity";
import { UserRole } from "./enum/user-role.enum";
import { Plan, PLAN_ROLE } from "./enum/plan.enum";
import "../core/evnConfig";
import { CheckEmailDto } from "./dto/check-email.dto";
import logger, { loggerErr, loggerInfo } from "../core/loggerConfig";
import {
	endAllSessions,
	endSession,
	rotateSession,
	startSession,
} from "./session.service";

const userRepo = AppDataSource.getRepository(User);

// * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ private function;
// what the front end may know about the user (never the password hash);
const publicUser = ({ _id, username, email, role, plan }: User) => ({
	id: _id.toString(),
	username,
	email,
	role,
	plan,
});

// MongoDB's error code for a unique index violation;
const isDuplicateKeyError = (error: unknown) =>
	(error as { code?: number })?.code === 11000;

// * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ API;
// & ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ signin;
export const signIn: RequestHandler = async (req, res) => {
	const { email, password } = req.body;
	const user = await userRepo.findOne({ where: { email } });

	if (user && (await validPassword(password, user.password))) {
		await startSession(res, user._id.toString());

		logger.info(
			loggerInfo("signin", 201, { role: user.role })
		);
		res.status(201).json(publicUser(user));
	} else {
		logger.error(
			loggerErr("signin", 401, "Please check your login credentials")
		);
		res
			.status(401)
			.json({ errMsg: "Please check your login credentials" });
	}
};

// & ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ signup;
export const signUp: RequestHandler = async (req, res) => {
	const { username, password, email }: User = req.body;
	const plan: Plan = req.body.plan ?? Plan.BASIC;

	// 409: 'Conflict';
	const sendConflict = () => {
		logger.error(
			loggerErr("signup", 409, "User Already Exist. Please Login")
		);
		res.status(409).send("User Already Exist. Please Login");
	};
	if (await userRepo.findOne({ where: { email } })) {
		sendConflict();
		return;
	}

	// create user;
	const user = userRepo.create({
		username,
		password: (await genPassword(password)).hash,
		email,
		plan,
		role: PLAN_ROLE[plan],
	});

	try {
		await userRepo.save(user);
	} catch (error) {
		// another signup with this email finished after the check above;
		if (!isDuplicateKeyError(error)) throw error;
		sendConflict();
		return;
	}
	await startSession(res, user._id.toString());

	logger.info(
		loggerInfo("signup", 201, { role: user.role })
	);
	res.status(201).json(publicUser(user));
};

// & ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ updateUser;
export const updateUser: RequestHandler = async (req, res) => {
	const { plan } = req.body as { plan: Plan };
	const currentUser = req.user as User;

	await userRepo.update(
		{ email: currentUser.email },
		{
			plan,
			// changing plan must not demote an admin;
			role:
				currentUser.role === UserRole.ADMIN
					? UserRole.ADMIN
					: PLAN_ROLE[plan],
		}
	);

	const userFromDB = await userRepo.findOne({
		where: { email: (req.user as User)?.email },
	});
	if (userFromDB) {
		logger.info(
			loggerInfo("updateUser", 205, {
				role: userFromDB.role,
			})
		);
		res.status(201).json(publicUser(userFromDB));
	} else {
		logger.error(
			loggerErr("updateUser", 401, "cannot update the User info")
		);
		res.status(401).json({ message: "cannot update the User info" });
	}
};

// & ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ deleteUserById;
// admin only, see requireAdmin in user.controller;
export const deleteUserById: RequestHandler = async (req, res) => {
	const id = req.params.id as string;
	if (!ObjectId.isValid(id)) {
		logger.error(loggerErr("deleteUserById", 400, "Invalid user ID"));
		res.status(400).json({ message: "Invalid user ID" });
		return;
	}

	const { affected } = await userRepo.delete(id);
	if (!affected) {
		const message = `User which ID is "${id}" not found!`;
		logger.error(loggerErr("deleteUserById", 404, message));
		res.status(404).json({ message });
		return;
	}
	await endAllSessions(id);
	logger.info(loggerInfo("deleteUserById", 204, { id }));
	res.status(204).end();
};

// & ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ refreshToken;
export const refreshToken: RequestHandler = async (req, res) => {
	const userId = await rotateSession(req, res);
	if (!userId) {
		res.status(401).json({ message: "Please sign in" });
		return;
	}
	logger.info(loggerInfo("refreshToken", 204));
	res.status(204).end();
};

// & ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ me;
export const getMe: RequestHandler = (req, res) => {
	res.status(200).json(publicUser(req.user as User));
};

// & ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ logout;
export const logout: RequestHandler = async (req, res) => {
	await endSession(req, res);
	logger.info(loggerInfo("logout", 204));
	res.status(204).end();
};

// & ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ checkEmail;
export const checkEmail: RequestHandler = async function (req, res) {
	const user = await userRepo.findOne({
		where: { email: (req.body as CheckEmailDto).email },
	});
	if (user) {
		logger.info(loggerInfo("checkEmail", 200, { hasUser: true }));
		res.status(200).send(true);
	} else {
		logger.info(loggerInfo("checkEmail", 200, { hasUser: false }));
		res.status(200).send(false);
	}
};

// admin only, see requireAdmin in user.controller;
export const getUsers: RequestHandler = async (req, res) => {
	const users = await userRepo.find();
	logger.info(loggerInfo("getUsers", 200, { count: users.length }));
	res.status(200).json(users.map(({ password, ...user }) => user));
};
