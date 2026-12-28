import fs from "node:fs";
import path from "node:path";
import { Algorithm, Secret } from "jsonwebtoken";
import "../../core/evnConfig";

// Hosts that build from git mount the keys somewhere else (see render.yaml).
const keysDir = process.env.JWT_KEYS_DIR || __dirname;

// The key pair is not in git. There is deliberately no fallback to a shared
// secret: a missing key must stop the server, not weaken the signature.
export const getKey = (
	fileName: "priv" | "pub"
): { key: Secret; algorithm: Algorithm } => {
	const filePath = path.join(keysDir, `id_rsa_${fileName}.pem`);
	if (!fs.existsSync(filePath)) {
		throw new Error(
			`Missing JWT key ${filePath}. Run "npm run keys:generate" and rebuild, or set JWT_KEYS_DIR.`
		);
	}
	return { key: fs.readFileSync(filePath, "utf-8"), algorithm: "RS256" };
};
