import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserRefreshTokenHash1797618476770 implements MigrationInterface {
  name = 'AddUserRefreshTokenHash1797618476770';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "refresh_token_hash" character varying(64)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "refresh_token_hash"`,
    );
  }
}
