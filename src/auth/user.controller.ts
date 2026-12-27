import express from "express";
import passport from "passport";

import {
	checkEmail,
	deleteUserById,
	getMe,
	getUsers,
	logout,
	refreshToken,
	signIn,
	signUp,
	updateUser,
} from "./user.service";

import { dtoCheck, requireAdmin } from "./middleware/auth.middleware";
import { CheckEmailDto } from "./dto/check-email.dto";
import { SignInCredentialsDto } from "./dto/signin.dto";
import { SignUpCredentialsDto } from "./dto/signup.dto";
import { UpdateCredentialDto } from "./dto/update-user.dto";
import {
	checkEmailLimiter,
	signInLimiter,
	signUpLimiter,
} from "../core/security";

const userRouters = express.Router();

// personal data must not stay in the browser's cache after signing out;
userRouters.use((_req, res, next) => {
	res.set("Cache-Control", "no-store");
	next();
});

// & ~~~~ passport local strategy;
// userRouters.route("/signin").post(
// 	passport.authenticate("local", {
// 		failureRedirect: "/api/v1/auth/login-failed",
// 		successRedirect: "/api/v1/auth/login-success",
// 	})
// );
// userRouters.route("/login-failed").get((req, res) => {
// 	res.send(`<h1>Login Failed!</h1>`);
// });
// userRouters.route("/login-success").get((req, res) => {
// 	res.send(`<h1>Login Success!</h1>`);
// });

// userRouters.post("/signup", signIn);

/**
 * @swagger
 * components:
 *   schemas:
 *     SignInCredentialsDto:
 *       type: object
 *       properties:
 *         username:
 *           type: string
 *           example: 'user123'
 *         password:
 *           type: string
 *           example: 'password123'
 *     SignUpCredentialsDto:
 *       type: object
 *       properties:
 *         email:
 *           type: string
 *           example: 'user123'
 *         password:
 *           type: string
 *           example: 'password123'
 *         username:
 *           type: string
 *           example: 'David'
 *         plan:
 *           type: string
 *           enum: [BASIC, STANDARD, PREMIUM]
 *           example: 'STANDARD'
 *     CheckEmailDto:
 *       type: object
 *       properties:
 *         email:
 *           type: string
 *           example: 'user@example.com'
 *     UpdateCredentialDto:
 *       type: object
 *       properties:
 *         plan:
 *           type: string
 *           enum: [BASIC, STANDARD, PREMIUM]
 *           example: 'STANDARD'
 *     PublicUser:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         username:
 *           type: string
 *         email:
 *           type: string
 *         role:
 *           type: string
 *         plan:
 *           type: string
 *   responses:
 *     UnauthorizedError:
 *       description: Invalid credentials
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               message:
 *                 type: string
 *                 example: 'Invalid credentials'
 */

/**
 * @swagger
 * /api/v1/auth/signin:
 *   post:
 *     summary: Sign in a user
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SignInCredentialsDto'
 *     responses:
 *       201:
 *         description: Signed in. Sets the access_token and refresh_token cookies
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PublicUser'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
userRouters.route("/signin").post(
	signInLimiter,
	dtoCheck(SignInCredentialsDto, (errors) => {
		return errors.map((error: any) => {
			if (error.target && error.target.password) {
				delete error.target.password;
			}
			return error;
		});
	}),
	signIn
);
/**
 * @swagger
 * /api/v1/auth/signup:
 *   post:
 *     summary: Sign up a new user
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SignUpCredentialsDto'
 *     responses:
 *       201:
 *         description: User created successfully
 *       400:
 *         description: Bad request
 */
userRouters
	.route("/signup")
	.post(signUpLimiter, dtoCheck(SignUpCredentialsDto), signUp);
/**
 * @swagger
 * /api/v1/auth/check-email:
 *   post:
 *     summary: Check if email is available
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CheckEmailDto'
 *     responses:
 *       200:
 *         description: Email check successful
 *       400:
 *         description: Bad request
 */
userRouters
	.route("/check-email")
	.post(checkEmailLimiter, dtoCheck(CheckEmailDto), checkEmail);
/**
 * @swagger
 * /api/v1/auth/userupdate:
 *   patch:
 *     summary: Update user credentials
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateCredentialDto'
 *     responses:
 *       200:
 *         description: User updated successfully
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
userRouters
	.route("/userupdate")
	.patch(
		dtoCheck(UpdateCredentialDto),
		passport.authenticate("jwt", { session: false }),
		updateUser
	);
/**
 * @swagger
 * /api/v1/auth/refresh-token:
 *   post:
 *     summary: Exchange the refresh_token cookie for a new pair of cookies
 *     tags: [Auth]
 *     responses:
 *       204:
 *         description: Cookies replaced
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
userRouters.route("/refresh-token").post(refreshToken);
/**
 * @swagger
 * /api/v1/auth/logout:
 *   post:
 *     summary: Sign out on this device and delete the cookies
 *     tags: [Auth]
 *     responses:
 *       204:
 *         description: Signed out
 */
userRouters.route("/logout").post(logout);
/**
 * @swagger
 * /api/v1/auth/me:
 *   get:
 *     summary: Get the signed-in user
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: The signed-in user
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PublicUser'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
userRouters
	.route("/me")
	.get(passport.authenticate("jwt", { session: false }), getMe);
/**
 * @swagger
 * /api/v1/auth/users/{id}:
 *   delete:
 *     summary: Delete user by ID
 *     tags: [Auth]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: User ID
 *     responses:
 *       200:
 *         description: User deleted successfully
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
userRouters
	.route("/users/:id")
	.delete(
		passport.authenticate("jwt", { session: false }),
		requireAdmin,
		deleteUserById
	);

/**
 * @swagger
 * /api/v1/auth/users:
 *   get:
 *     summary: Get all users
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: A list of users
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     example: '1'
 *                   username:
 *                     type: string
 *                     example: 'user123'
 *                   email:
 *                     type: string
 *                     example: 'user@example.com'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
userRouters
	.route("/users")
	.get(
		passport.authenticate("jwt", { session: false }),
		requireAdmin,
		getUsers
	);

export default userRouters;
