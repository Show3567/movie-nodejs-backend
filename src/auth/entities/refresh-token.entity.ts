import { Column, Entity, Index, ObjectIdColumn } from "typeorm";
import { ObjectId } from "mongodb";

// One document per refresh token that was handed out. Every token created from
// the same login shares a familyId, so the whole login can be revoked at once.
@Entity("refresh_token")
export class RefreshToken {
	@ObjectIdColumn()
	_id: ObjectId;

	// sha256 of the token: a leaked database must not contain usable tokens;
	@Index({ unique: true })
	@Column()
	tokenHash: string;

	@Index()
	@Column()
	familyId: string;

	@Index()
	@Column()
	userId: string;

	// MongoDB deletes the document by itself once this time has passed;
	@Index({ expireAfterSeconds: 0 })
	@Column()
	expiresAt: Date;

	// set when the token has been exchanged for a new one;
	@Column()
	usedAt?: Date;
}
