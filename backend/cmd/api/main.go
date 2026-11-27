package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strings"

	"subly-v2/db"
	"subly-v2/internal/config"
	"subly-v2/internal/server"

	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	cfg := config.LoadConfig()
	tasksOnly := os.Getenv("SUBLY_TASKS_ONLY") == "1"
	if tasksOnly && len(cfg.JWTSecret) < 32 {
		log.Fatal("Для публичного API нужен JWT_SECRET длиной не менее 32 байт")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, cfg.ConnPgrs)
	if err != nil {
		log.Fatalf("Ошибка создания пула соединений: %v", err)
	}
	defer pool.Close()

	if err := pool.Ping(ctx); err != nil {
		log.Fatalf("БД недоступна: %v", err)
	}
	log.Println("Успешное подключение к PostgreSQL!")
	if os.Getenv("SUBLY_MIGRATE") == "1" {
		if err := db.Migrate(ctx, pool); err != nil {
			log.Fatalf("Ошибка миграции БД: %v", err)
		}
	}

	router := server.NewRouter(pool, cfg, tasksOnly, os.Getenv("SUBLY_WEB_DIR"))

	addr := cfg.HTTP
	if !strings.Contains(addr, ":") {
		addr = ":" + addr
	}
	log.Printf("Subly слушает %s", addr)
	log.Fatal(http.ListenAndServe(addr, router))
}
