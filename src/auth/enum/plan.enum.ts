import { UserRole } from "./user-role.enum";

export enum Plan {
	BASIC = "BASIC",
	STANDARD = "STANDARD",
	PREMIUM = "PREMIUM",
}

// The role a plan grants. ADMIN is never granted by a plan: clients choose
// the plan, so ADMIN must be assigned directly in the database.
export const PLAN_ROLE: Record<Plan, UserRole> = {
	[Plan.BASIC]: UserRole.USER,
	[Plan.STANDARD]: UserRole.SUPERUSER,
	[Plan.PREMIUM]: UserRole.SUPERUSER,
};
