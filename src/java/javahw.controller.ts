import express, { Request, Response } from "express";
import axios from "axios";
import { universitiesLimiter } from "../core/security";
const universityRouter = express.Router();

const BASE_URL = "http://universities.hipolabs.com/search";
// Each combination of values is one outgoing request, so it must be limited;
const MAX_REQUESTS = 20;

const getUniversities = async (req: Request, res: Response) => {
	// * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ every combination of the values;
	// country=a,b&name=c  ->  [country=a, name=c], [country=b, name=c]
	let combinations: [string, string][][] = [[]];
	for (const [key, raw] of Object.entries(req.query)) {
		const values = (Array.isArray(raw) ? raw : [raw])
			.filter((ele): ele is string => typeof ele === "string")
			.flatMap((ele) => ele.split(","))
			.map((ele) => ele.trim());
		if (!values.length) continue;

		if (combinations.length * values.length > MAX_REQUESTS) {
			res.status(400).json({
				ok: false,
				message: `Too many values, at most ${MAX_REQUESTS} combinations are allowed`,
			});
			return;
		}
		combinations = combinations.flatMap((combination) =>
			values.map((value): [string, string][] => [
				...combination,
				[key, value],
			])
		);
	}
	if (!combinations[0].length) {
		res.status(200).json({ ok: true, data: [] });
		return;
	}

	// * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ parallel sending requests;
	const lists = await Promise.all(
		combinations.map((params) =>
			axios
				.get(BASE_URL, {
					params: new URLSearchParams(params),
					timeout: 10_000,
				})
				.then((ele) => ele.data)
		)
	);
	const byName = new Map<string, unknown>();
	lists.flat().forEach((data: any) => byName.set(data["name"], data));

	res.status(200).json({
		ok: true,
		data: [...byName.values()],
	});
};

// http://localhost:5566/api/v1/universities?country=United+Kingdom
universityRouter.route("/").get(universitiesLimiter, getUniversities);

export default universityRouter;
