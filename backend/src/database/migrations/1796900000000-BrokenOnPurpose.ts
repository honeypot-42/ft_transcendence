import { MigrationInterface, QueryRunner } from 'typeorm';

// Throwaway: invalid SQL on purpose to prove the CI fails. Never merge.
export class BrokenOnPurpose1796900000000 implements MigrationInterface {
  name = 'BrokenOnPurpose1796900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "oops" ("id" uuid PRIMARY KEY, "x" not_a_type)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "oops"`);
  }
}
