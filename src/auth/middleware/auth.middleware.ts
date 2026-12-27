import { plainToInstance } from "class-transformer";
import { ValidationError, validate } from "class-validator";
import {
	Request,
	RequestHandler,
	Response,
	NextFunction,
} from "express";
import logger, { loggerErr } from "../../core/loggerConfig";
import { User } from "../entities/user.entity";
import { UserRole } from "../enum/user-role.enum";

// Must run after passport.authenticate, which loads the caller from the DB;
export const requireAdmin: RequestHandler = (req, res, next) => {
	if ((req.user as User | undefined)?.role === UserRole.ADMIN) {
		next();
		return;
	}
	logger.error(loggerErr("requireAdmin", 403, "Admin role required"));
	res.status(403).json({ message: "Admin role required" });
};

// // Extend the Express Request interface to include Passport.js properties
// interface PassportRequest extends Request {
// 	logout: () => void;
// 	isAuthenticated: () => boolean;
// 	user?: Express.User;
// }

// export const isAuth = (
// 	req: PassportRequest,
// 	res: Response,
// 	next: NextFunction
// ) => {
// 	if (req.isAuthenticated()) {
// 		next();
// 	} else {
// 		logger.error(
// 			loggerErr("isAuth_middleware", 401, `You are not authorized!`)
// 		);
// 		res.status(401).json({ messgage: `You are not authorized!` });
// 	}
// };

export const dtoCheck = (
	DtoClass: any,
	callback:
		| ((err: ValidationError[]) => ValidationError[])
		| null = null
) => {
	return async (req: Request, res: Response, next: NextFunction) => {
		const dto = plainToInstance(DtoClass, req.body);
		// keep the submitted values (e.g. passwords) out of errors and logs;
		const errors = await validate(dto, {
			validationError: { target: false, value: false },
		});
		if (errors.length > 0) {
			if (callback) {
				const err = callback(errors);
				logger.error(loggerErr("dtoCheck", 400, "", err));
				res.status(400).json(err);
			} else {
				logger.error(loggerErr("dtoCheck", 400, "", errors));
				res.status(400).json(errors);
			}
			return;
		}
		next();
	};
};
