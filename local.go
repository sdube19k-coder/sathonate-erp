package main

import (
	"database/sql"
	"flag"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"time"
)

const address = "127.0.0.1:8787"

func routes(a *App) http.Handler { return routesAt(a, address) }
func routesAt(a *App, host string) http.Handler {
	mux := http.NewServeMux()
	mux.Handle("POST /api", a)
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		if a.db.Ping() != nil {
			http.Error(w, "Unavailable", 503)
			return
		}
		w.Write([]byte("ok"))
	})
	mux.Handle("GET /", http.FileServer(http.Dir("dist")))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Sathonate-Release", "India-local-7")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
		if r.Host != host || r.Header.Get("Origin") != "" && r.Header.Get("Origin") != "http://"+host {
			http.Error(w, "Forbidden", 403)
			return
		}
		mux.ServeHTTP(w, r)
	})
}
func verify(path string) error {
	abs, e := filepath.Abs(path)
	if e != nil {
		return e
	}
	u := url.URL{Scheme: "file", Path: "/" + filepath.ToSlash(abs), RawQuery: "mode=ro"}
	db, e := sql.Open("sqlite", u.String())
	if e != nil {
		return e
	}
	defer db.Close()
	var result string
	if e = db.QueryRow("PRAGMA integrity_check").Scan(&result); e != nil {
		return e
	}
	if result != "ok" {
		return bad
	}
	tx, e := db.Begin()
	if e != nil {
		return e
	}
	defer tx.Rollback()
	s, e := load(tx)
	if e != nil {
		return e
	}
	for id, digest := range s.Archives {
		b, e := s.invoiceFor(id)
		if e != nil {
			return e
		}
		if _, e = readArchive(tx, b, digest); e != nil {
			return e
		}
	}
	if len(s.Users) == 0 {
		return bad
	}
	return nil
}
func (a *App) backup(path string) error {
	a.Lock()
	defer a.Unlock()
	if e := os.MkdirAll(filepath.Dir(path), 0700); e != nil {
		return e
	}
	if _, e := os.Lstat(path); !os.IsNotExist(e) {
		return os.ErrExist
	}
	if _, e := a.db.Exec("VACUUM INTO ?", path); e != nil {
		return e
	}
	return verify(path)
}
func main() {
	check := flag.String("verify", "", "Verify backup")
	dest := flag.String("backup", "", "Backup destination")
	flag.Parse()
	must := func(e error) {
		if e != nil {
			log.Fatal(e)
		}
	}
	if *check != "" {
		must(verify(*check))
		return
	}
	a := open("erp.db")
	defer a.db.Close()
	if *dest != "" {
		must(a.backup(*dest))
		return
	}
	tx, e := a.db.Begin()
	must(e)
	s, e := load(tx)
	tx.Rollback()
	must(e)
	if len(s.Users) > 0 {
		path := filepath.Join("backups", istDay(time.Now().Format(time.RFC3339))+".db")
		if _, e := os.Stat(path); os.IsNotExist(e) {
			must(a.backup(path))
		} else {
			must(verify(path))
		}
	}
	go a.schedule()
	stop := startLocalModel()
	defer stop()
	srv := http.Server{Addr: address, Handler: routes(a), ReadTimeout: 10 * time.Second, WriteTimeout: 2 * time.Minute, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16384}
	must(srv.ListenAndServe())
}
