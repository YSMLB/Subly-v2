package db

import (
	"context"
	_ "embed"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed migrations/001_db.up.sql
var initialSchema string

//go:embed migrations/002_task_sync.up.sql
var taskSyncSchema string

func Migrate(ctx context.Context, pool *pgxpool.Pool) error {
	return pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock(417990016)"); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, initialSchema); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, taskSyncSchema)
		return err
	})
}
