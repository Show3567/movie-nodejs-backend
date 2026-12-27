import "reflect-metadata";
import { DataSource } from "typeorm";
import { User } from "../auth/entities/user.entity";
import { RefreshToken } from "../auth/entities/refresh-token.entity";
import "./evnConfig";

export const AppDataSource = new DataSource({
	type: "mongodb",
	url: process.env.MODB_URL,
	entities: [User, RefreshToken],
	synchronize: true,
});

export async function initializeDb(): Promise<void> {
	await AppDataSource.initialize();
	console.log("connection successful!");
}

/* Connect to local postgres 
    return {
        type: 'postgres',
        autoLoadEntities: true,
        synchronize: true,
        host: configService.get('DB_HOST'),
        port: configService.get('DB_PORT'),
        username: configService.get('DB_USER'),
        password: configService.get('DB_PASSWORD'),
        database: configService.get('DB_NAME'),
    };
*/
