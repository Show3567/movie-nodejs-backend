import { Column, Entity, ObjectIdColumn } from "typeorm";
import { UserRole } from "../enum/user-role.enum";
import { Plan } from "../enum/plan.enum";
import { ObjectId } from "mongodb";

@Entity("user")
export class User {
	//   @PrimaryGeneratedColumn() // using uuid;
	@ObjectIdColumn() // for mongodb;
	_id: ObjectId;

	@Column()
	username: string;

	@Column({ unique: true })
	email: string;

	@Column()
	password: string;

	@Column({
		type: "enum",
		enum: UserRole,
		default: UserRole.USER,
	})
	role: UserRole;

	@Column()
	plan?: Plan;

	// Add method to validate password
	validatePassword(password: string): boolean {
		// Implement your password validation logic here
		// For simplicity, let's assume passwords are stored in plain text (which is not recommended in production)
		return this.password === password;
	}
}
