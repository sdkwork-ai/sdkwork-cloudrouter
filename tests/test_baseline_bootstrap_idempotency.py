"""Pin the two baseline statements that aborted a fresh-database bootstrap.

The baseline is registry-materialized: its CREATE TABLE statements already carry
every column and constraint a folded migration later re-adds. PostgreSQL folds
`CREATE TABLE IF NOT EXISTS t (CONSTRAINT c CHECK ...)` into an auto-generated
constraint name (`t_c`), so a folded `ADD CONSTRAINT c` — and an unguarded
`ADD COLUMN` for a column the CREATE already declares — aborts the whole
transaction. Everything after it (including the AI routing seed tables) then
never exists, which is exactly what happened on a clean database.

Run: python -m unittest tests.test_baseline_bootstrap_idempotency
"""
import re
import unittest
from pathlib import Path

BASELINE = (
    Path(__file__).resolve().parents[1]
    / "database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql"
)

GUARDED_COLUMNS = {
    # (table, column) pairs that were re-declared unguarded by a folded
    # migration although the CREATE statement already adds them.
    ("ai_metering_usage", "usage_attribution_status"),
    ("ai_metering_usage", "usage_attribution_snapshot"),
    ("ai_metering_usage", "authorization_organization_id"),
    ("ai_metering_request_trace", "usage_attribution_status"),
    ("ai_metering_request_trace", "usage_attribution_snapshot"),
    ("ai_metering_request_trace", "authorization_organization_id"),
}

RENAMED_CONSTRAINTS = {
    # PostgreSQL names a table-level constraint `t_c` when the table is created
    # through `CREATE TABLE IF NOT EXISTS`, so the folded `ADD CONSTRAINT c`
    # must drop the generated name first.
    "ai_metering_usage",
    "ai_metering_request_trace",
}


class BaselineBootstrapIdempotencyTest(unittest.TestCase):
    def setUp(self) -> None:
        self.sql = BASELINE.read_text(encoding="utf-8")

    def test_folded_migrations_do_not_readd_created_columns(self) -> None:
        declared: dict[str, set[str]] = {}
        for match in re.finditer(
            r"CREATE TABLE (?:IF NOT EXISTS )?(\w+)\s*\((.*?)\n\);", self.sql, re.S
        ):
            declared[match.group(1)] = set(
                re.findall(r"^\s{4}(\w+)\s+[A-Za-z]", match.group(2), re.M)
            )

        offenders: list[str] = []
        for match in re.finditer(r"ALTER TABLE (\w+)\s*(.*?);", self.sql, re.S):
            table, body = match.group(1), match.group(2)
            for add in re.finditer(r"ADD COLUMN (IF NOT EXISTS )?(\w+)", body):
                guarded, column = bool(add.group(1)), add.group(2)
                if not guarded and column in declared.get(table, set()):
                    offenders.append(f"{table}.{column}")

        self.assertEqual([], sorted(set(offenders)))

    def test_the_pinned_columns_stay_guarded(self) -> None:
        for table, column in GUARDED_COLUMNS:
            with self.subTest(table=table, column=column):
                guarded = self._readded_columns(table)
                self.assertNotIn(
                    column,
                    guarded["unguarded"],
                    f"{table}.{column} is re-added by an unguarded ADD COLUMN",
                )
                self.assertTrue(
                    column in guarded["guarded"] or column in guarded["created"],
                    f"{table}.{column} must be created or re-added with IF NOT EXISTS",
                )

    def _readded_columns(self, table: str) -> dict[str, set[str]]:
        """Classify every column the baseline creates or re-adds for `table`."""
        created: set[str] = set()
        for match in re.finditer(
            rf"CREATE TABLE (?:IF NOT EXISTS )?{table}\s*\((.*?)\n\);", self.sql, re.S
        ):
            created |= set(re.findall(r"^\s{4}(\w+)\s+[A-Za-z]", match.group(1), re.M))
        guarded: set[str] = set()
        unguarded: set[str] = set()
        for match in re.finditer(rf"ALTER TABLE {table}\s*(.*?);", self.sql, re.S):
            for add in re.finditer(r"ADD COLUMN (IF NOT EXISTS )?(\w+)", match.group(1)):
                (guarded if add.group(1) else unguarded).add(add.group(2))
        return {"created": created, "guarded": guarded, "unguarded": unguarded}

    def test_attribution_constraints_drop_the_generated_name_first(self) -> None:
        for table in RENAMED_CONSTRAINTS:
            constraint = f"{table}_{table}_attribution"
            with self.subTest(table=table):
                self.assertIn(
                    f"DROP CONSTRAINT IF EXISTS {constraint}",
                    self.sql,
                    f"{table} must drop the PostgreSQL-generated constraint name "
                    f"{constraint} before adding the canonical one",
                )


if __name__ == "__main__":
    unittest.main()
