package handler

import (
	"context"
	"net/http"
	"os"
	"sync"

	"subly-v2/internal/config"
	"subly-v2/internal/server"

	"github.com/jackc/pgx/v5/pgxpool"
)

var function struct {
	sync.Mutex
	router http.Handler
}

func Handler(w http.ResponseWriter, r *http.Request) {
	router := functionRouter()
	if router == nil {
		http.Error(w, "API is not configured", http.StatusServiceUnavailable)
		return
	}

	query := r.URL.Query()
	if route := query.Get("__subly_route"); route != "" {
		r = r.Clone(r.Context())
		r.URL.Path = route
		r.URL.RawPath = ""
		query.Del("__subly_route")
		r.URL.RawQuery = query.Encode()
		r.RequestURI = r.URL.RequestURI()
	}
	router.ServeHTTP(w, r)
}

func functionRouter() http.Handler {
	function.Lock()
	defer function.Unlock()
	if function.router != nil {
		return function.router
	}

	cfg := config.LoadConfig()
	if os.Getenv("DATABASE_URL") == "" || len(cfg.JWTSecret) < 32 {
		return nil
	}
	poolCfg, err := pgxpool.ParseConfig(cfg.ConnPgrs)
	if err != nil {
		return nil
	}
	poolCfg.MaxConns = 3
	pool, err := pgxpool.NewWithConfig(context.Background(), poolCfg)
	if err != nil {
		return nil
	}
	function.router = server.NewRouter(pool, cfg, true, "")
	return function.router
}
