import express, { Express } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import userRouters from "../auth/user.controller";
import universityRouter from "../java/javahw.controller";
import movieRouter from "../movies/movies.controller";
import ratingsRouter from "../ratings/ratings.controller";
import trailersRouter from "../trailers/trailers.controller";
import episodesRouter from "../episodes/episodes.controller";
import videosRouter from "../videos/videos.controller";
import { blockCrossSiteWrites, corsOptions, trustProxyConfig } from "./security";

export const routersConfig = (app: Express) => {
	trustProxyConfig(app);
	app.use(helmet());
	app.use(cors(corsOptions));
	app.use(blockCrossSiteWrites);
	app.use(express.json());
	app.use(cookieParser());

	// Answers depend on the login cookie, so a CDN or proxy must not keep them.
	app.use("/api", (_req, res, next) => {
		res.set("Cache-Control", "private, no-cache");
		next();
	});

	app.use("/api/v1/auth", userRouters); // localhost:5566/api/v1/auth/signin
	// * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ movie router;
	app.use("/api/v1/", movieRouter);
	app.use("/api/v1/", ratingsRouter);
	app.use("/api/v1/", trailersRouter);
	app.use("/api/v1/", episodesRouter);
	app.use("/api/v1/", videosRouter);
	app.use("/api/v1/universities", universityRouter);
};

// www.movie.com/api/v3/products
// www.movie.com/api/v3/products?id=12&local=sdfs
// get post, post vs. get, put vs. patch
// payload, check dto
// status code

// graphql: post, static www.movie.com/api/v3/
// query vs. mutation
