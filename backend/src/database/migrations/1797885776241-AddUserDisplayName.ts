import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserDisplayName1797885776241 implements MigrationInterface {
  name = 'AddUserDisplayName1797885776241';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "display_name" character varying(50)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "display_name"`);
  }
}
