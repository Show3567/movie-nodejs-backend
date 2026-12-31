import express from "express";
import passport from "passport";
import { videoSearchLimiter } from "../core/security";
import { BadRequestError } from "../errors/ApiError";
import { MAX_SEARCH_PAGES } from "../youtube/youtube.service";
import { getVideoRows, searchVideos } from "./videos.service";

const videosRouter = express.Router();
const MAX_QUERY = 100;

/**
 * @swagger
 * /api/v1/videos:
 *   get:
 *     summary: Get rows of YouTube videos (studio channels and popular music)
 *     tags: [Videos]
 *     responses:
 *       200:
 *         description: Rows with a title and videos
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */
videosRouter
	.route("/videos")
	.get(passport.authenticate("jwt", { session: false }), async (_req, res) => {
		res.status(200).json({ rows: await getVideoRows() });
	});

/**
 * @swagger
 * /api/v1/videos/search:
 *   get:
 *     summary: Search YouTube
 *     description: YouTube allows 100 searches a day, so this is limited per visitor.
 *     tags: [Videos]
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *           maxLength: 100
 *         required: true
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 4
 *         description: 50 videos each
 *     responses:
 *       200:
 *         description: Videos matching the search, and if there are more
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       429:
 *         description: Too many searches
 */
videosRouter
	.route("/videos/search")
	.get(
		passport.authenticate("jwt", { session: false }),
		videoSearchLimiter,
		async (req, res) => {
			const q =
				typeof req.query.q === "string"
					? req.query.q.trim().replace(/\s+/g, " ")
					: "";
			if (!q || q.length > MAX_QUERY) {
				throw new BadRequestError(`q must have 1 to ${MAX_QUERY} characters`);
			}
			const page = Number(req.query.page ?? 1);
			if (!Number.isInteger(page) || page < 1 || page > MAX_SEARCH_PAGES) {
				throw new BadRequestError(`page must be 1 to ${MAX_SEARCH_PAGES}`);
			}
			res.status(200).json(await searchVideos(q, page));
		}
	);

export default videosRouter;
