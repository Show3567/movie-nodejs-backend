import fs from "node:fs";
import path from "node:path";
import { Algorithm, Secret } from "jsonwebtoken";

// The key pair is not in git. There is deliberately no fallback to a shared
// secret: a missing key must stop the server, not weaken the signature.
export const getKey = (
	fileName: "priv" | "pub"
): { key: Secret; algorithm: Algorithm } => {
	const filePath = path.join(__dirname, `id_rsa_${fileName}.pem`);
	if (!fs.existsSync(filePath)) {
		throw new Error(
			`Missing JWT key ${filePath}. Run "npm run keys:generate", then rebuild.`
		);
	}
	return { key: fs.readFileSync(filePath, "utf-8"), algorithm: "RS256" };
};
